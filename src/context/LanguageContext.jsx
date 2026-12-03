import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { UI_TRANSLATIONS, resolveLocalTranslation } from '../i18n/translations';
import { translateBatch } from '../services/api';

const LANG_STORAGE_KEY = 'faris-portfolio-lang';
const TR_CACHE_STORAGE_KEY = 'faris-portfolio-tr-en-v2';
const LEGACY_CACHE_KEYS = ['faris-portfolio-tr-en-v1'];
const TRANSLATE_CHUNK_SIZE = 15;

const LanguageContext = createContext(null);

const ID_SENTENCE_HINT_RE =
  /\b(yang|dan|dengan|untuk|pada|dari|serta|sebagai|berbasis|menggunakan|melalui|dalam|terhadap|hingga|secara|mahasiswa|pengembangan|perancangan|sistem|aplikasi|pengujian|berfokus|terampil|mengolah|menghasilkan|memastikan|mendukung|bekerja|pengalaman|layanan|jaringan|perangkat|keamanan|otomasi)\b/i;

function isLikelyUntranslatedIndonesian(orig, translated) {
  if (typeof orig !== 'string' || typeof translated !== 'string') return false;
  const o = orig.trim();
  const t = translated.trim();
  if (!t) return true;
  return o === t && o.length >= 20 && ID_SENTENCE_HINT_RE.test(o);
}

function readInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

function readInitialCache() {
  try {
    LEGACY_CACHE_KEYS.forEach((legacyKey) => {
      try {
        localStorage.removeItem(legacyKey);
      } catch {
        // ignore
      }
    });
    const raw = localStorage.getItem(TR_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const cleaned = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim() && !isLikelyUntranslatedIndonesian(k, v)) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readInitialLang);
  const [enCache, setEnCache] = useState(readInitialCache);
  const [translating, setTranslating] = useState(false);
  const inFlightRef = useRef(new Set());
  const cacheRef = useRef(enCache);

  useEffect(() => {
    cacheRef.current = enCache;
  }, [enCache]);

  const setLang = useCallback((nextLang) => {
    const normalized = nextLang === 'en' ? 'en' : 'id';
    setLangState(normalized);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = normalized;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Helper terjemahan UI statis dengan substitusi variabel {key}
  const t = useCallback(
    (key, vars) => {
      const dict = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.id;
      let val = getByPath(dict, key);
      if (val === undefined) {
        val = getByPath(UI_TRANSLATIONS.id, key);
      }
      if (typeof val !== 'string') return val !== undefined ? val : key;
      if (!vars) return val;
      return Object.entries(vars).reduce(
        (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? '')),
        val
      );
    },
    [lang]
  );

  // Helper terjemahan teks dinamis dari database
  const tr = useCallback(
    (text) => {
      if (typeof text !== 'string') return text;
      if (lang !== 'en') return text;
      const trimmed = text.trim();
      if (!trimmed) return text;

      const localHit = resolveLocalTranslation(trimmed);
      if (localHit) return localHit;

      const cached = enCache[trimmed];
      if (cached) return cached;

      return text;
    },
    [lang, enCache]
  );

  // Batch fetch terjemahan dalam potongan kecil (chunk 15) agar cepat, responsif & bebas timeout Vercel
  const ensureTranslations = useCallback(async (texts = []) => {
    if (lang !== 'en' || !Array.isArray(texts) || texts.length === 0) return;

    const currentCache = cacheRef.current;
    const missing = [];
    const seenInBatch = new Set();

    for (const raw of texts) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (!trimmed || seenInBatch.has(trimmed)) continue;
      seenInBatch.add(trimmed);
      if (resolveLocalTranslation(trimmed)) continue;
      if (currentCache[trimmed] && !isLikelyUntranslatedIndonesian(trimmed, currentCache[trimmed])) continue;
      if (inFlightRef.current.has(trimmed)) continue;
      missing.push(trimmed);
    }

    if (missing.length === 0) return;

    missing.forEach((item) => inFlightRef.current.add(item));
    setTranslating(true);

    try {
      for (let i = 0; i < missing.length; i += TRANSLATE_CHUNK_SIZE) {
        const chunk = missing.slice(i, i + TRANSLATE_CHUNK_SIZE);
        const result = await translateBatch(chunk, 'en', 'auto');
        if (result && typeof result === 'object') {
          const validEntries = {};
          for (const [orig, translated] of Object.entries(result)) {
            if (typeof translated === 'string' && translated.trim() && !isLikelyUntranslatedIndonesian(orig, translated)) {
              validEntries[orig] = translated;
            }
          }
          if (Object.keys(validEntries).length > 0) {
            setEnCache((prev) => {
              const next = { ...prev, ...validEntries };
              cacheRef.current = next;
              try {
                localStorage.setItem(TR_CACHE_STORAGE_KEY, JSON.stringify(next));
              } catch {
                // ignore quota errors
              }
              return next;
            });
          }
        }
      }
    } finally {
      missing.forEach((item) => inFlightRef.current.delete(item));
      if (inFlightRef.current.size === 0) {
        setTranslating(false);
      }
    }
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      tr,
      ensureTranslations,
      translating,
    }),
    [lang, setLang, t, tr, ensureTranslations, translating]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    // Fallback aman jika komponen dirender di luar LanguageProvider (mis. AdminPanel)
    return {
      lang: 'id',
      setLang: () => {},
      t: (key, vars) => {
        let val = getByPath(UI_TRANSLATIONS.id, key);
        if (typeof val !== 'string') return val !== undefined ? val : key;
        if (!vars) return val;
        return Object.entries(vars).reduce(
          (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? '')),
          val
        );
      },
      tr: (text) => text,
      ensureTranslations: async () => {},
      translating: false,
    };
  }
  return ctx;
}
