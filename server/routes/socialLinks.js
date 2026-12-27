import { Router } from 'express';
import pool from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

let tableReady = false;
let initPromise = null;

function normalizeWaDigits(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '6281219534692';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function formatWaDisplay(raw = '') {
  const digits = normalizeWaDigits(raw);
  if (digits.startsWith('62') && digits.length >= 11) {
    const rest = digits.slice(2);
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
  }
  return raw || '+62 812-1953-4692';
}

function extractHandle(url = '', fallback = '') {
  const clean = String(url || '').trim();
  if (!clean) return fallback;
  try {
    const parsed = new URL(clean);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length > 0) {
      const last = parts[parts.length - 1];
      return last.startsWith('@') ? last : `@${last}`;
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

async function deduplicateSocialLinks() {
  const [rows] = await pool.query('SELECT id, platform_key, url, sort_order FROM social_links ORDER BY id ASC');
  const seen = new Set();
  const duplicateIds = [];

  for (const row of rows) {
    const key = `${String(row.platform_key || 'custom').trim().toLowerCase()}|${String(row.url || '').trim().toLowerCase().replace(/\/+$/, '')}`;
    if (seen.has(key)) {
      duplicateIds.push(row.id);
    } else {
      seen.add(key);
    }
  }

  if (duplicateIds.length > 0) {
    const placeholders = duplicateIds.map(() => '?').join(',');
    await pool.query(`DELETE FROM social_links WHERE id IN (${placeholders})`, duplicateIds);
  }
}

async function ensureSocialLinksTable() {
  if (tableReady) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS social_links (
        id INT AUTO_INCREMENT PRIMARY KEY,
        platform_key VARCHAR(40) NOT NULL DEFAULT 'custom',
        label VARCHAR(100) NOT NULL,
        handle VARCHAR(160) DEFAULT '',
        badge VARCHAR(80) DEFAULT '',
        description TEXT DEFAULT NULL,
        url VARCHAR(500) NOT NULL,
        cta_label VARCHAR(80) DEFAULT '',
        custom_icon_url VARCHAR(500) DEFAULT '',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        sort_order INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Cek apakah tabel masih kosong; jika ya, seed awal dari 6 saluran profil yang ada
    const [countRows] = await pool.query('SELECT COUNT(*) AS cnt FROM social_links');
    const count = Number(countRows[0]?.cnt || 0);

    if (count === 0) {
      let profileRow = null;
      try {
        const [profRows] = await pool.query('SELECT * FROM profile_settings WHERE id = 1');
        profileRow = profRows[0] || null;
      } catch {
        profileRow = null;
      }

      const linkedinUrl = profileRow?.linkedin_url || 'https://linkedin.com/in/faris-pratama-putra';
      const githubUrl = profileRow?.github_url || 'https://github.com/Farispratama86';
      const instagramUrl = profileRow?.instagram_url || 'https://instagram.com/fpratamaputra';
      const tiktokUrl = profileRow?.tiktok_url || 'https://tiktok.com/@fpratamaputra';
      const waDigits = normalizeWaDigits(profileRow?.whatsapp || '6281219534692');
      const waDisplay = formatWaDisplay(profileRow?.whatsapp || '6281219534692');
      const emailAddr = profileRow?.email || 'farispakez1209@gmail.com';

      const seedItems = [
        {
          platform_key: 'linkedin',
          label: 'LinkedIn',
          handle: 'Faris Pratama Putra',
          badge: 'Profesional',
          description: 'Jejaring profesional, rekam jejak karier & relasi industri',
          url: linkedinUrl,
          cta_label: 'Buka LinkedIn',
          custom_icon_url: '',
          is_active: 1,
          sort_order: 0,
        },
        {
          platform_key: 'github',
          label: 'GitHub',
          handle: extractHandle(githubUrl, '@Farispratama86'),
          badge: 'Code & Proyek',
          description: 'Repositori kode, source code web, ML, dan proyek IoT',
          url: githubUrl,
          cta_label: 'Buka GitHub',
          custom_icon_url: '',
          is_active: 1,
          sort_order: 1,
        },
        {
          platform_key: 'instagram',
          label: 'Instagram',
          handle: extractHandle(instagramUrl, '@fpratamaputra'),
          badge: 'Aktivitas & Media',
          description: 'Dokumentasi kegiatan kampus, project insight & networking',
          url: instagramUrl,
          cta_label: 'Buka Instagram',
          custom_icon_url: '',
          is_active: 1,
          sort_order: 2,
        },
        {
          platform_key: 'tiktok',
          label: 'TikTok',
          handle: extractHandle(tiktokUrl, '@fpratamaputra'),
          badge: 'Video Edukasi',
          description: 'Short video seputar teknologi, tutorial koding & IT hardware',
          url: tiktokUrl,
          cta_label: 'Buka TikTok',
          custom_icon_url: '',
          is_active: 1,
          sort_order: 3,
        },
        {
          platform_key: 'whatsapp',
          label: 'WhatsApp',
          handle: waDisplay,
          badge: 'Fast Response',
          description: 'Komunikasi langsung, konsultasi cepat & koordinasi proyek',
          url: `https://wa.me/${waDigits}`,
          cta_label: 'Chat WhatsApp',
          custom_icon_url: '',
          is_active: 1,
          sort_order: 4,
        },
        {
          platform_key: 'email',
          label: 'Email Resmi',
          handle: emailAddr,
          badge: 'Email Kontak',
          description: 'Proposal kerja sama resmi, rekrutmen & korespondensi',
          url: `mailto:${emailAddr}`,
          cta_label: 'Kirim Email',
          custom_icon_url: '',
          is_active: 1,
          sort_order: 5,
        },
      ];

      for (const item of seedItems) {
        await pool.query(
          `INSERT INTO social_links
           (platform_key, label, handle, badge, description, url, cta_label, custom_icon_url, is_active, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.platform_key,
            item.label,
            item.handle,
            item.badge,
            item.description,
            item.url,
            item.cta_label,
            item.custom_icon_url,
            item.is_active,
            item.sort_order,
          ]
        );
      }
    }

    // Bersihkan duplikat bila sempat terjadi double-seed di cold start serverless
    await deduplicateSocialLinks();
    tableReady = true;
  })().finally(() => {
    initPromise = null;
  });

  return initPromise;
}

function normalizeSocialLink(row) {
  return {
    id: row.id,
    platformKey: row.platform_key || 'custom',
    label: row.label || '',
    handle: row.handle || '',
    badge: row.badge || '',
    description: row.description || '',
    url: row.url || '',
    ctaLabel: row.cta_label || '',
    customIconUrl: row.custom_icon_url || '',
    isActive: row.is_active === 1 || row.is_active === true,
    sortOrder: Number(row.sort_order || 0),
  };
}

function sanitizeUrl(raw = '') {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(val)) return val;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return `mailto:${val}`;
  return `https://${val}`;
}

// Publik: ambil seluruh saluran media sosial (urut sort_order ASC, id ASC)
router.get('/', async (_req, res) => {
  try {
    await ensureSocialLinksTable();
    const [rows] = await pool.query('SELECT * FROM social_links ORDER BY sort_order ASC, id ASC');
    return res.json({ data: rows.map(normalizeSocialLink) });
  } catch (err) {
    console.error('GET /social-links error:', err);
    return res.status(500).json({ error: 'Gagal mengambil daftar saluran media sosial.' });
  }
});

// Admin: reorder urutan saluran
router.patch('/reorder', requireAdmin, async (req, res) => {
  try {
    await ensureSocialLinksTable();
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    if (ids.length === 0) {
      return res.status(400).json({ error: 'Daftar ids wajib diisi.' });
    }
    for (let i = 0; i < ids.length; i += 1) {
      await pool.query('UPDATE social_links SET sort_order = ? WHERE id = ?', [i, ids[i]]);
    }
    const [rows] = await pool.query('SELECT * FROM social_links ORDER BY sort_order ASC, id ASC');
    return res.json({ data: rows.map(normalizeSocialLink) });
  } catch (err) {
    console.error('PATCH /social-links/reorder error:', err);
    return res.status(500).json({ error: 'Gagal memperbarui urutan saluran.' });
  }
});

// Admin: tambah saluran baru
router.post('/', requireAdmin, async (req, res) => {
  try {
    await ensureSocialLinksTable();
    const body = req.body || {};
    const label = String(body.label || '').trim();
    const url = sanitizeUrl(body.url);
    if (!label || !url) {
      return res.status(400).json({ error: 'label dan url wajib diisi.' });
    }

    const platformKey = String(body.platformKey || 'custom').trim().toLowerCase().slice(0, 40);
    // Cegah duplikasi URL + platform yang persis sama saat tambah baru
    const [existingDup] = await pool.query(
      'SELECT * FROM social_links WHERE LOWER(TRIM(platform_key)) = ? AND LOWER(TRIM(url)) = ? LIMIT 1',
      [platformKey, url.toLowerCase()]
    );
    if (existingDup.length > 0) {
      return res.status(409).json({ error: `Saluran "${label}" dengan URL tersebut sudah ada.` });
    }

    const [maxRows] = await pool.query('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM social_links');
    const nextOrder =
      body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))
        ? Number(body.sortOrder)
        : Number(maxRows[0]?.max_order ?? -1) + 1;

    const [result] = await pool.query(
      `INSERT INTO social_links
       (platform_key, label, handle, badge, description, url, cta_label, custom_icon_url, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        platformKey,
        label.slice(0, 100),
        String(body.handle || '').trim().slice(0, 160),
        String(body.badge || '').trim().slice(0, 80),
        String(body.description || '').trim(),
        url.slice(0, 500),
        String(body.ctaLabel || '').trim().slice(0, 80),
        String(body.customIconUrl || '').trim().slice(0, 500),
        body.isActive === false || body.isActive === 0 ? 0 : 1,
        nextOrder,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM social_links WHERE id = ?', [result.insertId]);
    return res.status(201).json({ data: normalizeSocialLink(rows[0]) });
  } catch (err) {
    console.error('POST /social-links error:', err);
    return res.status(500).json({ error: 'Gagal menambahkan saluran media sosial.' });
  }
});

// Admin: perbarui saluran
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    await ensureSocialLinksTable();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM social_links WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ error: 'Saluran tidak ditemukan.' });
    }

    const prev = existing[0];
    const body = req.body || {};
    const nextUrl = body.url !== undefined ? sanitizeUrl(body.url) : prev.url;
    const nextLabel = body.label !== undefined ? String(body.label).trim() : prev.label;
    if (!nextLabel || !nextUrl) {
      return res.status(400).json({ error: 'label dan url wajib diisi.' });
    }

    await pool.query(
      `UPDATE social_links
       SET platform_key = ?, label = ?, handle = ?, badge = ?, description = ?,
           url = ?, cta_label = ?, custom_icon_url = ?, is_active = ?, sort_order = ?
       WHERE id = ?`,
      [
        body.platformKey !== undefined ? String(body.platformKey).trim().toLowerCase().slice(0, 40) : prev.platform_key,
        nextLabel.slice(0, 100),
        body.handle !== undefined ? String(body.handle).trim().slice(0, 160) : prev.handle,
        body.badge !== undefined ? String(body.badge).trim().slice(0, 80) : prev.badge,
        body.description !== undefined ? String(body.description).trim() : prev.description,
        nextUrl.slice(0, 500),
        body.ctaLabel !== undefined ? String(body.ctaLabel).trim().slice(0, 80) : prev.cta_label,
        body.customIconUrl !== undefined ? String(body.customIconUrl).trim().slice(0, 500) : prev.custom_icon_url,
        body.isActive !== undefined ? (body.isActive === false || body.isActive === 0 ? 0 : 1) : prev.is_active,
        body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : prev.sort_order,
        id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM social_links WHERE id = ?', [id]);
    return res.json({ data: normalizeSocialLink(rows[0]) });
  } catch (err) {
    console.error('PUT /social-links/:id error:', err);
    return res.status(500).json({ error: 'Gagal memperbarui saluran media sosial.' });
  }
});

// Admin: hapus saluran
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await ensureSocialLinksTable();
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM social_links WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ error: 'Saluran tidak ditemukan.' });
    }
    await pool.query('DELETE FROM social_links WHERE id = ?', [id]);
    return res.json({ deleted: true, id: Number(id) });
  } catch (err) {
    console.error('DELETE /social-links/:id error:', err);
    return res.status(500).json({ error: 'Gagal menghapus saluran media sosial.' });
  }
});

export default router;
