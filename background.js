'use strict';

const DEFAULT_TARGET_LANG = 'vi';
const DEFAULT_MASK_PII = true;
const DEFAULT_ALLOW_MYMEMORY = false;
const MAX_MEM_CACHE = 300;
const MAX_SESSION_CACHE = 250;
const SESSION_CACHE_KEY = 'bst_cache_v2';
const FETCH_TIMEOUT_MS = 8000;

const MAX_BATCH_INPUT = 24;
const MAX_INPUT_CHARS = 3000;
const MYMEMORY_MAX_TOTAL_CHARS = 1350;
const BASE_RATE_LIMIT_COOLDOWN_MS = 15000;
const MAX_RATE_LIMIT_COOLDOWN_MS = 60000;
const TARGET_LANG_RE = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/;
const SOURCE_LANG_RE = /^(?:auto|[a-z]{2,3}(?:-[A-Za-z]{2,4})?)$/;

const PII_PATTERNS = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]{0,8192}?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
  /\b(?:sk-[A-Za-z0-9_-]{16,}|sk_(?:live|test)_[A-Za-z0-9_-]{12,}|rk_(?:live|test)_[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|ghs_[A-Za-z0-9]{20,}|ghu_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{16,}|hf_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AIza[0-9A-Za-z_-]{20,}|(?:AKIA|ASIA)[0-9A-Z]{16})\b/g,
  /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}\b/gi,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /(?:^|[\s?&;,])(?:password|passwd|pwd|pw|secret|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|refresh[_-]?token|client[_-]?secret|session(?:_?id)?|token|otp|pin)\s*[:=]\s*(?:'[^'\r\n]{1,4096}'|"[^"\r\n]{1,4096}"|[^\s,;&'"]{1,4096})/gi,
  /[?&](?:token|key|api_key|apikey|code|secret|client_secret|refresh_token|access_token|session)=[^\s&#]{1,4096}/gi,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  /(?<!\d)(?:(?:\+84|0084)[ .-]?(?:\(0\)[ .-]?)?(?:2\d|[35789]\d)(?:[ .-]?\d){7,8}|0(?:2\d[ .-]?\d(?:[ .-]?\d){6,7}|[35789]\d(?:[ .-]?\d){7})|\+\d{1,3}[ .-]?\(?\d{2,4}\)?[ .-]?\d{3,4}[ .-]?\d{3,4})(?!\d)/g,
  /(?<!\d)0\d{11}(?!\d)/g,
  /(?<!\d)(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})(?!\d)/g,
];

const CARD_CANDIDATE_RE = /(?<!\d)(?:\d[ .\-\u00A0]?){13,19}(?!\d)/g;

function isValidLuhn(rawDigits) {
  const digits = String(rawDigits || '').replace(/\D+/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  let doubleDigit = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (doubleDigit) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

function maskSensitive(text) {
  if (!text || typeof text !== 'string') return { masked: text || '', entries: [] };
  const entries = [];
  let masked = text;
  let counter = 1;
  const nonce = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X') || 'ABCD';
  const nextToken = () => {
    let token = `ZXQ${nonce}${counter}QZ`;
    while (text.includes(token) || masked.includes(token)) {
      counter += 1;
      token = `ZXQ${nonce}${counter}QZ`;
    }
    counter += 1;
    return token;
  };
  const issueToken = (match) => {
    const trimmed = match.replace(/[ .\-\u00A0]+$/, '');
    const suffix = match.slice(trimmed.length);
    const token = nextToken();
    entries.push({ token, value: trimmed });
    return token + suffix;
  };

  for (const regex of PII_PATTERNS) {
    regex.lastIndex = 0;
    masked = masked.replace(regex, (match) => {
      const leadMatch = match.match(/^[\s?&;,]/);
      const lead = leadMatch ? leadMatch[0] : '';
      const payload = lead ? match.slice(1) : match;
      const token = nextToken();
      entries.push({ token, value: payload });
      return lead + token;
    });
  }

  CARD_CANDIDATE_RE.lastIndex = 0;
  masked = masked.replace(CARD_CANDIDATE_RE, (match) => {
    const trimmed = match.replace(/[ .\-\u00A0]+$/, '');
    if (!isValidLuhn(trimmed)) return match;
    return issueToken(match);
  });

  return { masked, entries };
}

function restoreSensitive(text, entries) {
  if (!text || !entries || entries.length === 0) return text || '';
  let restored = text;
  for (const { token, value } of entries) {
    const flexible = new RegExp(token.split('').join('\\s*'), 'gi');
    restored = restored.replace(flexible, () => value);
  }
  return restored;
}

function splitForMyMemory(text, maxLen = 450, maxChunks = 3) {
  if (text.length > maxLen * maxChunks) {
    throw new Error('Đoạn văn quá dài đối với dịch vụ dự phòng MyMemory (tối đa 1.350 ký tự).');
  }
  if (text.length <= maxLen) return [text];
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const chunks = [];
  let cur = '';
  for (const part of sentences) {
    if ((cur + part).length <= maxLen) {
      cur += part;
    } else {
      if (cur.trim()) chunks.push(cur.trim());
      if (part.length > maxLen) {
        let rest = part;
        while (rest.length > maxLen) {
          chunks.push(rest.slice(0, maxLen));
          rest = rest.slice(maxLen);
        }
        cur = rest;
      } else {
        cur = part;
      }
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  if (chunks.length > maxChunks) {
    throw new Error('Đoạn văn vượt giới hạn chia đoạn của MyMemory.');
  }
  return chunks;
}

function parseGoogleBatchResponse(data, expectedLen) {
  if (
    expectedLen === 1 &&
    Array.isArray(data) &&
    data.length === 2 &&
    typeof data[0] === 'string' &&
    typeof data[1] === 'string'
  ) {
    return [{ translated: data[0].trim(), srcLang: data[1].trim() }];
  }
  if (!Array.isArray(data) || data.length !== expectedLen) {
    throw new Error('Unexpected Google batch format');
  }
  return data.map((entry) => {
    if (Array.isArray(entry)) {
      return {
        translated: String(entry[0] || '').trim(),
        srcLang: String(entry[1] || '').trim(),
      };
    }
    return {
      translated: String(entry || '').trim(),
      srcLang: '',
    };
  });
}

const memCache = new Map();
const inFlight = new Map();
let sessionLoaded = false;
let persistTimer = null;
let rateLimitedUntil = 0;
let consecutive429 = 0;

function createHttpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function noteRateLimit() {
  consecutive429 = Math.min(4, consecutive429 + 1);
  const waitMs = Math.min(
    MAX_RATE_LIMIT_COOLDOWN_MS,
    BASE_RATE_LIMIT_COOLDOWN_MS * Math.pow(2, consecutive429 - 1)
  );
  rateLimitedUntil = Date.now() + waitMs;
  const secs = Math.ceil(waitMs / 1000);
  const err = createHttpError(
    `Máy chủ dịch đang giới hạn tốc độ (HTTP 429). Tạm nghỉ ${secs} giây.`,
    429
  );
  err.retryAfterMs = waitMs;
  return err;
}

function clearRateLimitStreak() {
  consecutive429 = 0;
}

function parseGoogleDetailedResponse(data) {
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Unexpected Google detailed format');
  }
  const translated = data[0]
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
  if (!translated) throw new Error('Empty Google detailed result');

  let phonetic = '';
  for (const seg of data[0]) {
    if (!Array.isArray(seg)) continue;
    if (typeof seg[3] === 'string' && seg[3].trim()) {
      phonetic = seg[3].trim().slice(0, 100);
      break;
    }
  }
  if (!phonetic) {
    for (const seg of data[0]) {
      if (!Array.isArray(seg)) continue;
      if (typeof seg[2] === 'string' && seg[2].trim() && seg[2].trim().toLowerCase() !== translated.toLowerCase()) {
        phonetic = seg[2].trim().slice(0, 100);
        break;
      }
    }
  }

  const dict = [];
  if (Array.isArray(data[1])) {
    for (const group of data[1]) {
      if (dict.length >= 3) break;
      if (!Array.isArray(group)) continue;
      const pos = String(group[0] || '').trim();
      const terms = Array.isArray(group[1])
        ? group[1].filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()).slice(0, 4)
        : [];
      if (terms.length > 0) {
        dict.push({ pos, terms });
      }
    }
  }

  const srcLang = typeof data[2] === 'string' ? data[2].trim() : '';
  return { translated, phonetic, dict, srcLang };
}

function cacheKey(text, targetLang, maskPii) {
  return `${targetLang}::${maskPii ? 1 : 0}::${text}`;
}

function detailCacheKey(text, sourceLang, targetLang, maskPii) {
  return `detail::${sourceLang}::${targetLang}::${maskPii ? 1 : 0}::${text}`;
}

async function ensureSessionCache() {
  if (sessionLoaded) return;
  sessionLoaded = true;
  if (typeof chrome === 'undefined' || !chrome.storage?.session) return;
  try {
    const res = await chrome.storage.session.get(SESSION_CACHE_KEY);
    const saved = res?.[SESSION_CACHE_KEY];
    if (Array.isArray(saved)) {
      for (const [k, v] of saved) {
        if (typeof k === 'string' && v && typeof v.translated === 'string') {
          memCache.set(k, v);
        }
      }
    }
  } catch {
    // Ignore session storage unavailability
  }
}

function scheduleSessionPersist() {
  if (typeof chrome === 'undefined' || !chrome.storage?.session || persistTimer) return;
  persistTimer = setTimeout(async () => {
    persistTimer = null;
    try {
      const entries = Array.from(memCache.entries()).slice(-MAX_SESSION_CACHE);
      await chrome.storage.session.set({ [SESSION_CACHE_KEY]: entries });
    } catch {
      // Ignore transient quota errors
    }
  }, 500);
}

function setCache(key, value) {
  if (memCache.has(key)) memCache.delete(key);
  if (memCache.size >= MAX_MEM_CACHE) {
    const oldest = memCache.keys().next().value;
    memCache.delete(oldest);
  }
  memCache.set(key, value);
  scheduleSessionPersist();
}

async function fetchWithTimeout(url, init = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function translateBatchGoogle(texts, targetLang, sourceLang = 'auto') {
  const params = new URLSearchParams();
  for (const t of texts) params.append('q', t);
  const url = `https://translate.googleapis.com/translate_a/t?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: params.toString(),
  });
  if (!res.ok) throw createHttpError(`Google batch HTTP ${res.status}`, res.status);
  const data = await res.json();
  clearRateLimitStreak();
  return parseGoogleBatchResponse(data, texts.length);
}

async function translateSingleGoogle(text, targetLang, sourceLang = 'auto', detailed = false) {
  const extra = detailed ? '&dt=bd&dt=rm' : '';
  const url =
    'https://translate.googleapis.com/translate_a/single' +
    `?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t${extra}&q=${encodeURIComponent(text)}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw createHttpError(`Google single HTTP ${res.status}`, res.status);
  const data = await res.json();
  if (detailed) {
    const parsed = parseGoogleDetailedResponse(data);
    clearRateLimitStreak();
    return { ...parsed, engine: 'google-detail' };
  }
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Unexpected Google single format');
  }
  const translated = data[0]
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
  if (!translated) throw new Error('Empty Google single result');
  clearRateLimitStreak();
  return {
    translated,
    srcLang: typeof data[2] === 'string' ? data[2] : '',
    engine: 'google-single',
  };
}

async function translateChunkMyMemory(chunk, targetLang) {
  const url =
    'https://api.mymemory.translated.net/get' +
    `?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(`autodetect|${targetLang}`)}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw createHttpError(`MyMemory HTTP ${res.status}`, res.status);
  const data = await res.json();
  if (Number(data?.responseStatus) !== 200 || data?.quotaFinished) {
    throw createHttpError(`MyMemory status ${data?.responseStatus}`, Number(data?.responseStatus) || 429);
  }
  const translated = data?.responseData?.translatedText?.trim();
  if (!translated || /MYMEMORY WARNING/i.test(translated)) {
    throw new Error('Invalid MyMemory result');
  }
  return translated;
}

async function translateMyMemory(text, targetLang) {
  if (text.length > MYMEMORY_MAX_TOTAL_CHARS) {
    throw new Error('Đoạn văn quá dài đối với dịch vụ dự phòng MyMemory (tối đa 1.350 ký tự).');
  }
  const chunks = splitForMyMemory(text, 450, 3);
  const parts = [];
  for (const chunk of chunks) {
    parts.push(await translateChunkMyMemory(chunk, targetLang));
  }
  return { translated: parts.join(' ').trim(), srcLang: '', engine: 'mymemory' };
}

async function translateSingleFallback(maskedText, targetLang, allowMyMemory) {
  try {
    return await translateSingleGoogle(maskedText, targetLang);
  } catch (err) {
    if (err?.status === 429) throw err;
    if (!allowMyMemory) throw err;
    return await translateMyMemory(maskedText, targetLang);
  }
}

async function translateDetailed(rawText, options = {}) {
  await ensureSessionCache();
  const text = String(rawText || '').trim().slice(0, MAX_INPUT_CHARS);
  if (!text) return { translated: '', phonetic: '', dict: [], srcLang: '', engine: 'none' };

  const rawSrc = typeof options.sourceLang === 'string' ? options.sourceLang.trim() : '';
  const sourceLang = SOURCE_LANG_RE.test(rawSrc) ? rawSrc : 'auto';
  const rawDst = typeof options.targetLang === 'string' ? options.targetLang.trim() : '';
  const targetLang = TARGET_LANG_RE.test(rawDst) ? rawDst : DEFAULT_TARGET_LANG;
  const maskPii = options.maskPii !== undefined ? Boolean(options.maskPii) : DEFAULT_MASK_PII;
  const allowMyMemory =
    options.allowMyMemory !== undefined ? Boolean(options.allowMyMemory) : DEFAULT_ALLOW_MYMEMORY;

  const maskedInfo = maskPii ? maskSensitive(text) : { masked: text, entries: [] };
  const key = detailCacheKey(maskedInfo.masked, sourceLang, targetLang, maskPii);

  const finalize = (base, engineOverride) => ({
    translated: maskPii ? restoreSensitive(base.translated, maskedInfo.entries) : base.translated,
    phonetic: maskedInfo.entries.length > 0 ? '' : (base.phonetic || ''),
    dict: maskedInfo.entries.length > 0 ? [] : (Array.isArray(base.dict) ? base.dict : []),
    srcLang: base.srcLang || '',
    engine: engineOverride || base.engine || 'google-detail',
  });

  if (memCache.has(key)) {
    return finalize(memCache.get(key), 'cache');
  }

  if (inFlight.has(key)) {
    const base = await inFlight.get(key);
    return finalize(base);
  }

  if (Date.now() < rateLimitedUntil) {
    const remSec = Math.max(1, Math.ceil((rateLimitedUntil - Date.now()) / 1000));
    const rlErr = createHttpError(
      `Máy chủ dịch đang tạm nghỉ giới hạn tốc độ (HTTP 429). Vui lòng chờ ${remSec} giây.`,
      429
    );
    rlErr.retryAfterMs = rateLimitedUntil - Date.now();
    throw rlErr;
  }

  let resolveFn;
  let rejectFn;
  const promise = new Promise((res, rej) => {
    resolveFn = res;
    rejectFn = rej;
  });
  promise.catch(() => {});
  inFlight.set(key, promise);

  try {
    let base;
    try {
      base = await translateSingleGoogle(maskedInfo.masked, targetLang, sourceLang, true);
    } catch (err) {
      if (err?.status === 429) throw noteRateLimit();
      if (!allowMyMemory) throw err;
      const mm = await translateMyMemory(maskedInfo.masked, targetLang);
      base = { ...mm, phonetic: '', dict: [] };
    }
    const stored = {
      translated: base.translated,
      phonetic: base.phonetic || '',
      dict: Array.isArray(base.dict) ? base.dict : [],
      srcLang: base.srcLang || '',
      engine: base.engine || 'google-detail',
    };
    setCache(key, stored);
    inFlight.delete(key);
    resolveFn(stored);
    return finalize(stored);
  } catch (err) {
    inFlight.delete(key);
    rejectFn(err);
    throw err;
  }
}

async function translateBatch(rawTexts, options = {}) {
  await ensureSessionCache();
  const list = Array.isArray(rawTexts)
    ? rawTexts.slice(0, MAX_BATCH_INPUT).map((t) => String(t || '').trim().slice(0, MAX_INPUT_CHARS))
    : [];
  if (list.length === 0) return [];

  const rawLang = typeof options.targetLang === 'string' ? options.targetLang.trim() : '';
  const targetLang = TARGET_LANG_RE.test(rawLang) ? rawLang : DEFAULT_TARGET_LANG;
  const maskPii = options.maskPii !== undefined ? Boolean(options.maskPii) : DEFAULT_MASK_PII;
  const allowMyMemory =
    options.allowMyMemory !== undefined ? Boolean(options.allowMyMemory) : DEFAULT_ALLOW_MYMEMORY;

  const out = new Array(list.length).fill(null);
  const missByKey = new Map();
  const waitPromises = [];

  for (let i = 0; i < list.length; i++) {
    const text = list[i];
    if (!text) {
      out[i] = { translated: '', srcLang: '', engine: 'none' };
      continue;
    }
    // Mask BEFORE computing cacheKey so original PII never enters memCache or storage.session.
    const maskedInfo = maskPii ? maskSensitive(text) : { masked: text, entries: [] };
    const key = cacheKey(maskedInfo.masked, targetLang, maskPii);
    if (memCache.has(key)) {
      const hit = memCache.get(key);
      const translated = maskPii ? restoreSensitive(hit.translated, maskedInfo.entries) : hit.translated;
      out[i] = { ...hit, translated, engine: 'cache' };
      continue;
    }
    if (inFlight.has(key)) {
      const p = inFlight.get(key);
      const entriesForCaller = maskedInfo.entries;
      waitPromises.push(
        (async () => {
          const base = await p;
          const translated = maskPii ? restoreSensitive(base.translated, entriesForCaller) : base.translated;
          out[i] = { ...base, translated };
        })()
      );
      continue;
    }

    if (Date.now() < rateLimitedUntil) {
      const remSec = Math.max(1, Math.ceil((rateLimitedUntil - Date.now()) / 1000));
      const rlErr = createHttpError(
        `Máy chủ dịch đang tạm nghỉ giới hạn tốc độ (HTTP 429). Vui lòng chờ ${remSec} giây.`,
        429
      );
      rlErr.retryAfterMs = rateLimitedUntil - Date.now();
      throw rlErr;
    }

    if (!missByKey.has(key)) {
      let resolveFn;
      let rejectFn;
      const promise = new Promise((res, rej) => {
        resolveFn = res;
        rejectFn = rej;
      });
      promise.catch(() => {});
      inFlight.set(key, promise);
      missByKey.set(key, {
        key,
        masked: maskedInfo.masked,
        callers: [{ idx: i, entries: maskedInfo.entries }],
        promise,
        resolveFn,
        rejectFn,
      });
    } else {
      missByKey.get(key).callers.push({ idx: i, entries: maskedInfo.entries });
    }
  }

  const misses = Array.from(missByKey.values());
  if (misses.length > 0) {
    try {
      const batchRes = await translateBatchGoogle(
        misses.map((m) => m.masked),
        targetLang
      );
      for (let k = 0; k < misses.length; k++) {
        const m = misses[k];
        const raw = batchRes[k];
        const cachedTranslated = String(raw?.translated || '').trim();
        if (!cachedTranslated) {
          throw new Error('Empty batch entry');
        }
        const value = { translated: cachedTranslated, srcLang: raw.srcLang, engine: 'google-batch' };
        setCache(m.key, value);
        inFlight.delete(m.key);
        m.resolveFn(value);
        for (const caller of m.callers) {
          const translated = maskPii
            ? restoreSensitive(cachedTranslated, caller.entries)
            : cachedTranslated;
          out[caller.idx] = { ...value, translated };
        }
      }
    } catch (batchErr) {
      // S1: Never fan out 12x single + 12x MyMemory requests when Google returns HTTP 429!
      if (batchErr?.status === 429 || batchErr?.status === 503) {
        const rlErr = batchErr.status === 429 ? noteRateLimit() : batchErr;
        for (const m of misses) {
          if (inFlight.has(m.key)) {
            inFlight.delete(m.key);
            m.rejectFn(rlErr);
          }
        }
        await Promise.allSettled(waitPromises);
        throw rlErr;
      }

      let lastErr = batchErr;
      for (const m of misses) {
        if (!inFlight.has(m.key)) continue;
        try {
          const fb = await translateSingleFallback(m.masked, targetLang, allowMyMemory);
          const value = { translated: fb.translated, srcLang: fb.srcLang, engine: fb.engine };
          setCache(m.key, value);
          inFlight.delete(m.key);
          m.resolveFn(value);
          for (const caller of m.callers) {
            const translated = maskPii
              ? restoreSensitive(fb.translated, caller.entries)
              : fb.translated;
            out[caller.idx] = { ...value, translated };
          }
        } catch (err) {
          const finalErr = err?.status === 429 ? noteRateLimit() : err;
          lastErr = finalErr;
          inFlight.delete(m.key);
          m.rejectFn(finalErr);
          // Stop hammering remaining items if single endpoint is also down or rate-limited
          if (err?.status === 429 || !allowMyMemory) {
            for (const rest of misses) {
              if (inFlight.has(rest.key)) {
                inFlight.delete(rest.key);
                rest.rejectFn(finalErr);
              }
            }
            break;
          }
        }
      }
      if (lastErr && out.some((item) => !item)) {
        await Promise.allSettled(waitPromises);
        throw lastErr;
      }
    }
  }

  if (waitPromises.length > 0) {
    await Promise.all(waitPromises);
  }
  return out;
}

async function setTabBadge(tabId, active) {
  if (!tabId || typeof chrome === 'undefined' || !chrome.action?.setBadgeText) return;
  try {
    await chrome.action.setBadgeText({ tabId, text: active ? 'ON' : '' });
    if (active) {
      await chrome.action.setBadgeBackgroundColor({ tabId, color: '#0f766e' });
    }
  } catch {
    // Ignore closed tabs
  }
}

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === 'TRANSLATE_BATCH') {
      (async () => {
        try {
          const results = await translateBatch(message.texts, {
            targetLang: message.targetLang,
            maskPii: message.maskPii,
            allowMyMemory: message.allowMyMemory,
          });
          sendResponse({ ok: true, results });
        } catch (err) {
          sendResponse({
            ok: false,
            error: err?.message || 'Không thể dịch lúc này.',
            status: err?.status || 0,
            retryAfterMs: err?.retryAfterMs || 0,
          });
        }
      })();
      return true;
    }

    if (message.type === 'TRANSLATE_TEXT') {
      (async () => {
        try {
          const opts = {
            sourceLang: message.sourceLang,
            targetLang: message.targetLang,
            maskPii: message.maskPii,
            allowMyMemory: message.allowMyMemory,
          };
          const res =
            message.detailed !== false
              ? await translateDetailed(message.text, opts)
              : (await translateBatch([message.text], opts))[0];
          sendResponse({ ok: true, ...res });
        } catch (err) {
          sendResponse({
            ok: false,
            error: err?.message || 'Không thể dịch lúc này.',
            status: err?.status || 0,
            retryAfterMs: err?.retryAfterMs || 0,
          });
        }
      })();
      return true;
    }

    if (message.type === 'SET_BADGE') {
      (async () => {
        await setTabBadge(sender?.tab?.id, Boolean(message.active));
        sendResponse({ ok: true });
      })();
      return true;
    }
  });

  if (chrome.commands?.onCommand) {
    chrome.commands.onCommand.addListener(async (command) => {
      if (command !== 'toggle-page-translate') return;
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) return;
        const res = await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_PAGE_TRANSLATE' });
        await setTabBadge(tab.id, Boolean(res?.active));
      } catch {
        // Ignore restricted pages (chrome://, Web Store)
      }
    });
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    isValidLuhn,
    maskSensitive,
    restoreSensitive,
    splitForMyMemory,
    parseGoogleBatchResponse,
    parseGoogleDetailedResponse,
    translateDetailed,
    translateBatch,
    memCache,
  };
}
