(() => {
  'use strict';
  if (window.__BST_LOADED__) return;
  window.__BST_LOADED__ = true;

  const PAGE_STYLE_ID = 'bst-page-style';
  const SHADOW_HOST_ID = 'bst-shadow-host';
  const ATTR_STATE = 'data-bst';
  const ATTR_SRC = 'data-bst-src';
  const BLOCK_CLS = 'bst-block';
  const HOST_CLS = 'bst-host';
  const FLEX_HOST_CLS = 'bst-flex-host';
  const KEEP_BI_CLS = 'bst-keep-bilingual';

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
  const MAX_BATCH_ITEMS = 12;
  const MAX_BATCH_CHARS = 3200;
  const BATCH_WAIT_MS = 75;
  const MAX_CONCURRENT_BATCHES = 2;
  const MAX_VOCAB_ITEMS = 300;

  // N1 & N2: Zero DOM reparenting! Original child nodes stay untouched in place.
  // In translated-only mode, non-link hosts hide original inline text via CSS only.
  const PAGE_CSS = [
    `.${BLOCK_CLS}{display:block;margin-top:4px;margin-bottom:2px;padding:3px 8px;border-left:2.5px solid #14b8a6;background:color-mix(in srgb,#14b8a6 9%,transparent);border-radius:0 6px 6px 0;font-size:.94em;line-height:1.5;color:inherit;opacity:.92;box-sizing:border-box}`,
    `.${BLOCK_CLS}.bst-loading{opacity:.52;font-style:italic}`,
    `.${FLEX_HOST_CLS}{flex-wrap:wrap!important}`,
    `.${FLEX_HOST_CLS}>.${BLOCK_CLS}{flex:0 0 100%!important;width:100%!important;max-width:100%!important}`,
    `html.bst-mode-only .${HOST_CLS}:not(.${KEEP_BI_CLS}){font-size:0!important;line-height:0!important;color:transparent!important}`,
    `html.bst-mode-only .${HOST_CLS}:not(.${KEEP_BI_CLS})>:not(.${BLOCK_CLS}){display:none!important}`,
    `html.bst-mode-only .${HOST_CLS}:not(.${KEEP_BI_CLS})>.${BLOCK_CLS}{margin-top:0;font-size:var(--bst-orig-fs,1rem)!important;line-height:var(--bst-orig-lh,1.5)!important;color:var(--bst-orig-color,CanvasText)!important;border-left-color:#38bdf8}`,
  ].join('');

  // S5: !important isolation against hostile author CSS like div:empty{display:none}
  const SHADOW_CSS = [
    ':host{all:initial !important;display:block !important;position:fixed !important;top:0 !important;left:0 !important;width:0 !important;height:0 !important;overflow:visible !important;pointer-events:none !important;z-index:2147483647 !important;visibility:visible !important;opacity:1 !important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif !important}',
    '.pill{position:fixed;padding:4px 10px;border:1px solid #2dd4bf;border-radius:999px;background:#0f172a;color:#f0fdfa;font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.38);line-height:1.2;pointer-events:auto}',
    '.pill:hover{background:#0f766e}',
    '.card{position:fixed;width:304px;max-width:calc(100vw - 24px);background:#111827;color:#f3f4f6;border:1px solid #334155;border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.46);font-size:13px;overflow:hidden;pointer-events:auto}',
    '.head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;background:#1e293b;border-bottom:1px solid #334155}',
    '.src{font-size:11.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.acts{display:flex;align-items:center;gap:4px;flex-shrink:0}',
    '.btn{background:#0f766e;color:#fff;border:none;border-radius:6px;padding:3px 7px;font-size:11px;cursor:pointer}',
    '.btn:hover:not(:disabled){background:#14b8a6}',
    '.btn:disabled{opacity:.5;cursor:default}',
    '.close{background:transparent;color:#94a3b8;border:none;font-size:16px;line-height:1;padding:0 3px;cursor:pointer}',
    '.close:hover{color:#fff}',
    '.body{padding:10px 12px;font-size:13.5px;line-height:1.5;color:#f8fafc;word-break:break-word}',
    '.toast{position:fixed;right:16px;bottom:16px;max-width:320px;padding:8px 12px;border-radius:10px;background:#1e293b;color:#fde68a;border:1px solid rgba(251,191,36,.45);box-shadow:0 10px 26px rgba(0,0,0,.45);font-size:12px;line-height:1.4;pointer-events:auto}',
  ].join('');

  let settings = {
    targetLang: 'vi',
    displayMode: 'bilingual',
    selectionEnabled: true,
    maskPii: true,
    allowMyMemory: false,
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

  let shadowHost = null;
  let shadowRoot = null;
  let activeUiEl = null;
  let toastEl = null;
  let toastTimer = null;
  let cardToken = 0;
  let mouseupTimer = null;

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

  function applyModeClass() {
    document.documentElement?.classList.toggle(
      'bst-mode-only',
      pageActive && settings.displayMode === 'translated-only'
    );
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

    // N2 & N3: Never touch any block that CONTAINS form inputs, buttons, or contenteditable drafts!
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

  // S2: Preserve inline <code>, <kbd>, <samp>, <var>, and inline [translate="no"]/.notranslate tokens!
  function extractWithCodeMask(el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(`.${BLOCK_CLS}, pre, script, style, svg, math, noscript`).forEach((n) => n.remove());
    const plain = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    const codeEntries = [];
    let idx = 1;

    const protectedSelector = 'code, kbd, samp, var, [translate="no"], .notranslate';
    clone.querySelectorAll(protectedSelector).forEach((node) => {
      // Skip nested protected nodes already replaced with their parent
      if (!node.isConnected && !clone.contains(node)) return;
      const value = node.textContent || '';
      if (value.includes('\n') || value.length > 80) {
        node.remove();
      } else if (value.trim()) {
        const token = `ZXQ82${idx}QZ`;
        idx += 1;
        codeEntries.push({ token, value });
        node.replaceWith(document.createTextNode(token));
      }
    });

    const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    const nonTokenLetters = text
      .replace(/ZXQ82\d+QZ/g, '')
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
    el.classList.remove(HOST_CLS, FLEX_HOST_CLS, KEEP_BI_CLS);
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
      const block = document.createElement('span');
      block.className = `${BLOCK_CLS} bst-loading`;
      block.setAttribute('translate', 'no');
      block.textContent = 'Đang dịch...';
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
          block.classList.remove('bst-loading');
          block.textContent = restored;
          item.el.setAttribute(ATTR_STATE, 'done');
          item.el.setAttribute(ATTR_SRC, item.plain);
          item.el.classList.add(HOST_CLS);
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
          if (item.el.isConnected && !isSkippable(item.el)) {
            pendingQueue.unshift({ ...item, block: null });
          }
        }
        showStatusToast(err.message || 'Máy chủ giới hạn tốc độ (429), tạm nghỉ 15 giây.');
      } else {
        for (const item of batch) {
          clearHostDecoration(item.el);
        }
        if (Date.now() - lastErrorToastAt > 10000) {
          lastErrorToastAt = Date.now();
          showStatusToast(err?.message || 'Không dịch được đoạn văn lúc này.');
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

    // S3: Track both newly added nodes AND dynamic text mutations (e.g. counter 0 -> 1)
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

  function stopPageTranslation() {
    pageActive = false;
    pendingQueue.length = 0;
    backoffUntil = 0;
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
  }

  function togglePageTranslation() {
    if (pageActive) stopPageTranslation();
    else startPageTranslation();
    return pageActive;
  }

  // --- Closed Shadow DOM Selection Pill, Card & Toast (S5) ---
  function applyHostIsolationStyles(el) {
    const props = [
      ['display', 'block'],
      ['position', 'fixed'],
      ['top', '0px'],
      ['left', '0px'],
      ['width', '0px'],
      ['height', '0px'],
      ['overflow', 'visible'],
      ['pointer-events', 'none'],
      ['z-index', '2147483647'],
      ['visibility', 'visible'],
      ['opacity', '1'],
    ];
    for (const [k, v] of props) {
      el.style.setProperty(k, v, 'important');
    }
  }

  function ensureShadowRoot() {
    if (shadowHost && shadowHost.isConnected && shadowRoot) return shadowRoot;
    shadowHost = document.createElement('div');
    shadowHost.id = SHADOW_HOST_ID;
    applyHostIsolationStyles(shadowHost);
    shadowRoot = shadowHost.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = SHADOW_CSS;
    shadowRoot.appendChild(style);
    (document.body || document.documentElement).appendChild(shadowHost);
    return shadowRoot;
  }

  function maybeCleanupShadowHost() {
    if (!activeUiEl && !toastEl && shadowHost) {
      shadowHost.remove();
      shadowHost = null;
      shadowRoot = null;
    }
  }

  function showStatusToast(message) {
    if (!message) return;
    const root = ensureShadowRoot();
    if (toastEl) toastEl.remove();
    if (toastTimer) clearTimeout(toastTimer);
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.textContent = message;
    root.appendChild(toastEl);
    toastTimer = setTimeout(() => {
      toastTimer = null;
      if (toastEl) {
        toastEl.remove();
        toastEl = null;
      }
      maybeCleanupShadowHost();
    }, 4200);
  }

  function dismissSelectionUi() {
    cardToken += 1;
    if (activeUiEl) {
      activeUiEl.remove();
      activeUiEl = null;
    }
    maybeCleanupShadowHost();
  }

  function clampPosition(el, rect) {
    const w = el.offsetWidth || 64;
    const h = el.offsetHeight || 32;
    const left = Math.min(Math.max(10, window.innerWidth - w - 10), Math.max(10, rect.left));
    let top = rect.bottom + 8;
    if (top + h > window.innerHeight - 10) {
      const above = rect.top - h - 8;
      top = above >= 10 ? above : Math.max(10, window.innerHeight - h - 10);
    }
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  function speakText(text, lang = 'en-US') {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }

  // S6: Warn clearly when vocabulary reaches 300 items instead of silently dropping old words!
  async function saveWord(word, meaning, btn, lang = 'en-US') {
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
        showStatusToast('Sổ từ đã đạt tối đa 300 từ. Hãy Xuất CSV hoặc xóa bớt trong tiện ích.');
        return;
      }
      list.unshift({
        word: word.slice(0, 120),
        meaning: meaning.slice(0, 240),
        lang,
        savedAt: new Date().toISOString().slice(0, 10),
      });
      await chrome.storage.local.set({ vocabList: list });
      btn.textContent = 'Đã lưu';
      btn.disabled = true;
    } catch {
      btn.textContent = 'Lỗi lưu';
    }
  }

  function showSelectionPill(text, rect) {
    dismissSelectionUi();
    const root = ensureShadowRoot();
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'pill';
    pill.textContent = 'Dịch';
    pill.title = 'Dịch nhanh (mẹo: giữ Alt khi bôi đen để dịch ngay)';
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      openTranslationCard(text, rect);
    });
    root.appendChild(pill);
    activeUiEl = pill;
    clampPosition(pill, rect);
  }

  async function openTranslationCard(text, rect) {
    dismissSelectionUi();
    const myToken = cardToken;
    const root = ensureShadowRoot();

    const card = document.createElement('div');
    card.className = 'card';

    const head = document.createElement('div');
    head.className = 'head';

    const src = document.createElement('span');
    src.className = 'src';
    src.textContent = text.length > 44 ? `${text.slice(0, 44)}…` : text;

    const acts = document.createElement('div');
    acts.className = 'acts';

    const speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'btn';
    speakBtn.textContent = 'Nghe';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn';
    copyBtn.textContent = 'Chép';
    copyBtn.disabled = true;

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn';
    saveBtn.textContent = 'Lưu';
    saveBtn.disabled = true;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Đóng');

    const body = document.createElement('div');
    body.className = 'body';
    body.textContent = 'Đang dịch...';

    acts.append(speakBtn, copyBtn, saveBtn, closeBtn);
    head.append(src, acts);
    card.append(head, body);

    let detectedLang = 'en-US';
    speakBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      speakText(text, detectedLang);
    });
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissSelectionUi();
    });

    root.appendChild(card);
    activeUiEl = card;
    clampPosition(card, rect);

    try {
      const res = await sendRuntimeMessage({
        type: 'TRANSLATE_TEXT',
        text,
        targetLang: settings.targetLang,
        maskPii: settings.maskPii,
        allowMyMemory: settings.allowMyMemory,
      });
      if (myToken !== cardToken) return;
      detectedLang = mapSpeechLang(res.srcLang);
      const translated = res.translated || '';
      body.textContent = translated || 'Không có bản dịch.';
      copyBtn.disabled = !translated;
      saveBtn.disabled = !translated;
      clampPosition(card, rect);

      copyBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(translated);
          copyBtn.textContent = 'Đã chép';
        } catch {
          copyBtn.textContent = 'Lỗi';
        }
      });
      saveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        saveWord(text, translated, saveBtn, detectedLang);
      });
    } catch (err) {
      if (myToken !== cardToken) return;
      body.textContent = err?.message || 'Không dịch được lúc này, thử lại sau.';
      clampPosition(card, rect);
    }
  }

  document.addEventListener('mouseup', (e) => {
    if (!settings.selectionEnabled) return;
    if (shadowHost && (e.target === shadowHost || e.composedPath().includes(shadowHost))) return;
    if (isEditable(e.target) || isEditable(document.activeElement)) return;
    const instant = Boolean(e.altKey);

    if (mouseupTimer) clearTimeout(mouseupTimer);
    mouseupTimer = setTimeout(() => {
      mouseupTimer = null;
      if (!settings.selectionEnabled) return;
      const sel = window.getSelection();
      const text = (sel ? sel.toString() : '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 2 || text.length > 350) return;
      if (settings.targetLang === 'vi' && looksVietnamese(text)) return;
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      const commonEl =
        range.commonAncestorContainer?.nodeType === Node.ELEMENT_NODE
          ? range.commonAncestorContainer
          : range.commonAncestorContainer?.parentElement;
      if (isEditable(commonEl)) return;
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      if (instant) openTranslationCard(text, rect);
      else showSelectionPill(text, rect);
    }, 20);
  });

  document.addEventListener('mousedown', (e) => {
    if (!activeUiEl || !shadowHost) return;
    if (e.target !== shadowHost && !e.composedPath().includes(shadowHost)) {
      dismissSelectionUi();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeUiEl) dismissSelectionUi();
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return;
    if (message.type === 'TOGGLE_PAGE_TRANSLATE') {
      sendResponse({ active: togglePageTranslation() });
    } else if (message.type === 'GET_PAGE_STATUS') {
      sendResponse({ active: pageActive });
    }
  });

  chrome.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    for (const key of Object.keys(settings)) {
      if (changes[key]) settings[key] = changes[key].newValue;
    }
    applyModeClass();
    if (!settings.selectionEnabled) dismissSelectionUi();
  });

  (async () => {
    try {
      const saved = await chrome.storage.local.get(settings);
      settings = { ...settings, ...saved };
      applyModeClass();
    } catch {
      // Keep defaults
    }
  })();
})();
