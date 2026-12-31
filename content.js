(() => {
  'use strict';
  if (window.__BST_LOADED__) return;
  window.__BST_LOADED__ = true;

  const PAGE_STYLE_ID = 'bst-page-style';
  const SHADOW_HOST_ID = 'bst-shadow-host';
  const ATTR_STATE = 'data-bst';
  const BLOCK_CLS = 'bst-block';
  const ORIG_CLS = 'bst-orig';
  const HOST_CLS = 'bst-host';

  const TARGET_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, figcaption, td, th';
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'KBD', 'SAMP', 'VAR',
    'SVG', 'MATH', 'CANVAS', 'IFRAME', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION',
    'BUTTON', 'NAV', 'FOOTER',
  ]);
  const MAX_BATCH_ITEMS = 12;
  const MAX_BATCH_CHARS = 3200;
  const BATCH_WAIT_MS = 75;
  const MAX_CONCURRENT_BATCHES = 2;

  const PAGE_CSS = [
    `.${BLOCK_CLS}{display:block;margin-top:4px;margin-bottom:2px;padding:3px 8px;border-left:2.5px solid #14b8a6;background:color-mix(in srgb,#14b8a6 9%,transparent);border-radius:0 6px 6px 0;font-size:.94em;line-height:1.5;color:inherit;opacity:.92}`,
    `.${BLOCK_CLS}.bst-loading{opacity:.52;font-style:italic}`,
    `html.bst-mode-only .${HOST_CLS}>.${ORIG_CLS}{display:none!important}`,
    `html.bst-mode-only .${HOST_CLS}>.${BLOCK_CLS}{margin-top:0;font-size:inherit;line-height:inherit;border-left-color:#38bdf8}`,
  ].join('');

  const SHADOW_CSS = [
    ':host{all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}',
    '.pill{position:fixed;padding:4px 10px;border:1px solid #2dd4bf;border-radius:999px;background:#0f172a;color:#f0fdfa;font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.38);line-height:1.2}',
    '.pill:hover{background:#0f766e}',
    '.card{position:fixed;width:304px;max-width:calc(100vw - 24px);background:#111827;color:#f3f4f6;border:1px solid #334155;border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.46);font-size:13px;overflow:hidden}',
    '.head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;background:#1e293b;border-bottom:1px solid #334155}',
    '.src{font-size:11.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.acts{display:flex;align-items:center;gap:4px;flex-shrink:0}',
    '.btn{background:#0f766e;color:#fff;border:none;border-radius:6px;padding:3px 7px;font-size:11px;cursor:pointer}',
    '.btn:hover:not(:disabled){background:#14b8a6}',
    '.btn:disabled{opacity:.5;cursor:default}',
    '.close{background:transparent;color:#94a3b8;border:none;font-size:16px;line-height:1;padding:0 3px;cursor:pointer}',
    '.close:hover{color:#fff}',
    '.body{padding:10px 12px;font-size:13.5px;line-height:1.5;color:#f8fafc;word-break:break-word}',
  ].join('');

  let settings = {
    targetLang: 'vi',
    displayMode: 'bilingual',
    selectionEnabled: true,
    maskPii: true,
  };

  let pageActive = false;
  let io = null;
  let mo = null;
  let moTimer = null;
  let batchTimer = null;
  let activeBatches = 0;
  const pendingQueue = [];

  let shadowHost = null;
  let shadowRoot = null;
  let activeUiEl = null;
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
    if (!res || !res.ok) throw new Error(res?.error || 'Request failed');
    return res;
  }

  async function notifyBadge(active) {
    try {
      await chrome.runtime.sendMessage({ type: 'SET_BADGE', active });
    } catch {
      // Ignore if worker unavailable
    }
  }

  function isEditable(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    const tag = node.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (node.isContentEditable) return true;
    return Boolean(node.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));
  }

  function isSkippable(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
    if (el.id === SHADOW_HOST_ID || el.classList.contains(BLOCK_CLS) || el.closest(`.${BLOCK_CLS}`)) {
      return true;
    }
    let cur = el;
    while (cur && cur !== document.body) {
      if (SKIP_TAGS.has(cur.tagName) || cur.isContentEditable) return true;
      cur = cur.parentElement;
    }
    return Boolean(el.querySelector('p, h1, h2, h3, h4, h5, h6, blockquote, ul, ol, pre, table'));
  }

  function looksVietnamese(text) {
    const matches = text.match(/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/gi);
    return Boolean(matches && matches.length >= Math.max(3, text.length * 0.08));
  }

  function extractWithCodeMask(el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(`.${BLOCK_CLS}, pre, script, style, svg, math, kbd, samp`).forEach((n) => n.remove());
    const plain = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    const codeEntries = [];
    let idx = 1;
    clone.querySelectorAll('code').forEach((node) => {
      const value = node.textContent || '';
      if (value.includes('\n') || value.length > 48) {
        node.remove();
      } else if (value.trim()) {
        const token = `ZXQ82${idx}QZ`;
        idx += 1;
        codeEntries.push({ token, value });
        node.replaceWith(document.createTextNode(token));
      }
    });
    const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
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

  function wrapOriginal(el, block) {
    try {
      if (!el.isConnected || !block.isConnected || el.querySelector(`:scope > .${ORIG_CLS}`)) return;
      const wrap = document.createElement('span');
      wrap.className = ORIG_CLS;
      while (el.firstChild && el.firstChild !== block) {
        wrap.appendChild(el.firstChild);
      }
      el.insertBefore(wrap, block);
    } catch {
      // SPA frameworks may mutate or detach nodes concurrently
    }
  }

  function unwrapOriginal(el) {
    try {
      el.querySelectorAll(`:scope > .${ORIG_CLS}`).forEach((wrap) => {
        while (wrap.firstChild) el.insertBefore(wrap.firstChild, wrap);
        wrap.remove();
      });
    } catch {
      // Ignore concurrent DOM detach from SPA frameworks
    }
  }

  function scheduleFlush(delayMs = BATCH_WAIT_MS) {
    if (!pageActive || batchTimer || activeBatches >= MAX_CONCURRENT_BATCHES || pendingQueue.length === 0) {
      return;
    }
    batchTimer = setTimeout(() => {
      batchTimer = null;
      flushBatch();
    }, delayMs);
  }

  async function flushBatch() {
    if (!pageActive || activeBatches >= MAX_CONCURRENT_BATCHES || pendingQueue.length === 0) return;

    const batch = [];
    let totalChars = 0;
    while (pendingQueue.length > 0 && batch.length < MAX_BATCH_ITEMS) {
      const item = pendingQueue[0];
      if (!item.el.isConnected || item.el.getAttribute(ATTR_STATE)) {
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
    if (pendingQueue.length >= MAX_BATCH_ITEMS) scheduleFlush(0);

    // Mark loading inside one rAF to prevent layout thrashing
    await raf();
    if (!pageActive) {
      activeBatches -= 1;
      return;
    }
    for (const item of batch) {
      if (!item.el.isConnected) continue;
      item.el.setAttribute(ATTR_STATE, 'loading');
      const block = document.createElement('span');
      block.className = `${BLOCK_CLS} bst-loading`;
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
      });

      await raf();
      for (let i = 0; i < batch.length; i++) {
        const item = batch[i];
        const block = item.block;
        if (!block) continue;
        if (!pageActive || !block.isConnected) {
          block.remove();
          item.el.removeAttribute(ATTR_STATE);
          continue;
        }
        const entry = res.results?.[i];
        const restored = restoreCodeMask(entry?.translated || '', item.codeEntries).trim();
        const sameLang = entry?.srcLang && entry.srcLang.toLowerCase() === settings.targetLang.toLowerCase();
        if (restored && !sameLang && restored.toLowerCase() !== item.plain.toLowerCase()) {
          wrapOriginal(item.el, block);
          block.classList.remove('bst-loading');
          block.textContent = restored;
          item.el.setAttribute(ATTR_STATE, 'done');
          item.el.classList.add(HOST_CLS);
        } else {
          block.remove();
          item.el.removeAttribute(ATTR_STATE);
        }
      }
    } catch {
      await raf();
      for (const item of batch) {
        item.block?.remove();
        item.el.removeAttribute(ATTR_STATE);
      }
    } finally {
      activeBatches -= 1;
      scheduleFlush(BATCH_WAIT_MS);
    }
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

  function startPageTranslation() {
    if (pageActive) return;
    pageActive = true;
    ensurePageStyle();
    applyModeClass();
    notifyBadge(true);

    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          io.unobserve(el);
          if (el.getAttribute(ATTR_STATE)) continue;
          const { text, plain, codeEntries } = extractWithCodeMask(el);
          if (text.length < 4 || text.length > 2500) continue;
          if (settings.targetLang === 'vi' && looksVietnamese(plain)) continue;
          pendingQueue.push({ el, text, codeEntries, plain, block: null });
        }
        scheduleFlush(BATCH_WAIT_MS);
      },
      { rootMargin: '280px 0px' }
    );

    observeCandidates(document.body);

    if (document.body && typeof MutationObserver === 'function') {
      const addedRoots = new Set();
      mo = new MutationObserver((mutations) => {
        if (!pageActive) return;
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (node.nodeType !== Node.ELEMENT_NODE) continue;
            if (node.id === SHADOW_HOST_ID || node.classList?.contains(BLOCK_CLS) || node.classList?.contains(ORIG_CLS)) {
              continue;
            }
            addedRoots.add(node);
          }
        }
        if (addedRoots.size === 0 || moTimer) return;
        moTimer = setTimeout(() => {
          moTimer = null;
          if (!pageActive) return;
          for (const root of addedRoots) {
            if (root.isConnected) observeCandidates(root);
          }
          addedRoots.clear();
        }, 300);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  function stopPageTranslation() {
    pageActive = false;
    pendingQueue.length = 0;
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
      unwrapOriginal(el);
      el.removeAttribute(ATTR_STATE);
      el.classList.remove(HOST_CLS);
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

  // --- Lazy Shadow DOM Selection Pill & Card ---
  function ensureShadowRoot() {
    if (shadowHost && shadowHost.isConnected && shadowRoot) return shadowRoot;
    shadowHost = document.createElement('div');
    shadowHost.id = SHADOW_HOST_ID;
    shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = SHADOW_CSS;
    shadowRoot.appendChild(style);
    document.body.appendChild(shadowHost);
    return shadowRoot;
  }

  function dismissSelectionUi() {
    cardToken += 1;
    if (activeUiEl) {
      activeUiEl.remove();
      activeUiEl = null;
    }
    if (shadowHost) {
      shadowHost.remove();
      shadowHost = null;
      shadowRoot = null;
    }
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

  async function saveWord(word, meaning, btn, lang = 'en-US') {
    try {
      const res = await chrome.storage.local.get({ vocabList: [] });
      const list = Array.isArray(res.vocabList) ? res.vocabList : [];
      const exists = list.some((i) => String(i.word || '').toLowerCase() === word.toLowerCase());
      if (!exists) {
        list.unshift({
          word: word.slice(0, 120),
          meaning: meaning.slice(0, 240),
          lang,
          savedAt: new Date().toISOString().slice(0, 10),
        });
        await chrome.storage.local.set({ vocabList: list.slice(0, 300) });
      }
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
    } catch {
      if (myToken !== cardToken) return;
      body.textContent = 'Không dịch được lúc này, thử lại sau.';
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
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      if (instant) openTranslationCard(text, rect);
      else showSelectionPill(text, rect);
    }, 20);
  });

  document.addEventListener('mousedown', (e) => {
    if (!shadowHost) return;
    if (e.target !== shadowHost && !e.composedPath().includes(shadowHost)) {
      dismissSelectionUi();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && shadowHost) dismissSelectionUi();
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
