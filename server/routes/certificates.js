import { Router } from 'express';
import pool from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { deleteFromCloudinary } from '../config/cloudinary.js';

const router = Router();

let tableInitialized = false;
async function ensureCertificatesTable() {
  if (tableInitialized) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS certificates (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        issuer VARCHAR(150) NOT NULL,
        slug VARCHAR(255) DEFAULT NULL,
        category VARCHAR(80) NOT NULL DEFAULT 'Magang',
        issue_date VARCHAR(60) NOT NULL,
        credential_url VARCHAR(500) DEFAULT '',
        image_url VARCHAR(500) DEFAULT '',
        image_public_id VARCHAR(255) DEFAULT '',
        images_json LONGTEXT DEFAULT NULL,
        experience_id VARCHAR(100) DEFAULT NULL,
        description TEXT DEFAULT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    const [existingCols] = await pool.query('SHOW COLUMNS FROM certificates');
    const existingSet = new Set(existingCols.map((c) => c.Field));
    if (!existingSet.has('images_json')) {
      await pool.query('ALTER TABLE certificates ADD COLUMN `images_json` LONGTEXT DEFAULT NULL');
    }
    if (!existingSet.has('slug')) {
      await pool.query('ALTER TABLE certificates ADD COLUMN `slug` VARCHAR(255) DEFAULT NULL');
    }

    tableInitialized = true;
  } catch (err) {
    console.warn('ensureCertificatesTable warning:', err.message);
  }
}

export function slugifyText(input = '') {
  return String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 120);
}

export function buildCertificateSlug(title = '', issuer = '') {
  const titleSlug = slugifyText(title);
  const issuerSlug = slugifyText(issuer);
  if (!titleSlug) return issuerSlug;
  if (!issuerSlug) return titleSlug;
  const firstIssuerToken = issuerSlug.split('-')[0];
  if (titleSlug.includes(issuerSlug) || (firstIssuerToken && firstIssuerToken.length >= 4 && titleSlug.includes(firstIssuerToken))) {
    return titleSlug;
  }
  return `${titleSlug}-${issuerSlug}`.slice(0, 140).replace(/-+$/g, '');
}

async function resolveUniqueSlug(baseSlug, excludeId = null) {
  const cleaned = slugifyText(baseSlug) || 'sertifikat';
  const [rows] = await pool.query('SELECT id, slug FROM certificates');
  const taken = new Set(
    rows
      .filter((r) => excludeId === null || String(r.id) !== String(excludeId))
      .map((r) => String(r.slug || '').toLowerCase())
      .filter(Boolean)
  );
  if (!taken.has(cleaned)) return cleaned;
  let counter = 2;
  while (taken.has(`${cleaned}-${counter}`)) {
    counter += 1;
  }
  return `${cleaned}-${counter}`;
}

function parseRawImages(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeImagesArray(rawImages, fallbackUrl = '', fallbackPublicId = '') {
  const parsed = parseRawImages(rawImages);
  const normalized = parsed
    .map((item, idx) => {
      if (typeof item === 'string') {
        const url = item.trim();
        return url
          ? { url, publicId: '', label: '', caption: '', order: idx }
          : null;
      }
      if (item && typeof item === 'object' && typeof item.url === 'string' && item.url.trim()) {
        return {
          url: item.url.trim(),
          publicId: String(item.publicId || item.public_id || '').trim(),
          label: String(item.label || '').trim().slice(0, 120),
          caption: String(item.caption || '').trim().slice(0, 300),
          order: Number.isFinite(Number(item.order)) ? Number(item.order) : idx,
        };
      }
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx }));

  if (normalized.length > 0) return normalized;

  const cleanFallback = String(fallbackUrl || '').trim();
  if (cleanFallback) {
    return [
      {
        url: cleanFallback,
        publicId: String(fallbackPublicId || '').trim(),
        label: '',
        caption: '',
        order: 0,
      },
    ];
  }

  return [];
}

export function normalizeCertificate(row) {
  const images = normalizeImagesArray(row.images_json, row.image_url, row.image_public_id);
  const cover = images[0] || null;
  const computedSlug = slugifyText(row.slug || '') || buildCertificateSlug(row.title, row.issuer) || String(row.id);
  return {
    id: row.id,
    slug: computedSlug,
    title: row.title,
    issuer: row.issuer,
    category: row.category,
    issueDate: row.issue_date,
    credentialUrl: row.credential_url || '',
    imageUrl: cover ? cover.url : (row.image_url || ''),
    imagePublicId: cover ? cover.publicId : (row.image_public_id || ''),
    images,
    imageUrls: images.map((img) => img.url),
    experienceId: row.experience_id || '',
    description: row.description || '',
    sortOrder: row.sort_order,
  };
}

export async function findCertificateRecordByKey(rawKey = '') {
  await ensureCertificatesTable();
  const key = String(rawKey || '').trim().toLowerCase();
  if (!key) return null;

  const [rows] = await pool.query('SELECT * FROM certificates ORDER BY sort_order ASC, id DESC');
  const list = rows.map(normalizeCertificate);

  const exactSlug = list.find((c) => String(c.slug || '').toLowerCase() === key);
  if (exactSlug) return exactSlug;

  const byId = list.find((c) => String(c.id) === key);
  if (byId) return byId;

  const trailingMatch = key.match(/-(\d+)$/);
  if (trailingMatch) {
    const byTrailing = list.find((c) => String(c.id) === trailingMatch[1]);
    if (byTrailing) return byTrailing;
  }
  return null;
}

// Publik: ambil semua sertifikat
router.get('/', async (_req, res) => {
  try {
    await ensureCertificatesTable();
    const [rows] = await pool.query('SELECT * FROM certificates ORDER BY sort_order ASC, id DESC');
    return res.json({ data: rows.map(normalizeCertificate) });
  } catch (err) {
    console.error('GET /certificates error:', err);
    return res.status(500).json({ error: 'Gagal mengambil daftar sertifikat.' });
  }
});

// Publik: ambil satu sertifikat berdasarkan slug atau id
router.get('/:key', async (req, res) => {
  try {
    const cert = await findCertificateRecordByKey(req.params.key);
    if (!cert) {
      return res.status(404).json({ error: 'Sertifikat tidak ditemukan.' });
    }
    return res.json({ data: cert });
  } catch (err) {
    console.error('GET /certificates/:key error:', err);
    return res.status(500).json({ error: 'Gagal mengambil detail sertifikat.' });
  }
});

// Admin: tambah sertifikat baru
router.post('/', requireAdmin, async (req, res) => {
  try {
    await ensureCertificatesTable();
    const {
      title,
      issuer,
      slug: rawSlug = '',
      category = 'Magang',
      issueDate = '',
      credentialUrl = '',
      imageUrl = '',
      imagePublicId = '',
      images: rawImages,
      experienceId = null,
      description = '',
      sortOrder = 0,
    } = req.body || {};

    if (!title || !issuer) {
      return res.status(400).json({ error: 'title dan issuer wajib diisi.' });
    }

    const baseSlug = slugifyText(rawSlug) || buildCertificateSlug(title, issuer);
    const uniqueSlug = await resolveUniqueSlug(baseSlug);
    const images = normalizeImagesArray(rawImages, imageUrl, imagePublicId);
    const coverUrl = images[0]?.url || imageUrl || '';
    const coverPublicId = images[0]?.publicId || imagePublicId || '';
    const imagesJson = images.length > 0 ? JSON.stringify(images) : null;

    const [result] = await pool.query(
      `INSERT INTO certificates
       (title, issuer, slug, category, issue_date, credential_url, image_url, image_public_id, images_json, experience_id, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        issuer,
        uniqueSlug,
        category,
        issueDate,
        credentialUrl,
        coverUrl,
        coverPublicId,
        imagesJson,
        experienceId || null,
        description,
        sortOrder,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM certificates WHERE id = ?', [result.insertId]);
    return res.status(201).json({ data: normalizeCertificate(rows[0]) });
  } catch (err) {
    console.error('POST /certificates error:', err);
    return res.status(500).json({ error: 'Gagal menambahkan sertifikat.' });
  }
});

// Admin: perbarui sertifikat
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    await ensureCertificatesTable();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM certificates WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ error: 'Sertifikat tidak ditemukan.' });
    }

    const prev = existing[0];
    const body = req.body || {};

    const prevImages = normalizeImagesArray(prev.images_json, prev.image_url, prev.image_public_id);
    let nextImages;
    if (Array.isArray(body.images)) {
      nextImages = normalizeImagesArray(body.images);
    } else if (body.imageUrl !== undefined || body.imagePublicId !== undefined) {
      nextImages = normalizeImagesArray(
        null,
        body.imageUrl ?? prev.image_url,
        body.imagePublicId ?? prev.image_public_id
      );
    } else {
      nextImages = prevImages;
    }

    const nextCoverUrl = nextImages[0]?.url || (Array.isArray(body.images) ? '' : (body.imageUrl ?? prev.image_url ?? ''));
    const nextCoverPublicId = nextImages[0]?.publicId || (Array.isArray(body.images) ? '' : (body.imagePublicId ?? prev.image_public_id ?? ''));
    const nextImagesJson = nextImages.length > 0 ? JSON.stringify(nextImages) : null;

    const nextTitle = body.title ?? prev.title;
    const nextIssuer = body.issuer ?? prev.issuer;
    const baseSlug =
      body.slug !== undefined && String(body.slug).trim()
        ? slugifyText(body.slug)
        : (prev.slug || buildCertificateSlug(nextTitle, nextIssuer));
    const uniqueSlug = await resolveUniqueSlug(baseSlug, id);

    await pool.query(
      `UPDATE certificates
       SET title = ?, issuer = ?, slug = ?, category = ?, issue_date = ?, credential_url = ?,
           image_url = ?, image_public_id = ?, images_json = ?, experience_id = ?, description = ?, sort_order = ?
       WHERE id = ?`,
      [
        nextTitle,
        nextIssuer,
        uniqueSlug,
        body.category ?? prev.category,
        body.issueDate ?? prev.issue_date,
        body.credentialUrl ?? prev.credential_url,
        nextCoverUrl,
        nextCoverPublicId,
        nextImagesJson,
        body.experienceId !== undefined ? (body.experienceId || null) : prev.experience_id,
        body.description ?? prev.description,
        body.sortOrder ?? prev.sort_order,
        id,
      ]
    );

    // Hapus aset Cloudinary lama yang sudah dibuang dari galeri
    if (Array.isArray(body.images)) {
      const nextPublicIds = new Set(nextImages.map((img) => img.publicId).filter(Boolean));
      const removedPublicIds = new Set();
      prevImages.forEach((img) => {
        if (img.publicId && !nextPublicIds.has(img.publicId)) {
          removedPublicIds.add(img.publicId);
        }
      });
      if (prev.image_public_id && !nextPublicIds.has(prev.image_public_id)) {
        removedPublicIds.add(prev.image_public_id);
      }
      removedPublicIds.forEach((pid) => {
        deleteFromCloudinary(pid).catch(() => {});
      });
    }

    const [rows] = await pool.query('SELECT * FROM certificates WHERE id = ?', [id]);
    return res.json({ data: normalizeCertificate(rows[0]) });
  } catch (err) {
    console.error('PUT /certificates/:id error:', err);
    return res.status(500).json({ error: 'Gagal memperbarui sertifikat.' });
  }
});

// Admin: hapus sertifikat
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await ensureCertificatesTable();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM certificates WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ error: 'Sertifikat tidak ditemukan.' });
    }

    const row = existing[0];
    const imgs = normalizeImagesArray(row.images_json, row.image_url, row.image_public_id);
    const publicIdsToDelete = new Set(imgs.map((img) => img.publicId).filter(Boolean));
    if (row.image_public_id) publicIdsToDelete.add(row.image_public_id);

    publicIdsToDelete.forEach((pid) => {
      deleteFromCloudinary(pid).catch(() => {});
    });

    await pool.query('DELETE FROM certificates WHERE id = ?', [id]);
    return res.json({ deleted: true, id: Number(id) });
  } catch (err) {
    console.error('DELETE /certificates/:id error:', err);
    return res.status(500).json({ error: 'Gagal menghapus sertifikat.' });
  }
});

export default router;
