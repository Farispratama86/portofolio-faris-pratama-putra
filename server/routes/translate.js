import { Router } from 'express';

const router = Router();

// Cache memori sederhana di server agar terjemahan teks yang sama tidak memanggil Google Translate berulang kali
const serverTranslationCache = new Map();
const MAX_CACHE_ENTRIES = 1000;

// Daftar nama orang, instansi, proyek, dan istilah teknis yang HARUS tetap utuh (tidak diterjemahkan)
const PROTECTED_TERMS = [
  'PT Vinix Seven Aurum (VINIX7)',
  'PT Vinix Seven Aurum',
  'Universitas Duta Bangsa Surakarta',
  'Universitas Duta Bangsa',
  'SMK Muhammadiyah 1 Gondangrejo',
  'Speed Computer Surakarta',
  'Faris Pratama Putra',
  'Aiven Cloud MySQL',
  'Vercel Serverless',
  'WeMos D1 Mini',
  'Telegram Bot API',
  'Facebook Marketplace',
  'WhatsApp Business',
  'Java Swing GUI',
  'Exploratory Data Analysis',
  'Speed Computer',
  'FIKOM Preloved',
  'Data Analytics',
  'Data Analysis',
  'Data Entry',
  'Tailwind CSS',
  'scikit-learn',
  'NetBeans IDE',
  'Arduino IDE',
  'Arduino Uno',
  'Blynk Cloud',
  'TiDB Cloud',
  'Google Cloud',
  'UAT Testing',
  'OpenPyXL',
  'PyInstaller',
  'DuckDB',
  'Plotly',
  'Pandas',
  'NumPy',
  'K-Means',
  'FPDF2',
  'Node.js',
  'Express',
  'Cloudinary',
  'Java Swing',
  'JavaScript',
  'TypeScript',
  'PostgreSQL',
  'Streamlit',
  'Blynk API',
  'XGBoost',
  'CRISP-DM',
  'REST API',
  'Mikrotik',
  'WhatsApp',
  'Instagram',
  'LinkedIn',
  'LAN/WLAN',
  'ESP8266',
  'HC-SR04',
  'Tkinter',
  'Netlify',
  'SENATIB',
  'Aksademy',
  'Skillpedia',
  'TRrecPro',
  'Xperimind.id',
  'VINIX7',
  'Vercel',
  'GitHub',
  'SQLite',
  'Python',
  'ESP32',
  'Blynk',
  'React',
  'MySQL',
  'Aiven',
  'HTML5',
  'PyQt',
  'MQ-2',
  'CSS3',
  'TiDB',
  'Vite',
  'Java',
  'PHP',
  'C++',
  'UDB',
  'RFM',
  'Git',
  'SSO',
  'COD',
  'UAT',
  'POS',
  'IoT',
  'UI/UX',
  'API',
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskProtectedTerms(text) {
  const placeholders = [];
  let masked = text;

  for (const term of PROTECTED_TERMS) {
    const isShortAlpha = /^[A-Za-z0-9+/. -]{1,5}$/.test(term);
    const pattern = isShortAlpha
      ? new RegExp(`(?<![A-Za-z0-9])${escapeRegex(term)}(?![A-Za-z0-9])`, 'g')
      : new RegExp(escapeRegex(term), 'g');

    masked = masked.replace(pattern, (match) => {
      const idx = placeholders.length;
      placeholders.push(match);
      return `ZXQ${idx}XZ`;
    });
  }

  return { masked, placeholders };
}

function unmaskProtectedTerms(text, placeholders) {
  if (!placeholders.length) return text;
  return text.replace(/ZXQ\s*(\d+)\s*XZ/gi, (full, idxStr) => {
    const idx = Number(idxStr);
    return Number.isInteger(idx) && placeholders[idx] !== undefined ? placeholders[idx] : full;
  });
}

async function fetchGoogleGtx(masked, sourceLang, targetLang) {
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx` +
    `&sl=${encodeURIComponent(sourceLang)}` +
    `&tl=${encodeURIComponent(targetLang)}` +
    `&dt=t&q=${encodeURIComponent(masked)}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) throw new Error(`gtx status ${res.status}`);
  const data = await res.json();
  if (Array.isArray(data) && Array.isArray(data[0])) {
    const out = data[0]
      .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
      .join('')
      .trim();
    if (out) return out;
  }
  throw new Error('gtx empty');
}

async function fetchGoogleClients5(masked, sourceLang, targetLang) {
  const url =
    `https://clients5.google.com/translate_a/t?client=dict-chrome-ex` +
    `&sl=${encodeURIComponent(sourceLang)}` +
    `&tl=${encodeURIComponent(targetLang)}` +
    `&q=${encodeURIComponent(masked)}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) throw new Error(`clients5 status ${res.status}`);
  const data = await res.json();
  if (Array.isArray(data)) {
    const first = data[0];
    if (typeof first === 'string' && first.trim()) return first.trim();
    if (Array.isArray(first) && typeof first[0] === 'string' && first[0].trim()) {
      return first[0].trim();
    }
  }
  throw new Error('clients5 empty');
}

async function fetchMyMemory(masked, sourceLang, targetLang) {
  if (masked.length > 480) throw new Error('mymemory length exceeded');
  const src = sourceLang === 'en' ? 'en' : 'id';
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(masked)}&langpair=${src}|${targetLang}`;
  const res = await fetch(url, {
    method: 'GET',
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) throw new Error(`mymemory status ${res.status}`);
  const data = await res.json();
  const out = data?.responseData?.translatedText;
  if (typeof out === 'string' && out.trim() && data?.responseStatus === 200) {
    return out.trim();
  }
  throw new Error('mymemory empty');
}

async function translateSingleViaGoogle(text, sourceLang = 'auto', targetLang = 'en') {
  const cleanText = String(text || '').trim();
  if (!cleanText) return text;

  const cacheKey = `${sourceLang}->${targetLang}:${cleanText}`;
  if (serverTranslationCache.has(cacheKey)) {
    return serverTranslationCache.get(cacheKey);
  }

  const { masked, placeholders } = maskProtectedTerms(cleanText);
  let rawTranslated = '';

  const providers = [fetchGoogleGtx, fetchGoogleClients5, fetchMyMemory];
  let lastErr = null;

  for (const provider of providers) {
    try {
      rawTranslated = await provider(masked, sourceLang, targetLang);
      if (rawTranslated) break;
    } catch (err) {
      lastErr = err;
    }
  }

  if (!rawTranslated) {
    throw lastErr || new Error('Semua layanan terjemahan gagal');
  }

  const finalResult = unmaskProtectedTerms(rawTranslated, placeholders).trim();
  if (!finalResult) {
    throw new Error('Hasil terjemahan kosong');
  }

  if (serverTranslationCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = serverTranslationCache.keys().next().value;
    if (firstKey !== undefined) serverTranslationCache.delete(firstKey);
  }
  serverTranslationCache.set(cacheKey, finalResult);

  return finalResult;
}

// POST /api/translate
// Body: { texts: string[], sourceLang?: 'auto' | 'id' | 'en', targetLang?: 'en' | 'id' }
router.post('/', async (req, res) => {
  try {
    const rawTexts = Array.isArray(req.body?.texts) ? req.body.texts : [];
    const reqSource = req.body?.sourceLang;
    const sourceLang = reqSource === 'en' ? 'en' : reqSource === 'id' ? 'id' : 'auto';
    const targetLang = req.body?.targetLang === 'id' ? 'id' : 'en';

    const uniqueTexts = Array.from(
      new Set(
        rawTexts
          .filter((t) => typeof t === 'string' && t.trim().length > 0)
          .map((t) => t.trim())
      )
    ).slice(0, 250);

    if (uniqueTexts.length === 0 || (sourceLang !== 'auto' && sourceLang === targetLang)) {
      const identity = {};
      uniqueTexts.forEach((t) => {
        identity[t] = t;
      });
      return res.json({ translations: identity, failed: [], fallback: false });
    }

    const translations = {};
    const failed = [];

    // Proses paralel bertahap (maksimal 5 sekaligus) agar cepat & tidak memicu rate-limit
    const CONCURRENCY = 5;
    for (let i = 0; i < uniqueTexts.length; i += CONCURRENCY) {
      const batch = uniqueTexts.slice(i, i + CONCURRENCY);
      const results = await Promise.all(
        batch.map(async (orig) => {
          try {
            const tr = await translateSingleViaGoogle(orig, sourceLang, targetLang);
            return { orig, tr, ok: true };
          } catch {
            return { orig, tr: null, ok: false };
          }
        })
      );
      results.forEach(({ orig, tr, ok }) => {
        if (ok && typeof tr === 'string' && tr.length > 0) {
          translations[orig] = tr;
        } else {
          // PENTING: Jangan simpan teks asli gagal sebagai terjemahan agar cache klien tidak teracuni
          failed.push(orig);
        }
      });
    }

    return res.json({ translations, failed, fallback: failed.length > 0 });
  } catch (err) {
    console.error('Translate error:', err);
    return res.json({ translations: {}, failed: [], fallback: true });
  }
});

export default router;
