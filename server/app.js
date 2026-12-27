import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import experienceRoutes from './routes/experiences.js';
import uploadRoutes from './routes/upload.js';
import profileRoutes from './routes/profile.js';
import certificateRoutes, { findCertificateRecordByKey } from './routes/certificates.js';
import skillRoutes from './routes/skills.js';
import translateRoutes from './routes/translate.js';
import socialLinkRoutes from './routes/socialLinks.js';

function escapeHtmlAttr(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildCertificateOgMeta(cert, origin) {
  const title = `${cert.title} — ${cert.issuer} | Faris Pratama Putra`;
  const count = Array.isArray(cert.images) ? cert.images.length : (cert.imageUrl ? 1 : 0);
  const baseDesc = cert.description
    ? String(cert.description).trim()
    : `Sertifikat ${cert.category || ''} dari ${cert.issuer}${cert.issueDate ? ` (${cert.issueDate})` : ''}.`;
  const desc = count > 1 ? `${baseDesc} (${count} lampiran / halaman)` : baseDesc;
  const image = cert.imageUrl || '';
  const url = `${origin}/sertifikat/${encodeURIComponent(cert.slug || cert.id)}`;
  return { title, desc, image, url };
}

function injectOgMeta(html, meta) {
  const tags = [
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="Faris Pratama Putra — Portfolio" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.desc)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(meta.url)}" />`,
    meta.image ? `<meta property="og:image" content="${escapeHtmlAttr(meta.image)}" />` : '',
    `<meta name="twitter:card" content="${meta.image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.desc)}" />`,
    meta.image ? `<meta name="twitter:image" content="${escapeHtmlAttr(meta.image)}" />` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(meta.title)}</title>`);
  out = out.replace(/<meta\s+(?:property="og:[^"]+"|name="twitter:[^"]+"|name="description")[^>]*\/?>\s*/gi, '');
  return out.replace('</head>', `    ${tags}\n  </head>`);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'portofolio-faris-fullstack' });
});

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/experiences', experienceRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/translate', translateRoutes);
app.use('/api/social-links', socialLinkRoutes);

// Endpoint OG preview untuk crawler media sosial / Upwork pada link sertifikat
app.get('/api/og/certificate/:key', async (req, res) => {
  try {
    const cert = await findCertificateRecordByKey(req.params.key);
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.get('host') || 'portofolio-farispratamaputra.my.id';
    const origin = `${proto}://${host}`;
    if (!cert) {
      return res.redirect(302, `${origin}/#sertifikat`);
    }
    const meta = buildCertificateOgMeta(cert, origin);
    const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtmlAttr(meta.title)}</title>
    <meta name="description" content="${escapeHtmlAttr(meta.desc)}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Faris Pratama Putra — Portfolio" />
    <meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />
    <meta property="og:description" content="${escapeHtmlAttr(meta.desc)}" />
    <meta property="og:url" content="${escapeHtmlAttr(meta.url)}" />
    ${meta.image ? `<meta property="og:image" content="${escapeHtmlAttr(meta.image)}" />` : ''}
    <meta name="twitter:card" content="${meta.image ? 'summary_large_image' : 'summary'}" />
    <meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />
    <meta name="twitter:description" content="${escapeHtmlAttr(meta.desc)}" />
    ${meta.image ? `<meta name="twitter:image" content="${escapeHtmlAttr(meta.image)}" />` : ''}
    <meta http-equiv="refresh" content="0;url=${escapeHtmlAttr(meta.url)}" />
  </head>
  <body>
    <p>Membuka sertifikat <a href="${escapeHtmlAttr(meta.url)}">${escapeHtmlAttr(cert.title)}</a>...</p>
  </body>
</html>`;
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (err) {
    console.error('GET /api/og/certificate/:key error:', err);
    return res.redirect(302, '/#sertifikat');
  }
});

// Layani hasil build React (dist/) jika sudah di-build
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/sertifikat/:key', async (req, res, next) => {
    try {
      const indexPath = path.join(distDir, 'index.html');
      const cert = await findCertificateRecordByKey(req.params.key);
      if (!cert) return res.sendFile(indexPath);
      const rawHtml = fs.readFileSync(indexPath, 'utf-8');
      const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
      const host = req.headers['x-forwarded-host'] || req.get('host') || 'portofolio-farispratamaputra.my.id';
      const meta = buildCertificateOgMeta(cert, `${proto}://${host}`);
      res.set('Content-Type', 'text/html; charset=utf-8');
      return res.send(injectOgMeta(rawHtml, meta));
    } catch {
      return next();
    }
  });
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(400).json({ error: err.message || 'Terjadi kesalahan pada permintaan.' });
});

export default app;
