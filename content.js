(() => {
  'use strict';
  if (window.__BST_LOADED__) return;
  window.__BST_LOADED__ = true;

  const ui = window.__BST_UI__;
  const PAGE_STYLE_ID = 'bst-page-style';
  const SHADOW_HOST_ID = 'bst-shadow-host';
  const ATTR_STATE = 'data-bst';
  const ATTR_SRC = 'data-bst-src';
  const ATTR_SINGLE = 'data-bst-single';
  const BLOCK_CLS = 'bst-block';
  const HOST_CLS = 'bst-host';
  const FLEX_HOST_CLS = 'bst-flex-host';
  const KEEP_BI_CLS = 'bst-keep-bilingual';
  const HOVER_PREVIEW_CLS = 'bst-hover-preview';
  const REVEALED_CLS = 'bst-revealed';

  const TARGET_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, figcaption, td, th, div';
  const BLOCK_DESCENDANTS =
    'div, p, h1, h2, h3, h4, h5, h6, ul, ol, li, pre, table, thead, tbody, tr, td, th, section, article, aside, header, footer, nav, main, form, figure, figcaption, blockquote, details, dialog';
  const INTERACTIVE_FORM_DESCENDANTS =
    'input, textarea, select, button, form, option, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="searchbox"]';

  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'KBD', 'SAMP', 'VAR',
    'SVG', 'MATH', 'CANVAS', 'IFRAME', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION',
    'BUTTON', 'NAV', 'FOOTER', 'FORM',
  ]);
  const ALLOWED_INPUT_TYPES = new Set(['text', 'search']);
  const BLOCKED_AUTOCOMPLETE_RE = /\b(?:current-password|new-password|one-time-code|cc-|email|tel|username)\b/i;
  const BLOCKED_INPUTMODE_RE = /^(?:numeric|decimal|tel|email)$/i;
  const SENSITIVE_FIELD_RE = /(?:pass(?:word|wd)?|pwd|\botp\b|2fa|mfa|\bpin\b|cvv|cvc|csc|\bcard\b|cccd|cmnd|\bssn\b|token|secret|api[ _-]?key|private[ _-]?key|\bseed\b|mnemonic|recovery)/i;
  const SENSITIVE_HOST_RE = /(?:^|\.)(?:localhost|local)$|(?:^|[.-])(?:ibank|ebanking|internetbanking|onlinebanking|login|signin|auth|checkout|payment)(?:[.-]|$)/i;
  const PRIVATE_IPV4_RE = /^(?:127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;
  const MAX_BATCH_ITEMS = 12;
  const MAX_BATCH_CHARS = 3200;
  const BATCH_WAIT_MS = 75;
  const MAX_CONCURRENT_BATCHES = 2;
  const MAX_VOCAB_ITEMS = 300;
  const MAX_INPUT_TR_CHARS = 1500;

  // Zero DOM reparenting: original child nodes remain untouched in place.
  const PAGE_CSS = [
    `.${BLOCK_CLS}{display:block;margin-top:4px;margin-bottom:2px;padding:3px 8px;border-left:2.5px solid #14b8a6;background:color-mix(in srgb,#14b8a6 9%,transparent);border-radius:0 6px 6px 0;font-size:.94em;line-height:1.5;color:inherit;opacity:.92;box-sizing:border-box}`,
    `html.bst-style-soft .${BLOCK_CLS}{border-left:none;border-radius:8px;padding:4px 10px;background:color-mix(in srgb,#14b8a6 11%,transparent);opacity:.92}`,
    `html.bst-style-underline .${BLOCK_CLS}{border-left:none;background:transparent;border-radius:0;padding:2px 0;border-bottom:1.5px dashed color-mix(in srgb,#14b8a6 58%,transparent);opacity:.92}`,
    `html.bst-style-wavy .${BLOCK_CLS}{border-left:none;background:transparent;border-radius:0;padding:2px 0 5px;line-height:1.6;text-decoration:underline wavy #14b8a6;text-decoration-color:color-mix(in srgb,#14b8a6 72%,transparent);text-decoration-thickness:1.5px;text-underline-offset:4px;opacity:.94}`,
    `html.bst-style-blur .${BLOCK_CLS}{border-left-color:#38bdf8;filter:blur(4.2px);cursor:pointer;user-select:none;transition:filter 180ms ease,opacity 180ms ease}`,
    `html.bst-style-blur .${BLOCK_CLS}:hover,html.bst-style-blur .${BLOCK_CLS}:focus-within,html.bst-style-blur .${BLOCK_CLS}.${REVEALED_CLS}{filter:none;user-select:text;opacity:.96}`,
    `.bst-hover-preview{outline:1.5px dashed #14b8a6!important;outline-offset:2px!important;border-radius:4px!important}`,
    `.${BLOCK_CLS}.bst-loading{min-height:18px;width:72%;max-width:340px;padding:0;border-radius:6px;border-left-color:color-mix(in srgb,#14b8a6 45%,transparent);background:linear-gradient(90deg,color-mix(in srgb,#14b8a6 10%,transparent) 25%,color-mix(in srgb,#14b8a6 30%,transparent) 50%,color-mix(in srgb,#14b8a6 10%,transparent) 75%);background-size:220% 100%;animation:bst-block-shimmer 1.15s ease-in-out infinite;opacity:.9;filter:none!important}`,
    '@keyframes bst-block-shimmer{0%{background-position:200% 0}100%{background-position:-20% 0}}',
    '@media (prefers-reduced-motion: reduce){html.bst-style-blur .bst-block{transition:none!important}.bst-block.bst-loading{animation:none!important;background:color-mix(in srgb,#14b8a6 16%,transparent)!important}}',
    `.${FLEX_HOST_CLS}{flex-wrap:wrap!important}`,
    `.${FLEX_HOST_CLS}>.${BLOCK_CLS}{flex:0 0 100%!important;width:100%!important;max-width:100%!important}`,
    `html.bst-mode-only .${HOST_CLS}:not(.${KEEP_BI_CLS}){font-size:0!important;line-height:0!important;color:transparent!important}`,
    `html.bst-mode-only .${HOST_CLS}:not(.${KEEP_BI_CLS})>:not(.${BLOCK_CLS}){display:none!important}`,
    `html.bst-mode-only .${HOST_CLS}:not(.${KEEP_BI_CLS})>.${BLOCK_CLS}{margin-top:0;font-size:var(--bst-orig-fs,1rem)!important;line-height:var(--bst-orig-lh,1.5)!important;color:var(--bst-orig-color,CanvasText)!important;border-left-color:#38bdf8}`,
  ].join('');

  let settings = {
    targetLang: 'vi',
    displayMode: 'bilingual',
    blockStyle: 'border',
    selectionEnabled: true,
    hoverTranslateEnabled: true,
    inputTranslateEnabled: true,
    fabEnabled: true,
    fabTopPct: 62,
    maskPii: true,
    allowMyMemory: false,
    autoTranslateDomains: [],
  };

  let pageActive = false;
  let io = null;
  let mo = null;
  let moTimer = null;
  let batchTimer = null;
  let activeBatches = 0;
  let backoffUntil = 0;
  let lastErrorToastAt = 0;
  const pendingQueue = [];
  const activeInputTranslates = new WeakSet();

  let mouseupTimer = null;
  let altHeld = false;
  let hoverTargetEl = null;
  let hoverTimer = null;

  function normalizeHost(raw) {
    return String(raw || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '').trim();
  }

  const SPEECH_LANG_MAP = {
    en: 'en-US',
    ja: 'ja-JP',
    zh: 'zh-CN',
    'zh-cn': 'zh-CN',
    'zh-tw': 'zh-TW',
    ko: 'ko-KR',
    fr: 'fr-FR',
    de: 'de-DE',
    es: 'es-ES',
    vi: 'vi-VN',
  };

  function mapSpeechLang(rawLang) {
    const k = String(rawLang || '').trim().toLowerCase();
    return SPEECH_LANG_MAP[k] || SPEECH_LANG_MAP[k.split('-')[0]] || 'en-US';
  }

  function raf() {
    if (document.hidden) return new Promise((resolve) => setTimeout(resolve, 16));
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  function showStatusToast(message, tone = 'info', durationMs = 3800) {
    if (ui?.showToast) ui.showToast(message, tone, durationMs);
  }

  function syncFabUi() {
    if (!ui?.syncFab) return;
    ui.syncFab({
      enabled: settings.fabEnabled,
      topPct: settings.fabTopPct,
      pageActive,
      displayMode: settings.displayMode,
    });
  }

  function applyBlockTabIndices() {
    const isBlur = settings.blockStyle === 'blur';
    document.querySelectorAll(`.${BLOCK_CLS}`).forEach((el) => {
      if (isBlur && !el.classList.contains('bst-loading')) {
        el.setAttribute('tabindex', '0');
        el.setAttribute('title', 'Rê chuột hoặc bấm để hiện/ẩn bản dịch');
      } else {
        el.removeAttribute('tabindex');
        el.removeAttribute('title');
        el.classList.remove(REVEALED_CLS);
      }
    });
  }

  function applyModeClass() {
    const html = document.documentElement;
    if (!html) return;
    html.classList.toggle(
      'bst-mode-only',
      pageActive && settings.displayMode === 'translated-only'
    );
    const st = settings.blockStyle;
    html.classList.toggle('bst-style-soft', st === 'soft');
    html.classList.toggle('bst-style-underline', st === 'underline');
    html.classList.toggle('bst-style-wavy', st === 'wavy');
    html.classList.toggle('bst-style-blur', st === 'blur');
    applyBlockTabIndices();
  }

  function ensurePageStyle() {
    if (document.getElementById(PAGE_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = PAGE_STYLE_ID;
    style.textContent = PAGE_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function removePageStyle() {
    document.getElementById(PAGE_STYLE_ID)?.remove();
  }

  async function sendRuntimeMessage(payload) {
    const res = await chrome.runtime.sendMessage(payload);
    if (!res || !res.ok) {
      const err = new Error(res?.error || 'Không thể dịch lúc này.');
      err.status = res?.status || 0;
      err.retryAfterMs = res?.retryAfterMs || 0;
      throw err;
    }
    return res;
  }

  async function notifyBadge(active) {
    try {
      await chrome.runtime.sendMessage({ type: 'SET_BADGE', active });
    } catch {
      // Ignore if worker unavailable
    }
  }

  function isExplicitContentEditable(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    if (node.isContentEditable) return true;
    const attr = node.getAttribute?.('contenteditable');
    return attr === '' || attr === 'true' || attr === 'plaintext-only';
  }

  function isNoTranslateNode(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    const tr = node.getAttribute?.('translate');
    if (tr && tr.toLowerCase() === 'no') return true;
    if (node.translate === false) return true;
    return Boolean(
      node.classList?.contains('notranslate') ||
      node.classList?.contains('hljs') ||
      node.classList?.contains('prism-code')
    );
  }

  function isEditable(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    const tag = node.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (isExplicitContentEditable(node)) return true;
    return Boolean(
      node.closest?.(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]'
      )
    );
  }

  function isSensitiveHostForInput(rawHost) {
    const h = String(rawHost || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (!h) return false;
    if (h === '::1' || h === 'localhost' || h.endsWith('.local')) return true;
    if (PRIVATE_IPV4_RE.test(h)) return true;
    return SENSITIVE_HOST_RE.test(h);
  }

  function isSensitiveInputAttrs(el) {
    const ac = String(el.getAttribute?.('autocomplete') || '');
    if (ac && BLOCKED_AUTOCOMPLETE_RE.test(ac)) return true;
    const im = String(el.getAttribute?.('inputmode') || '').trim();
    if (im && BLOCKED_INPUTMODE_RE.test(im)) return true;
    const meta = [
      el.getAttribute?.('name'),
      el.getAttribute?.('id'),
      el.getAttribute?.('aria-label'),
      el.getAttribute?.('placeholder'),
      el.getAttribute?.('data-testid'),
    ]
      .filter(Boolean)
      .join(' ');
    if (meta && SENSITIVE_FIELD_RE.test(meta)) return true;
    const form = el.closest?.('form');
    if (form && form.querySelector?.('input[type="password"]')) return true;
    return false;
  }

  function getTranslatableInputTarget(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return null;
    if (node.tagName === 'INPUT') {
      const inputType = String(node.getAttribute('type') || node.type || 'text').toLowerCase();
      if (!ALLOWED_INPUT_TYPES.has(inputType)) return null;
      if (node.readOnly || node.disabled) return null;
      if (isSensitiveInputAttrs(node)) return { blocked: 'field' };
      if (isSensitiveHostForInput(location.hostname)) return { blocked: 'host' };
      return { el: node, kind: 'input' };
    }
    if (node.tagName === 'TEXTAREA') {
      if (node.readOnly || node.disabled) return null;
      if (isSensitiveInputAttrs(node)) return { blocked: 'field' };
      if (isSensitiveHostForInput(location.hostname)) return { blocked: 'host' };
      return { el: node, kind: 'textarea' };
    }
    const ceHost = isExplicitContentEditable(node)
      ? node
      : node.closest?.('[contenteditable]:not([contenteditable="false"])');
    if (ceHost && isExplicitContentEditable(ceHost)) {
      if (isSensitiveInputAttrs(ceHost)) return { blocked: 'field' };
      if (isSensitiveHostForInput(location.hostname)) return { blocked: 'host' };
      return { el: ceHost, kind: 'contenteditable' };
    }
    return null;
  }

  function setNativeControlValue(el, value, kind) {
    const proto = kind === 'textarea' ? window.HTMLTextAreaElement?.prototype : window.HTMLInputElement?.prototype;
    const setter = proto ? Object.getOwnPropertyDescriptor(proto, 'value')?.set : null;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  async function translateActiveInput(targetInfo) {
    const { el, kind } = targetInfo;
    if (!el || activeInputTranslates.has(el)) return;

    let rawText = '';
    let isPartialSelection = false;
    let selStart = 0;
    let selEnd = 0;
    let savedRange = null;

    if (kind === 'input' || kind === 'textarea') {
      const fullVal = String(el.value || '');
      const hasSel =
        typeof el.selectionStart === 'number' &&
        typeof el.selectionEnd === 'number' &&
        el.selectionEnd > el.selectionStart;
      if (hasSel) {
        isPartialSelection = true;
        selStart = el.selectionStart;
        selEnd = el.selectionEnd;
        rawText = fullVal.slice(selStart, selEnd);
      } else {
        rawText = fullVal;
      }
    } else {
      const sel = window.getSelection?.();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        if (el.contains(range.commonAncestorContainer)) {
          isPartialSelection = true;
          savedRange = range.cloneRange();
          rawText = sel.toString();
        }
      }
      if (!isPartialSelection) {
        rawText = el.innerText || el.textContent || '';
      }
    }

    const trimmed = String(rawText || '').trim();
    if (trimmed.length < 2) {
      showStatusToast('Nhập hoặc bôi đen ít nhất 2 ký tự trước khi bấm Alt+I.', 'warn', 2800);
      return;
    }
    if (trimmed.length > MAX_INPUT_TR_CHARS) {
      showStatusToast('Nội dung ô nhập quá dài (tối đa 1.500 ký tự).', 'warn', 3200);
      return;
    }

    if (Date.now() < backoffUntil) {
      const remSec = Math.max(1, Math.ceil((backoffUntil - Date.now()) / 1000));
      showStatusToast(`Máy chủ dịch đang tạm nghỉ (HTTP 429). Chờ ${remSec} giây.`, 'warn', 3600);
      return;
    }

    const effectiveTarget = looksVietnamese(trimmed) ? 'en' : settings.targetLang;
    const origSnapshot = kind === 'contenteditable' ? String(el.textContent || '') : String(el.value || '');
    activeInputTranslates.add(el);
    try {
      const res = await sendRuntimeMessage({
        type: 'TRANSLATE_TEXT',
        text: trimmed,
        sourceLang: 'auto',
        targetLang: effectiveTarget,
        detailed: false,
        maskPii: settings.maskPii,
        allowMyMemory: settings.allowMyMemory,
      });
      const translated = String(res.translated || '').trim();
      if (!translated) {
        showStatusToast('Không có bản dịch cho nội dung ô nhập.', 'warn', 3000);
        return;
      }
      const curSnapshot = kind === 'contenteditable' ? String(el.textContent || '') : String(el.value || '');
      if (!el.isConnected || curSnapshot !== origSnapshot) {
        showStatusToast('Nội dung ô nhập đã thay đổi trong lúc dịch — đã giữ nguyên bản mới.', 'warn', 3200);
        return;
      }

      if (kind === 'input' || kind === 'textarea') {
        const curVal = String(el.value || '');
        const nextVal = isPartialSelection
          ? curVal.slice(0, selStart) + translated + curVal.slice(selEnd)
          : translated;
        setNativeControlValue(el, nextVal, kind);
        try {
          const caret = isPartialSelection ? selStart + translated.length : translated.length;
          el.setSelectionRange?.(caret, caret);
        } catch {
          // Ignore range errors on special input states
        }
      } else {
        el.focus?.();
        const sel = window.getSelection?.();
        if (sel) {
          sel.removeAllRanges();
          if (savedRange) {
            sel.addRange(savedRange);
          } else {
            const fullRange = document.createRange();
            fullRange.selectNodeContents(el);
            sel.addRange(fullRange);
          }
        }
        const beforeText = (el.textContent || '').trim();
        let applied = false;
        try {
          applied = Boolean(document.execCommand?.('insertText', false, translated));
        } catch {
          applied = false;
        }
        const afterText = (el.textContent || '').trim();
        if (!applied || (translated && (!afterText || (afterText === beforeText && translated !== beforeText)))) {
          if (isPartialSelection && sel && sel.rangeCount > 0) {
            const r = sel.getRangeAt(0);
            r.deleteContents();
            r.insertNode(document.createTextNode(translated));
            r.collapse(false);
          } else {
            el.textContent = translated;
            try {
              const endRange = document.createRange();
              endRange.selectNodeContents(el);
              endRange.collapse(false);
              sel?.removeAllRanges();
              sel?.addRange(endRange);
            } catch {
              // Ignore selection restore errors
            }
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }

      const srcCode = String(res.srcLang || 'auto').toUpperCase();
      showStatusToast(`Đã dịch ô nhập (${srcCode} → ${effectiveTarget.toUpperCase()})`, 'info', 2600);
    } catch (err) {
      const is429 = err?.status === 429 || /429|giới hạn tốc độ/i.test(err?.message || '');
      if (is429) {
        const waitMs = Math.max(5000, Number(err?.retryAfterMs) || 15000);
        backoffUntil = Date.now() + waitMs;
      }
      showStatusToast(err?.message || 'Không dịch được ô nhập lúc này.', 'error', 3600);
    } finally {
      activeInputTranslates.delete(el);
    }
  }

  function hasDirectNonEmptyText(el) {
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE && child.nodeValue && child.nodeValue.trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  function isSkippable(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
    if (el.id === SHADOW_HOST_ID || el.classList.contains(BLOCK_CLS) || el.closest(`.${BLOCK_CLS}`)) {
      return true;
    }

    let cur = el;
    while (cur && cur.nodeType === Node.ELEMENT_NODE) {
      if (SKIP_TAGS.has(cur.tagName) || isExplicitContentEditable(cur) || isNoTranslateNode(cur)) {
        return true;
      }
      const role = cur.getAttribute?.('role');
      if (role === 'textbox' || role === 'combobox' || role === 'searchbox') {
        return true;
      }
      if (cur === document.body) break;
      cur = cur.parentElement;
    }

    if (el.querySelector(INTERACTIVE_FORM_DESCENDANTS)) {
      return true;
    }

    if (el.tagName === 'DIV') {
      if (el.querySelector(BLOCK_DESCENDANTS)) return true;
      if (!hasDirectNonEmptyText(el)) return true;
      return false;
    }

    return Boolean(el.querySelector('p, h1, h2, h3, h4, h5, h6, blockquote, ul, ol, pre, table'));
  }

  function looksVietnamese(text) {
    const matches = text.match(/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/gi);
    return Boolean(matches && matches.length >= Math.max(3, text.length * 0.08));
  }

  function extractWithCodeMask(el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(`.${BLOCK_CLS}, pre, script, style, svg, math, noscript`).forEach((n) => n.remove());
    const plain = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    const codeEntries = [];
    const nonce = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X') || 'CODE';
    let idx = 1;

    const protectedSelector = 'code, kbd, samp, var, [translate="no"], .notranslate';
    clone.querySelectorAll(protectedSelector).forEach((node) => {
      if (!node.isConnected && !clone.contains(node)) return;
      const value = node.textContent || '';
      if (value.includes('\n') || value.length > 80) {
        node.remove();
      } else if (value.trim()) {
        let token = `ZXQ${nonce}${idx}QZ`;
        while (plain.includes(token)) {
          idx += 1;
          token = `ZXQ${nonce}${idx}QZ`;
        }
        idx += 1;
        codeEntries.push({ token, value });
        node.replaceWith(document.createTextNode(token));
      }
    });

    const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    const tokenPattern = new RegExp(`ZXQ${nonce}\\d+QZ`, 'g');
    const nonTokenLetters = text
      .replace(tokenPattern, '')
      .replace(/[^A-Za-z\u00C0-\u024F\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]+/g, '');
    if (nonTokenLetters.length < 2) {
      return { text: '', plain: '', codeEntries: [] };
    }
    return { text, plain, codeEntries };
  }

  function restoreCodeMask(text, codeEntries) {
    if (!text || !codeEntries || codeEntries.length === 0) return text || '';
    let out = text;
    for (const { token, value } of codeEntries) {
      const flexible = new RegExp(token.split('').join('\\s*'), 'gi');
      out = out.replace(flexible, () => value);
    }
    return out;
  }

  function clearHostDecoration(el) {
    el.querySelectorAll(`:scope > .${BLOCK_CLS}`).forEach((b) => b.remove());
    el.removeAttribute(ATTR_STATE);
    el.removeAttribute(ATTR_SRC);
    el.removeAttribute(ATTR_SINGLE);
    el.classList.remove(HOST_CLS, FLEX_HOST_CLS, KEEP_BI_CLS, HOVER_PREVIEW_CLS);
    el.style.removeProperty('--bst-orig-fs');
    el.style.removeProperty('--bst-orig-lh');
    el.style.removeProperty('--bst-orig-color');
  }

  function prepareHostTypography(el) {
    if (typeof window.getComputedStyle !== 'function') return;
    const cs = window.getComputedStyle(el);
    if (!el.classList.contains(HOST_CLS)) {
      if (cs.fontSize && cs.fontSize !== '0px') el.style.setProperty('--bst-orig-fs', cs.fontSize);
      if (cs.lineHeight && cs.lineHeight !== '0px') el.style.setProperty('--bst-orig-lh', cs.lineHeight);
      if (cs.color) el.style.setProperty('--bst-orig-color', cs.color);
    }
    if (cs.display === 'flex' || cs.display === 'inline-flex') {
      el.classList.add(FLEX_HOST_CLS);
    }
    if (el.querySelector('a')) {
      el.classList.add(KEEP_BI_CLS);
    }
  }

  function makeLoadingBlock() {
    const block = document.createElement('span');
    block.className = `${BLOCK_CLS} bst-loading`;
    block.setAttribute('translate', 'no');
    block.setAttribute('aria-label', 'Đang dịch');
    block.setAttribute('aria-busy', 'true');
    return block;
  }

  function finalizeBlock(el, block, restored, plain, isSingle = false) {
    block.classList.remove('bst-loading');
    block.removeAttribute('aria-busy');
    block.removeAttribute('aria-label');
    block.textContent = restored;
    if (settings.blockStyle === 'blur') {
      block.setAttribute('tabindex', '0');
      block.setAttribute('title', 'Rê chuột hoặc bấm để hiện/ẩn bản dịch');
    }
    el.setAttribute(ATTR_STATE, 'done');
    el.setAttribute(ATTR_SRC, plain);
    if (isSingle) el.setAttribute(ATTR_SINGLE, '1');
    el.classList.add(HOST_CLS);
  }

  function scheduleFlush(delayMs = BATCH_WAIT_MS) {
    if (!pageActive || batchTimer || activeBatches >= MAX_CONCURRENT_BATCHES || pendingQueue.length === 0) {
      return;
    }
    const now = Date.now();
    const waitMs = Math.max(delayMs, backoffUntil > now ? backoffUntil - now : 0);
    batchTimer = setTimeout(() => {
      batchTimer = null;
      flushBatch();
    }, waitMs);
  }

  async function flushBatch() {
    if (!pageActive || activeBatches >= MAX_CONCURRENT_BATCHES || pendingQueue.length === 0) return;
    if (Date.now() < backoffUntil) {
      scheduleFlush(backoffUntil - Date.now());
      return;
    }

    const batch = [];
    let totalChars = 0;
    while (pendingQueue.length > 0 && batch.length < MAX_BATCH_ITEMS) {
      const item = pendingQueue[0];
      if (!item.el.isConnected || item.el.getAttribute(ATTR_STATE) || isSkippable(item.el)) {
        pendingQueue.shift();
        continue;
      }
      if (batch.length > 0 && totalChars + item.text.length > MAX_BATCH_CHARS) break;
      pendingQueue.shift();
      batch.push(item);
      totalChars += item.text.length;
    }
    if (batch.length === 0) return;

    activeBatches += 1;
    if (pendingQueue.length >= MAX_BATCH_ITEMS && Date.now() >= backoffUntil) {
      scheduleFlush(0);
    }

    await raf();
    if (!pageActive) {
      activeBatches -= 1;
      return;
    }
    for (const item of batch) {
      if (!item.el.isConnected || isSkippable(item.el)) continue;
      prepareHostTypography(item.el);
      item.el.setAttribute(ATTR_STATE, 'loading');
      const block = makeLoadingBlock();
      item.el.appendChild(block);
      item.block = block;
    }

    try {
      const res = await sendRuntimeMessage({
        type: 'TRANSLATE_BATCH',
        texts: batch.map((i) => i.text),
        targetLang: settings.targetLang,
        maskPii: settings.maskPii,
        allowMyMemory: settings.allowMyMemory,
      });

      await raf();
      for (let i = 0; i < batch.length; i++) {
        const item = batch[i];
        const block = item.block;
        if (!block) continue;
        if (!pageActive || !block.isConnected || isSkippable(item.el)) {
          clearHostDecoration(item.el);
          continue;
        }
        const entry = res.results?.[i];
        const restored = restoreCodeMask(entry?.translated || '', item.codeEntries).trim();
        const sameLang = entry?.srcLang && entry.srcLang.toLowerCase() === settings.targetLang.toLowerCase();
        if (restored && !sameLang && restored.toLowerCase() !== item.plain.toLowerCase()) {
          finalizeBlock(item.el, block, restored, item.plain, false);
        } else {
          clearHostDecoration(item.el);
        }
      }
    } catch (err) {
      await raf();
      const is429 = err?.status === 429 || /429|giới hạn tốc độ/i.test(err?.message || '');
      if (is429) {
        const waitMs = Math.max(5000, Number(err?.retryAfterMs) || 15000);
        backoffUntil = Date.now() + waitMs;
        for (let i = batch.length - 1; i >= 0; i--) {
          const item = batch[i];
          clearHostDecoration(item.el);
          if (pageActive && item.el.isConnected && !isSkippable(item.el)) {
            pendingQueue.unshift({ ...item, block: null });
          }
        }
        showStatusToast(err.message || 'Máy chủ giới hạn tốc độ (429), tạm nghỉ 15 giây.', 'warn', 4200);
      } else {
        for (const item of batch) {
          clearHostDecoration(item.el);
        }
        if (Date.now() - lastErrorToastAt > 10000) {
          lastErrorToastAt = Date.now();
          showStatusToast(err?.message || 'Không dịch được đoạn văn lúc này.', 'error', 4000);
        }
      }
    } finally {
      activeBatches -= 1;
      scheduleFlush(BATCH_WAIT_MS);
    }
  }

  function enqueueElementIfEligible(el) {
    if (!pageActive || !el || el.getAttribute(ATTR_STATE) || isSkippable(el)) return;
    const { text, plain, codeEntries } = extractWithCodeMask(el);
    if (text.length < 4 || text.length > 2500) return;
    if (settings.targetLang === 'vi' && looksVietnamese(plain)) return;
    pendingQueue.push({ el, text, codeEntries, plain, block: null });
  }

  function observeCandidates(root) {
    if (!pageActive || !io || !root || root.nodeType !== Node.ELEMENT_NODE) return;
    if (root.matches?.(TARGET_SELECTOR) && !isSkippable(root) && !root.getAttribute(ATTR_STATE)) {
      io.observe(root);
    }
    const items = root.querySelectorAll?.(TARGET_SELECTOR) || [];
    for (const el of items) {
      if (!isSkippable(el) && !el.getAttribute(ATTR_STATE)) {
        io.observe(el);
      }
    }
  }

  function isOurInternalNode(node) {
    if (!node) return false;
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!el) return false;
    return Boolean(
      el.id === SHADOW_HOST_ID ||
      el.classList?.contains(BLOCK_CLS) ||
      el.closest?.(`.${BLOCK_CLS}`) ||
      el.closest?.(`#${SHADOW_HOST_ID}`)
    );
  }

  function startPageTranslation() {
    if (pageActive) return;
    pageActive = true;
    backoffUntil = 0;
    ensurePageStyle();
    applyModeClass();
    notifyBadge(true);
    syncFabUi();

    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          io.unobserve(el);
          enqueueElementIfEligible(el);
        }
        scheduleFlush(BATCH_WAIT_MS);
      },
      { rootMargin: '280px 0px' }
    );

    observeCandidates(document.body);

    if (document.body && typeof MutationObserver === 'function') {
      const addedRoots = new Set();
      const mutatedHosts = new Set();

      mo = new MutationObserver((mutations) => {
        if (!pageActive) return;
        for (const m of mutations) {
          if (isOurInternalNode(m.target)) continue;

          if (m.type === 'characterData') {
            const hostEl = m.target.parentElement?.closest?.(`[${ATTR_STATE}="done"]`);
            if (hostEl) mutatedHosts.add(hostEl);
            continue;
          }

          if (m.type === 'childList') {
            let touchedExternal = false;
            for (const node of m.addedNodes) {
              if (isOurInternalNode(node)) continue;
              touchedExternal = true;
              if (node.nodeType === Node.ELEMENT_NODE) {
                addedRoots.add(node);
              }
            }
            for (const node of m.removedNodes) {
              if (!isOurInternalNode(node)) touchedExternal = true;
            }
            if (touchedExternal && m.target.nodeType === Node.ELEMENT_NODE) {
              const hostEl = m.target.closest?.(`[${ATTR_STATE}="done"]`);
              if (hostEl) mutatedHosts.add(hostEl);
            }
          }
        }

        if ((addedRoots.size === 0 && mutatedHosts.size === 0) || moTimer) return;
        moTimer = setTimeout(() => {
          moTimer = null;
          if (!pageActive) return;

          let queuedImmediate = false;
          for (const hostEl of mutatedHosts) {
            if (!hostEl.isConnected) continue;
            if (isSkippable(hostEl)) {
              clearHostDecoration(hostEl);
              continue;
            }
            const { plain } = extractWithCodeMask(hostEl);
            const prevSrc = hostEl.getAttribute(ATTR_SRC) || '';
            if (plain !== prevSrc) {
              clearHostDecoration(hostEl);
              const rect = typeof hostEl.getBoundingClientRect === 'function' ? hostEl.getBoundingClientRect() : null;
              const inView =
                !rect ||
                (rect.bottom >= -280 && rect.top <= (window.innerHeight || 900) + 280);
              if (inView) {
                enqueueElementIfEligible(hostEl);
                queuedImmediate = true;
              } else if (io) {
                io.observe(hostEl);
              }
            }
          }
          mutatedHosts.clear();
          if (queuedImmediate) {
            scheduleFlush(BATCH_WAIT_MS);
          }

          for (const root of addedRoots) {
            if (root.isConnected) observeCandidates(root);
          }
          addedRoots.clear();
        }, 160);
      });
      mo.observe(document.body, { childList: true, characterData: true, subtree: true });
    }
  }

  function clearHoverPreview() {
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    if (hoverTargetEl) {
      hoverTargetEl.classList.remove(HOVER_PREVIEW_CLS);
      hoverTargetEl = null;
    }
  }

  function findHoverCandidate(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return null;
    if (node.id === SHADOW_HOST_ID || node.closest?.(`#${SHADOW_HOST_ID}`)) return null;
    const candidate = node.closest?.(TARGET_SELECTOR);
    if (!candidate || candidate === document.body || candidate === document.documentElement) return null;
    if (isSkippable(candidate) || isEditable(candidate)) return null;
    return candidate;
  }

  async function translateSingleBlock(el) {
    if (!el || !el.isConnected || isSkippable(el)) return;
    if (el.getAttribute(ATTR_STATE) === 'loading') return;
    if (el.getAttribute(ATTR_STATE) === 'done') return;

    const { text, plain, codeEntries } = extractWithCodeMask(el);
    if (!text || text.length < 2 || text.length > 2500) return;

    if (Date.now() < backoffUntil) {
      const remSec = Math.max(1, Math.ceil((backoffUntil - Date.now()) / 1000));
      showStatusToast(`Máy chủ dịch đang tạm nghỉ (HTTP 429). Vui lòng chờ ${remSec} giây.`, 'warn', 3800);
      return;
    }

    ensurePageStyle();
    applyModeClass();
    prepareHostTypography(el);
    el.setAttribute(ATTR_STATE, 'loading');
    el.setAttribute(ATTR_SINGLE, '1');

    const block = makeLoadingBlock();
    el.appendChild(block);

    const effectiveTarget =
      settings.targetLang === 'vi' && looksVietnamese(plain) ? 'en' : settings.targetLang;

    try {
      const res = await sendRuntimeMessage({
        type: 'TRANSLATE_BATCH',
        texts: [text],
        targetLang: effectiveTarget,
        maskPii: settings.maskPii,
        allowMyMemory: settings.allowMyMemory,
      });
      if (!block.isConnected || !el.isConnected || isSkippable(el)) {
        clearHostDecoration(el);
        return;
      }
      const entry = res.results?.[0];
      const restored = restoreCodeMask(entry?.translated || '', codeEntries).trim();
      const sameLang = entry?.srcLang && entry.srcLang.toLowerCase() === effectiveTarget.toLowerCase();
      if (restored && !sameLang && restored.toLowerCase() !== plain.toLowerCase()) {
        finalizeBlock(el, block, restored, plain, true);
      } else {
        clearHostDecoration(el);
      }
    } catch (err) {
      clearHostDecoration(el);
      const is429 = err?.status === 429 || /429|giới hạn tốc độ/i.test(err?.message || '');
      if (is429) {
        const waitMs = Math.max(5000, Number(err?.retryAfterMs) || 15000);
        backoffUntil = Date.now() + waitMs;
      }
      showStatusToast(err?.message || 'Không dịch được đoạn văn lúc này.', 'error', 3800);
    }
  }

  function stopPageTranslation() {
    pageActive = false;
    pendingQueue.length = 0;
    backoffUntil = 0;
    clearHoverPreview();
    if (batchTimer) {
      clearTimeout(batchTimer);
      batchTimer = null;
    }
    if (moTimer) {
      clearTimeout(moTimer);
      moTimer = null;
    }
    if (mo) {
      mo.disconnect();
      mo = null;
    }
    if (io) {
      io.disconnect();
      io = null;
    }
    document.querySelectorAll(`.${BLOCK_CLS}`).forEach((el) => el.remove());
    document.querySelectorAll(`[${ATTR_STATE}]`).forEach((el) => {
      clearHostDecoration(el);
    });
    removePageStyle();
    applyModeClass();
    notifyBadge(false);
    syncFabUi();
  }

  function togglePageTranslation() {
    if (pageActive) stopPageTranslation();
    else startPageTranslation();
    return pageActive;
  }

  function speakText(text, lang = 'en-US', rate = 0.95) {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang || 'en-US';
    u.rate = rate;
    window.speechSynthesis.speak(u);
  }

  async function saveWord(word, meaning, btn, lang = 'en-US', phonetic = '') {
    try {
      const res = await chrome.storage.local.get({ vocabList: [] });
      const list = Array.isArray(res.vocabList) ? res.vocabList : [];
      const exists = list.some((i) => String(i.word || '').toLowerCase() === word.toLowerCase());
      if (exists) {
        btn.textContent = 'Đã có';
        btn.disabled = true;
        return;
      }
      if (list.length >= MAX_VOCAB_ITEMS) {
        btn.textContent = 'Đầy 300 từ';
        showStatusToast('Sổ từ đã đạt tối đa 300 từ. Hãy Xuất CSV hoặc xóa bớt trong tiện ích.', 'warn', 4200);
        return;
      }
      const nowDate = new Date();
      const localSavedAt = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
      list.unshift({
        word: word.slice(0, 120),
        meaning: meaning.slice(0, 240),
        phonetic: String(phonetic || '').slice(0, 100),
        lang,
        savedAt: localSavedAt,
        box: 0,
      });
      await chrome.storage.local.set({ vocabList: list });
      btn.textContent = 'Đã lưu ✓';
      btn.disabled = true;
    } catch {
      btn.textContent = 'Lỗi lưu';
    }
  }

  async function openTranslationCard(text, rect, targetLangOverride = '') {
    if (!ui?.openSelectionCard) return;
    const effectiveTarget =
      targetLangOverride ||
      (settings.targetLang === 'vi' && looksVietnamese(text) ? 'en' : settings.targetLang);

    const cardCtrl = ui.openSelectionCard({ text, rect, effectiveTarget });
    try {
      const res = await sendRuntimeMessage({
        type: 'TRANSLATE_TEXT',
        text,
        sourceLang: 'auto',
        targetLang: effectiveTarget,
        detailed: true,
        maskPii: settings.maskPii,
        allowMyMemory: settings.allowMyMemory,
      });
      if (!cardCtrl.isCurrent()) return;
      const srcCode = (res.srcLang || (effectiveTarget === 'en' ? 'vi' : 'auto')).toUpperCase();
      cardCtrl.setResult({
        srcCode,
        dstCode: effectiveTarget.toUpperCase(),
        detectedLang: mapSpeechLang(res.srcLang || (effectiveTarget === 'en' ? 'vi' : 'en')),
        translated: res.translated || '',
        phonetic: String(res.phonetic || '').trim(),
        dict: Array.isArray(res.dict) ? res.dict : [],
      });
    } catch (err) {
      if (!cardCtrl.isCurrent()) return;
      cardCtrl.setError(err?.message || 'Không dịch được lúc này, thử lại sau.');
    }
  }

  if (ui?.init) {
    ui.init({
      onTogglePage: () => togglePageTranslation(),
      onToggleDisplayMode: async () => {
        const next = settings.displayMode === 'translated-only' ? 'bilingual' : 'translated-only';
        settings.displayMode = next;
        applyModeClass();
        syncFabUi();
        try {
          await chrome.storage.local.set({ displayMode: next });
        } catch {
          // Ignore write errors
        }
        showStatusToast(
          next === 'translated-only' ? 'Đã chuyển sang: Chỉ bản dịch' : 'Đã chuyển sang: Song ngữ',
          'info',
          2200
        );
      },
      onFabTopChange: async (pct) => {
        const clamped = Math.min(88, Math.max(12, Number(pct) || 62));
        settings.fabTopPct = clamped;
        try {
          await chrome.storage.local.set({ fabTopPct: clamped });
        } catch {
          // Ignore write errors
        }
      },
      onSpeak: (text, lang, rate) => speakText(text, lang, rate),
      onSaveWord: (word, meaning, btn, lang, phonetic) => saveWord(word, meaning, btn, lang, phonetic),
    });
  }

  document.addEventListener('mouseup', (e) => {
    if (!settings.selectionEnabled) return;
    if (ui?.isEventInside?.(e)) return;
    if (isEditable(e.target) || isEditable(document.activeElement)) return;
    const instant = Boolean(e.altKey);

    if (mouseupTimer) clearTimeout(mouseupTimer);
    mouseupTimer = setTimeout(() => {
      mouseupTimer = null;
      if (!settings.selectionEnabled) return;
      const sel = window.getSelection();
      const text = (sel ? sel.toString() : '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 2 || text.length > 1200) return;
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      const commonEl =
        range.commonAncestorContainer?.nodeType === Node.ELEMENT_NODE
          ? range.commonAncestorContainer
          : range.commonAncestorContainer?.parentElement;
      if (isEditable(commonEl)) return;
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      const targetOverride =
        settings.targetLang === 'vi' && looksVietnamese(text) ? 'en' : '';
      if (instant) openTranslationCard(text, rect, targetOverride);
      else ui?.showSelectionPill?.(text, rect, {
        targetLangOverride: targetOverride,
        onOpen: openTranslationCard,
      });
    }, 20);
  });

  document.addEventListener('mousemove', (e) => {
    if (!settings.hoverTranslateEnabled || !altHeld || e.ctrlKey || e.metaKey || e.shiftKey) {
      if (hoverTargetEl) clearHoverPreview();
      return;
    }
    const selText = (window.getSelection?.()?.toString() || '').trim();
    if (selText.length > 0) {
      clearHoverPreview();
      return;
    }
    const cand = findHoverCandidate(e.target);
    if (cand === hoverTargetEl) return;
    clearHoverPreview();
    if (!cand) return;
    hoverTargetEl = cand;
    cand.classList.add(HOVER_PREVIEW_CLS);
    if (cand.getAttribute(ATTR_STATE) === 'done') return;
    hoverTimer = setTimeout(() => {
      hoverTimer = null;
      if (!altHeld || !settings.hoverTranslateEnabled || hoverTargetEl !== cand) return;
      const curSel = (window.getSelection?.()?.toString() || '').trim();
      if (curSel.length > 0) return;
      translateSingleBlock(cand);
    }, 260);
  });

  document.addEventListener('click', (e) => {
    // Blur study mode click toggle to reveal/hide translation
    if (settings.blockStyle === 'blur' && !e.altKey) {
      const blk = e.target?.closest?.(`.${BLOCK_CLS}`);
      if (blk && !blk.classList.contains('bst-loading')) {
        blk.classList.toggle(REVEALED_CLS);
        e.stopPropagation();
        return;
      }
    }

    if (!settings.hoverTranslateEnabled || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const selText = (window.getSelection?.()?.toString() || '').trim();
    if (selText.length > 0) return;
    const cand = findHoverCandidate(e.target);
    if (!cand) return;
    e.preventDefault();
    e.stopPropagation();
    clearHoverPreview();
    if (cand.getAttribute(ATTR_SINGLE) === '1' && cand.getAttribute(ATTR_STATE) === 'done') {
      clearHostDecoration(cand);
    } else {
      translateSingleBlock(cand);
    }
  }, true);

  document.addEventListener('mousedown', (e) => {
    if (!ui?.hasActiveSelectionUi?.()) return;
    if (!ui.isEventInside?.(e)) {
      ui.dismissSelection?.(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Alt') altHeld = true;

    // Alt + I In-Input Translation
    if (
      settings.inputTranslateEnabled &&
      e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.shiftKey &&
      (e.code === 'KeyI' || String(e.key || '').toLowerCase() === 'i')
    ) {
      const targetInfo = getTranslatableInputTarget(document.activeElement || e.target);
      if (targetInfo?.blocked) {
        e.preventDefault();
        e.stopPropagation();
        showStatusToast(
          targetInfo.blocked === 'host'
            ? 'Đã chặn Alt+I trên trang nhạy cảm hoặc máy cục bộ để bảo vệ dữ liệu.'
            : 'Đã chặn Alt+I trên ô nhập nhạy cảm (mật khẩu/OTP/thẻ/CCCD/token).',
          'warn',
          3200
        );
      } else if (targetInfo) {
        e.preventDefault();
        e.stopPropagation();
        translateActiveInput(targetInfo);
      }
      return;
    }

    // Enter / Space toggles reveal on focused blurred block
    if (settings.blockStyle === 'blur' && (e.key === 'Enter' || e.key === ' ')) {
      const blk = e.target?.closest?.(`.${BLOCK_CLS}`);
      if (blk && !blk.classList.contains('bst-loading')) {
        e.preventDefault();
        blk.classList.toggle(REVEALED_CLS);
        return;
      }
    }

    if (e.key === 'Escape') {
      clearHoverPreview();
      if (ui?.hasActiveSelectionUi?.()) ui.dismissSelection?.(true);
    }
  }, true);

  document.addEventListener('keyup', (e) => {
    if (e.key === 'Alt') {
      altHeld = false;
      clearHoverPreview();
    }
  });

  window.addEventListener('blur', () => {
    altHeld = false;
    clearHoverPreview();
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return;
    if (message.type === 'TOGGLE_PAGE_TRANSLATE') {
      sendResponse({ active: togglePageTranslation() });
    } else if (message.type === 'GET_PAGE_STATUS') {
      sendResponse({ active: pageActive });
    }
  });

  const DEFAULT_SETTINGS = {
    targetLang: 'vi',
    displayMode: 'bilingual',
    blockStyle: 'border',
    selectionEnabled: true,
    hoverTranslateEnabled: true,
    inputTranslateEnabled: true,
    fabEnabled: true,
    fabTopPct: 62,
    maskPii: true,
    allowMyMemory: false,
    autoTranslateDomains: [],
  };

  chrome.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const prevTargetLang = settings.targetLang;
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (changes[key]) {
        const nextVal = changes[key].newValue;
        settings[key] = nextVal === undefined ? DEFAULT_SETTINGS[key] : nextVal;
      }
    }
    if (typeof settings.targetLang !== 'string' || !settings.targetLang) settings.targetLang = 'vi';
    applyModeClass();
    syncFabUi();
    if (!settings.selectionEnabled) ui?.dismissSelection?.(true);
    if (!settings.hoverTranslateEnabled) clearHoverPreview();
    if (changes.targetLang && pageActive && settings.targetLang !== prevTargetLang) {
      stopPageTranslation();
      startPageTranslation();
    }
  });

  (async () => {
    try {
      const saved = await chrome.storage.local.get(settings);
      settings = { ...settings, ...saved };
      applyModeClass();
      syncFabUi();
      const host = normalizeHost(location.hostname);
      const autoList = Array.isArray(settings.autoTranslateDomains)
        ? settings.autoTranslateDomains.map(normalizeHost).filter(Boolean)
        : [];
      if (host && autoList.includes(host) && !pageActive) {
        startPageTranslation();
      }
    } catch {
      syncFabUi();
    }
  })();
})();
