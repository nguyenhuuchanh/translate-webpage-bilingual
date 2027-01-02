(() => {
  'use strict';
  if (window.__BST_UI__) return;

  const SHADOW_HOST_ID = 'bst-shadow-host';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Isolated Closed Shadow DOM styles with !important host protection against hostile CSS (e.g. div:empty{display:none})
  const SHADOW_CSS = [
    ':host{all:initial !important;display:block !important;position:fixed !important;top:0 !important;left:0 !important;width:0 !important;height:0 !important;overflow:visible !important;pointer-events:none !important;z-index:2147483647 !important;visibility:visible !important;opacity:1 !important;font-family:"Segoe UI Variable Text","Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,sans-serif !important;color-scheme:dark !important}',
    '*,*::before,*::after{box-sizing:border-box;font-family:inherit}',
    '.hidden{display:none !important}',

    // --- Floating Edge Orb (FAB) ---
    '.fab-dock{position:fixed;right:0;top:62%;transform:translateY(-50%);display:flex;flex-direction:row-reverse;align-items:center;gap:6px;pointer-events:none;z-index:2147483640;user-select:none;touch-action:none}',
    '.fab-dock:hover,.fab-dock:focus-within{pointer-events:auto}',
    '.fab-orb{position:relative;width:44px;height:44px;padding:0;border-radius:999px;border:1.5px solid rgba(94,234,212,.55);background:linear-gradient(145deg,rgba(15,23,42,.95),rgba(17,94,89,.92));color:#f0fdfa;display:grid;place-items:center;cursor:pointer;pointer-events:auto;box-shadow:0 10px 26px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.22);transform:translateX(50%);transition:transform 220ms cubic-bezier(.22,1.2,.36,1),box-shadow 180ms ease,border-color 180ms ease,background 180ms ease;backdrop-filter:blur(12px)}',
    '.fab-orb svg{width:20px;height:20px;display:block;pointer-events:none}',
    '.fab-dot{position:absolute;top:5px;left:5px;width:8px;height:8px;border-radius:50%;background:#64748b;border:1.5px solid #0f172a;transition:background 180ms ease}',
    '.fab-dock.is-active .fab-orb{border-color:#2dd4bf;background:linear-gradient(145deg,rgba(13,148,136,.96),rgba(2,132,199,.94));box-shadow:0 12px 30px rgba(20,184,166,.38),inset 0 1px 0 rgba(255,255,255,.35)}',
    '.fab-dock.is-active .fab-dot{background:#a7f3d0}',
    '.fab-dock:hover .fab-orb,.fab-dock:focus-within .fab-orb,.fab-dock.is-dragging .fab-orb{transform:translateX(-6px);box-shadow:0 12px 30px rgba(0,0,0,.5),0 0 0 2px rgba(94,234,212,.22),inset 0 1px 0 rgba(255,255,255,.28)}',
    '.fab-dock.is-dragging .fab-orb{cursor:grabbing;transition:none}',
    '.fab-mini{display:flex;align-items:center;gap:4px;opacity:0;pointer-events:none;transform:translateX(14px);transition:opacity 180ms ease,transform 220ms cubic-bezier(.22,1,.36,1);background:rgba(15,23,42,.92);border:1px solid rgba(148,163,184,.28);border-radius:999px;padding:3px 4px;box-shadow:0 10px 24px rgba(0,0,0,.42);backdrop-filter:blur(12px)}',
    '.fab-dock:hover .fab-mini,.fab-dock:focus-within .fab-mini{opacity:1;pointer-events:auto;transform:translateX(0)}',
    '.fab-dock.is-dragging .fab-mini{opacity:0;pointer-events:none}',
    '.fab-mini-btn{appearance:none;border:none;border-radius:999px;background:rgba(255,255,255,.08);color:#e2e8f0;font-size:10.5px;font-weight:700;padding:5px 8px;line-height:1;cursor:pointer;white-space:nowrap;transition:background 150ms ease,color 150ms ease}',
    '.fab-mini-btn:hover{background:rgba(45,212,191,.24);color:#99f6e4}',
    '.fab-mini-close{appearance:none;width:22px;height:22px;border:none;border-radius:50%;background:transparent;color:#94a3b8;font-size:15px;line-height:1;display:grid;place-items:center;cursor:pointer;transition:background 150ms ease,color 150ms ease}',
    '.fab-mini-close:hover{background:rgba(251,113,133,.2);color:#fda4af}',

    // --- Selection Pill ---
    '.pill{position:fixed;padding:5px 11px;border:1px solid rgba(94,234,212,.68);border-radius:999px;background:rgba(15,23,42,.94);color:#f0fdfa;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 10px 24px rgba(0,0,0,.44),inset 0 1px 0 rgba(255,255,255,.18);line-height:1.2;pointer-events:auto;display:inline-flex;align-items:center;gap:5px;backdrop-filter:blur(10px);opacity:0;transform:translateY(6px) scale(.94);transition:opacity 180ms ease,transform 240ms cubic-bezier(.22,1.35,.36,1),background 150ms ease}',
    '.pill.is-open{opacity:1;transform:translateY(0) scale(1)}',
    '.pill:hover{background:rgba(15,118,110,.96)}',
    '.pill svg{width:13px;height:13px;flex-shrink:0}',

    // --- Selection Card ---
    '.card{position:fixed;width:340px;max-width:calc(100vw - 20px);max-height:min(72vh,420px);display:flex;flex-direction:column;background:rgba(15,23,42,.96);color:#f1f5f9;border:1px solid rgba(148,163,184,.28);border-radius:14px;box-shadow:0 18px 42px rgba(0,0,0,.56),inset 0 1px 0 rgba(255,255,255,.12);font-size:13px;overflow:hidden;pointer-events:auto;backdrop-filter:blur(16px);opacity:0;transform:translateY(8px) scale(.96);transition:opacity 190ms ease,transform 250ms cubic-bezier(.22,1.25,.36,1),border-color 180ms ease}',
    '.head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px 10px;background:rgba(30,41,59,.9);border-bottom:1px solid rgba(148,163,184,.2);cursor:grab;user-select:none;touch-action:none;flex-shrink:0}',
    '.card.is-open{opacity:1;transform:translateY(0) scale(1)}',
    '.card.is-pinned{border-color:rgba(94,234,212,.6)}',
    '.head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px 10px;background:rgba(30,41,59,.9);border-bottom:1px solid rgba(148,163,184,.2);cursor:grab;user-select:none;touch-action:none;flex-shrink:0}',
    '.head:active{cursor:grabbing}',
    '.head-left{display:flex;align-items:center;gap:6px;min-width:0;flex:1}',
    '.lang-tag{font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:rgba(45,212,191,.16);color:#5eead4;border:1px solid rgba(45,212,191,.34);white-space:nowrap;flex-shrink:0}',
    '.src{font-size:11.5px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}',
    '.head-acts{display:flex;align-items:center;gap:3px;flex-shrink:0}',
    '.icon-ctrl{appearance:none;background:transparent;color:#94a3b8;border:1px solid transparent;border-radius:7px;width:24px;height:24px;display:grid;place-items:center;cursor:pointer;padding:0;transition:background 150ms ease,color 150ms ease,border-color 150ms ease}',
    '.icon-ctrl svg{width:14px;height:14px;display:block}',
    '.icon-ctrl:hover{background:rgba(255,255,255,.08);color:#f8fafc}',
    '.icon-ctrl.is-active{background:rgba(45,212,191,.2);border-color:rgba(45,212,191,.42);color:#5eead4}',
    '.icon-ctrl.close{font-size:17px;line-height:1}',
    '.icon-ctrl.close:hover{background:rgba(251,113,133,.18);color:#fda4af}',
    '.body{padding:11px 12px 10px;font-size:13.5px;line-height:1.5;color:#f8fafc;word-break:break-word;display:flex;flex-direction:column;gap:7px;overflow-y:auto;flex:1 1 auto;min-height:0}',
    '.phonetic{font-size:11.5px;color:#7dd3fc;font-family:ui-monospace,"Cascadia Code","Segoe UI",sans-serif;opacity:.95}',
    '.main-tr{font-size:13.8px;font-weight:500;line-height:1.52;color:#f8fafc}',
    '.err-msg{font-size:12.5px;line-height:1.45;color:#fde68a;background:rgba(251,191,36,.12);border:1px solid rgba(251,191,36,.28);border-radius:9px;padding:7px 9px}',
    '.dict{display:flex;flex-direction:column;gap:4px;padding-top:7px;border-top:1px solid rgba(148,163,184,.2)}',
    '.dict-row{display:flex;align-items:baseline;gap:6px;font-size:12px;line-height:1.4;color:#cbd5e1}',
    '.pos{font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;background:rgba(125,211,252,.15);color:#93c5fd;white-space:nowrap;flex-shrink:0}',
    '.card-actions{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;padding:8px 10px 9px;background:rgba(15,23,42,.72);border-top:1px solid rgba(148,163,184,.16);flex-shrink:0}',
    '.act-btn{appearance:none;background:rgba(255,255,255,.07);color:#e2e8f0;border:1px solid rgba(148,163,184,.22);border-radius:8px;padding:5px 6px;font-size:11.2px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background 150ms ease,border-color 150ms ease,color 150ms ease}',
    '.act-btn:hover:not(:disabled){background:rgba(45,212,191,.18);border-color:rgba(45,212,191,.42);color:#99f6e4}',
    '.act-btn.primary{background:rgba(15,118,110,.9);border-color:rgba(94,234,212,.45);color:#f0fdfa}',
    '.act-btn.primary:hover:not(:disabled){background:rgba(20,184,166,.92);color:#062a2d}',
    '.act-btn:disabled{opacity:.48;cursor:default}',

    // --- Shimmer Skeleton (ONLY mounted while loading) ---
    '.skeleton{display:flex;flex-direction:column;gap:8px;padding:2px 0}',
    '.sk-line{height:11px;border-radius:6px;background:linear-gradient(90deg,rgba(148,163,184,.14) 25%,rgba(94,234,212,.26) 50%,rgba(148,163,184,.14) 75%);background-size:220% 100%;animation:bst-shimmer 1.15s ease-in-out infinite}',
    '.sk-line.w-40{width:40%;height:9px}',
    '.sk-line.w-95{width:95%;height:13px}',
    '.sk-line.w-70{width:70%;height:11px}',
    '@keyframes bst-shimmer{0%{background-position:200% 0}100%{background-position:-20% 0}}',

    // --- Status Toast ---
    '.toast{position:fixed;right:16px;bottom:16px;max-width:330px;padding:9px 12px;border-radius:11px;background:rgba(15,23,42,.95);color:#f8fafc;border:1px solid rgba(94,234,212,.42);box-shadow:0 12px 28px rgba(0,0,0,.46);font-size:12px;line-height:1.4;pointer-events:auto;display:flex;align-items:center;gap:8px;backdrop-filter:blur(12px);opacity:0;transform:translateY(8px);transition:opacity 180ms ease,transform 220ms cubic-bezier(.22,1.2,.36,1)}',
    '.toast.is-open{opacity:1;transform:translateY(0)}',
    '.toast.tone-warn{border-color:rgba(251,191,36,.5);color:#fde68a}',
    '.toast.tone-error{border-color:rgba(251,113,133,.5);color:#fecdd3}',
    '.toast svg{width:15px;height:15px;flex-shrink:0}',

    '@starting-style{.pill{opacity:0;transform:translateY(6px) scale(.94)}.card{opacity:0;transform:translateY(8px) scale(.96)}.toast{opacity:0;transform:translateY(8px)}}',
    ':is(button):focus-visible{outline:2px solid #7dd3fc;outline-offset:2px}',
    '@media (prefers-reduced-motion: reduce){.fab-orb,.fab-mini,.fab-mini-btn,.fab-mini-close,.pill,.card,.toast,.icon-ctrl,.act-btn{transition:none !important}.pill,.card,.toast{transform:none !important;opacity:1 !important}.sk-line{animation:none !important;background:rgba(148,163,184,.22) !important}}',
  ].join('');

  let shadowHost = null;
  let shadowRoot = null;
  let fabDockEl = null;
  let fabOrbEl = null;
  let fabModeBtn = null;
  let activeFabCleanup = null;
  let activeCardCleanup = null;
  let activeUiEl = null;
  let activeCardState = null;
  let toastEl = null;
  let toastTimer = null;
  let cardToken = 0;

  let callbacks = {
    onTogglePage: null,
    onToggleDisplayMode: null,
    onFabTopChange: null,
    onSpeak: null,
    onSaveWord: null,
  };

  let fabState = {
    enabled: true,
    topPct: 62,
    pageActive: false,
    displayMode: 'bilingual',
    sessionHidden: false,
  };

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function makeSvg(paths, viewBox = '0 0 24 24', fill = 'none') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('fill', fill);
    svg.setAttribute('aria-hidden', 'true');
    for (const def of paths) {
      const p = document.createElementNS(SVG_NS, def.tag || 'path');
      for (const [k, v] of Object.entries(def)) {
        if (k === 'tag') continue;
        p.setAttribute(k, String(v));
      }
      svg.appendChild(p);
    }
    return svg;
  }

  function orbIconSvg() {
    return makeSvg([
      { d: 'M4 5h8M8 3v2m2 0c-.8 4.1-3.2 7.2-6 9', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      { d: 'M5.5 8.5c1.3 2.1 3.1 3.8 5.2 5', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round' },
      { d: 'M12.5 20l3.7-9 3.8 9M13.8 17.2h4.9', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    ]);
  }

  function pinIconSvg() {
    return makeSvg([
      { d: 'M12 17v4m-5-6h10l-1.5-3.5V5h-7v6.5L7 15z', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      { d: 'M8 5h8', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round' },
    ]);
  }

  function sparkleIconSvg() {
    return makeSvg([
      { d: 'M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3z', fill: 'currentColor' },
    ]);
  }

  function infoIconSvg(tone) {
    if (tone === 'warn' || tone === 'error') {
      return makeSvg([
        { d: 'M12 4l9 16H3L12 4z', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linejoin': 'round' },
        { d: 'M12 10v4m0 3h.01', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' },
      ]);
    }
    return makeSvg([
      { tag: 'circle', cx: 12, cy: 12, r: 9, stroke: 'currentColor', 'stroke-width': '1.9' },
      { d: 'M8.5 12.2l2.3 2.3 4.7-4.8', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    ]);
  }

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
    if (!activeUiEl && !toastEl && !fabDockEl && shadowHost) {
      shadowHost.remove();
      shadowHost = null;
      shadowRoot = null;
    }
  }

  function triggerEnterClass(el) {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => el.classList.add('is-open'));
    } else {
      el.classList.add('is-open');
    }
  }

  function renderFab() {
    const shouldShow = Boolean(fabState.enabled) && !fabState.sessionHidden;
    if (!shouldShow) {
      activeFabCleanup?.();
      activeFabCleanup = null;
      if (fabDockEl) {
        fabDockEl.remove();
        fabDockEl = null;
        fabOrbEl = null;
        fabModeBtn = null;
      }
      maybeCleanupShadowHost();
      return;
    }

    const root = ensureShadowRoot();
    if (!fabDockEl) {
      fabDockEl = document.createElement('div');
      fabDockEl.className = 'fab-dock';

      fabOrbEl = document.createElement('button');
      fabOrbEl.type = 'button';
      fabOrbEl.className = 'fab-orb';
      fabOrbEl.setAttribute('aria-label', 'Bật/tắt dịch song ngữ trang');
      fabOrbEl.title = 'Bilingual Study · Bấm để dịch trang (kéo lên/xuống để dời)';
      fabOrbEl.appendChild(orbIconSvg());
      const dot = document.createElement('span');
      dot.className = 'fab-dot';
      fabOrbEl.appendChild(dot);

      const mini = document.createElement('div');
      mini.className = 'fab-mini';

      fabModeBtn = document.createElement('button');
      fabModeBtn.type = 'button';
      fabModeBtn.className = 'fab-mini-btn';
      fabModeBtn.title = 'Chuyển nhanh Song ngữ / Chỉ dịch';
      fabModeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.onToggleDisplayMode?.();
      });

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'fab-mini-close';
      closeBtn.textContent = '×';
      closeBtn.setAttribute('aria-label', 'Ẩn nút nổi trong phiên này');
      closeBtn.title = 'Ẩn nút nổi đến khi tải lại trang';
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fabState.sessionHidden = true;
        renderFab();
      });

      mini.append(fabModeBtn, closeBtn);
      fabDockEl.append(fabOrbEl, mini);
      root.appendChild(fabDockEl);

      // Vertical drag + click detection on orb
      let dragging = false;
      let moved = false;
      let startY = 0;
      let startTopPct = fabState.topPct;
      let suppressClick = false;

      const onMove = (ev) => {
        if (!dragging) return;
        const dy = ev.clientY - startY;
        if (!moved && Math.abs(dy) > 5) {
          moved = true;
          fabDockEl?.classList.add('is-dragging');
        }
        if (moved) {
          const vh = Math.max(240, window.innerHeight || 720);
          const pct = clamp(Math.round((startTopPct + (dy / vh) * 100) * 10) / 10, 12, 88);
          fabState.topPct = pct;
          if (fabDockEl) fabDockEl.style.top = `${pct}%`;
        }
      };

      const onUp = () => {
        if (!dragging) return;
        dragging = false;
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onUp, true);
        window.removeEventListener('blur', onUp, true);
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('mouseup', onUp, true);
        fabDockEl?.classList.remove('is-dragging');
        if (moved) {
          suppressClick = true;
          setTimeout(() => { suppressClick = false; }, 120);
          callbacks.onFabTopChange?.(fabState.topPct);
        }
      };

      activeFabCleanup = () => {
        dragging = false;
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onUp, true);
        window.removeEventListener('blur', onUp, true);
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('mouseup', onUp, true);
      };

      fabOrbEl.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        dragging = true;
        moved = false;
        startY = ev.clientY;
        startTopPct = fabState.topPct;
        window.addEventListener('pointermove', onMove, true);
        window.addEventListener('pointerup', onUp, true);
        window.addEventListener('pointercancel', onUp, true);
        window.addEventListener('blur', onUp, true);
      });

      fabOrbEl.addEventListener('mousedown', (ev) => {
        if (dragging || ev.button !== 0) return;
        dragging = true;
        moved = false;
        startY = ev.clientY;
        startTopPct = fabState.topPct;
        window.addEventListener('mousemove', onMove, true);
        window.addEventListener('mouseup', onUp, true);
        window.addEventListener('blur', onUp, true);
      });

      fabOrbEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (suppressClick) {
          suppressClick = false;
          return;
        }
        callbacks.onTogglePage?.();
      });
    }

    fabState.topPct = clamp(Number(fabState.topPct) || 62, 12, 88);
    fabDockEl.style.top = `${fabState.topPct}%`;
    fabDockEl.classList.toggle('is-active', Boolean(fabState.pageActive));
    fabOrbEl.setAttribute('aria-pressed', String(Boolean(fabState.pageActive)));
    fabModeBtn.textContent = fabState.displayMode === 'translated-only' ? 'Chỉ dịch' : 'Song ngữ';
  }

  function clampPosition(el, rect) {
    const w = el.offsetWidth || 84;
    const h = el.offsetHeight || 34;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const left = clamp(rect.left, 10, Math.max(10, vw - w - 10));
    let top = rect.bottom + 8;
    if (top + h > vh - 10) {
      const above = rect.top - h - 8;
      top = above >= 10 ? above : clamp(vh - h - 10, 10, Math.max(10, vh - h - 10));
    }
    top = clamp(top, 10, Math.max(10, vh - h - 10));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  function showToast(message, tone = 'info', durationMs = 3800) {
    if (!message) return;
    const root = ensureShadowRoot();
    if (toastEl) toastEl.remove();
    if (toastTimer) clearTimeout(toastTimer);
    toastEl = document.createElement('div');
    toastEl.className = `toast tone-${tone}`;
    toastEl.setAttribute('role', 'status');
    toastEl.appendChild(infoIconSvg(tone));
    const span = document.createElement('span');
    span.textContent = message;
    toastEl.appendChild(span);
    root.appendChild(toastEl);
    triggerEnterClass(toastEl);
    toastTimer = setTimeout(() => {
      toastTimer = null;
      if (toastEl) {
        toastEl.remove();
        toastEl = null;
      }
      maybeCleanupShadowHost();
    }, durationMs);
  }

  function dismissSelection(force = true) {
    if (!force && activeCardState?.pinned) return false;
    cardToken += 1;
    activeCardCleanup?.();
    activeCardCleanup = null;
    if (activeUiEl) {
      activeUiEl.remove();
      activeUiEl = null;
    }
    activeCardState = null;
    maybeCleanupShadowHost();
    return true;
  }

  function showSelectionPill(text, rect, opts = {}) {
    dismissSelection(true);
    const root = ensureShadowRoot();
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'pill';
    pill.appendChild(sparkleIconSvg());
    const lbl = document.createElement('span');
    lbl.textContent = opts.targetLangOverride === 'en' ? 'Dịch → EN' : 'Dịch';
    pill.appendChild(lbl);
    pill.title = 'Dịch nhanh (giữ Alt khi bôi đen để mở thẻ ngay, giữ Alt + rê chuột dịch 1 đoạn)';
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      opts.onOpen?.(text, rect, opts.targetLangOverride || '');
    });
    root.appendChild(pill);
    activeUiEl = pill;
    clampPosition(pill, rect);
    triggerEnterClass(pill);
  }

  function makeSkeleton() {
    const wrap = document.createElement('div');
    wrap.className = 'skeleton';
    wrap.setAttribute('aria-label', 'Đang tải bản dịch');
    const l1 = document.createElement('div');
    l1.className = 'sk-line w-40';
    const l2 = document.createElement('div');
    l2.className = 'sk-line w-95';
    const l3 = document.createElement('div');
    l3.className = 'sk-line w-70';
    wrap.append(l1, l2, l3);
    return wrap;
  }

  function attachCardDrag(card, handleEl) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let baseLeft = 0;
    let baseTop = 0;

    const onMove = (ev) => {
      if (!dragging) return;
      const w = card.offsetWidth || 340;
      const h = card.offsetHeight || 160;
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const nextLeft = clamp(baseLeft + (ev.clientX - startX), 8, Math.max(8, vw - w - 8));
      const nextTop = clamp(baseTop + (ev.clientY - startY), 8, Math.max(8, vh - h - 8));
      card.style.left = `${nextLeft}px`;
      card.style.top = `${nextTop}px`;
    };

    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('blur', onUp, true);
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
    };

    activeCardCleanup = () => {
      dragging = false;
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('blur', onUp, true);
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
    };

    const startDrag = (ev) => {
      if (ev.button !== 0) return;
      if (ev.target?.closest?.('button')) return;
      dragging = true;
      startX = ev.clientX;
      startY = ev.clientY;
      baseLeft = parseFloat(card.style.left) || card.getBoundingClientRect().left || 16;
      baseTop = parseFloat(card.style.top) || card.getBoundingClientRect().top || 16;
      if (activeCardState) activeCardState.movedByUser = true;
    };

    handleEl.addEventListener('pointerdown', (ev) => {
      startDrag(ev);
      if (!dragging) return;
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onUp, true);
      window.addEventListener('blur', onUp, true);
    });

    handleEl.addEventListener('mousedown', (ev) => {
      if (dragging) return;
      startDrag(ev);
      if (!dragging) return;
      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('mouseup', onUp, true);
      window.addEventListener('blur', onUp, true);
    });
  }

  function openSelectionCard({ text, rect, effectiveTarget }) {
    dismissSelection(true);
    const myToken = cardToken;
    const root = ensureShadowRoot();

    const card = document.createElement('div');
    card.className = 'card';

    const head = document.createElement('div');
    head.className = 'head';

    const headLeft = document.createElement('div');
    headLeft.className = 'head-left';

    const langTag = document.createElement('span');
    langTag.className = 'lang-tag';
    langTag.textContent = `AUTO → ${String(effectiveTarget || 'vi').toUpperCase()}`;

    const src = document.createElement('span');
    src.className = 'src';
    src.textContent = text.length > 34 ? `${text.slice(0, 34)}…` : text;

    headLeft.append(langTag, src);

    const headActs = document.createElement('div');
    headActs.className = 'head-acts';

    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = 'icon-ctrl btn-pin';
    pinBtn.setAttribute('aria-label', 'Ghim thẻ dịch');
    pinBtn.setAttribute('aria-pressed', 'false');
    pinBtn.title = 'Ghim để không tự tắt khi bấm ra ngoài';
    pinBtn.appendChild(pinIconSvg());

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-ctrl close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Đóng thẻ dịch');

    headActs.append(pinBtn, closeBtn);
    head.append(headLeft, headActs);

    const body = document.createElement('div');
    body.className = 'body';
    body.appendChild(makeSkeleton());

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'act-btn';
    speakBtn.textContent = 'Nghe';

    const slowBtn = document.createElement('button');
    slowBtn.type = 'button';
    slowBtn.className = 'act-btn';
    slowBtn.textContent = 'Chậm';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'act-btn';
    copyBtn.textContent = 'Chép';
    copyBtn.disabled = true;

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'act-btn primary';
    saveBtn.textContent = 'Lưu';
    saveBtn.disabled = true;

    actions.append(speakBtn, slowBtn, copyBtn, saveBtn);
    card.append(head, body, actions);

    const state = {
      pinned: false,
      movedByUser: false,
      detectedLang: 'en-US',
      translated: '',
      phonetic: '',
      hasSkeleton: true,
    };
    activeCardState = state;

    pinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.pinned = !state.pinned;
      pinBtn.classList.toggle('is-active', state.pinned);
      pinBtn.setAttribute('aria-pressed', String(state.pinned));
      pinBtn.title = state.pinned ? 'Bỏ ghim thẻ dịch' : 'Ghim để không tự tắt khi bấm ra ngoài';
      card.classList.toggle('is-pinned', state.pinned);
    });

    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissSelection(true);
    });

    speakBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onSpeak?.(text, state.detectedLang, 0.95);
    });

    slowBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onSpeak?.(text, state.detectedLang, 0.7);
    });

    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!state.translated) return;
      try {
        await navigator.clipboard.writeText(state.translated);
        copyBtn.textContent = 'Đã chép ✓';
        setTimeout(() => {
          if (myToken === cardToken && copyBtn.isConnected) copyBtn.textContent = 'Chép';
        }, 1600);
      } catch {
        copyBtn.textContent = 'Lỗi';
      }
    });

    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!state.translated) return;
      callbacks.onSaveWord?.(text, state.translated, saveBtn, state.detectedLang, state.phonetic);
    });

    attachCardDrag(card, head);
    root.appendChild(card);
    activeUiEl = card;
    clampPosition(card, rect);
    triggerEnterClass(card);

    return {
      isCurrent: () => myToken === cardToken,
      setResult({ srcCode, dstCode, detectedLang, translated, phonetic, dict }) {
        if (myToken !== cardToken) return;
        state.detectedLang = detectedLang || 'en-US';
        state.translated = translated || '';
        state.phonetic = String(phonetic || '').trim();
        state.hasSkeleton = false;
        langTag.textContent = `${srcCode} → ${dstCode}`;

        body.replaceChildren();
        if (state.phonetic) {
          const phEl = document.createElement('div');
          phEl.className = 'phonetic';
          phEl.textContent = `/${state.phonetic.replace(/^\/|\/$/g, '')}/`;
          body.appendChild(phEl);
        }
        const trEl = document.createElement('div');
        trEl.className = 'main-tr';
        trEl.textContent = state.translated || 'Không có bản dịch.';
        body.appendChild(trEl);

        if (Array.isArray(dict) && dict.length > 0 && text.length <= 60) {
          const dictEl = document.createElement('div');
          dictEl.className = 'dict';
          for (const group of dict) {
            const row = document.createElement('div');
            row.className = 'dict-row';
            if (group.pos) {
              const posEl = document.createElement('span');
              posEl.className = 'pos';
              posEl.textContent = group.pos;
              row.appendChild(posEl);
            }
            const termsEl = document.createElement('span');
            termsEl.textContent = (group.terms || []).join(', ');
            row.appendChild(termsEl);
            dictEl.appendChild(row);
          }
          body.appendChild(dictEl);
        }

        copyBtn.disabled = !state.translated;
        saveBtn.disabled = !state.translated;
        if (!state.movedByUser) clampPosition(card, rect);
      },
      setError(message) {
        if (myToken !== cardToken) return;
        state.hasSkeleton = false;
        body.replaceChildren();
        const errEl = document.createElement('div');
        errEl.className = 'err-msg';
        errEl.textContent = message || 'Không dịch được lúc này, thử lại sau.';
        body.appendChild(errEl);
        if (!state.movedByUser) clampPosition(card, rect);
      },
    };
  }

  window.__BST_UI__ = {
    init(cbs = {}) {
      callbacks = { ...callbacks, ...cbs };
    },
    syncFab(next = {}) {
      if (next.enabled !== undefined) fabState.enabled = Boolean(next.enabled);
      if (next.topPct !== undefined && Number.isFinite(Number(next.topPct))) {
        fabState.topPct = clamp(Number(next.topPct), 12, 88);
      }
      if (next.pageActive !== undefined) fabState.pageActive = Boolean(next.pageActive);
      if (next.displayMode !== undefined) fabState.displayMode = next.displayMode;
      renderFab();
    },
    showToast,
    showSelectionPill,
    openSelectionCard,
    dismissSelection,
    hasActiveSelectionUi: () => Boolean(activeUiEl),
    isPinned: () => Boolean(activeCardState?.pinned),
    isEventInside(e) {
      if (!shadowHost) return false;
      return e.target === shadowHost || (typeof e.composedPath === 'function' && e.composedPath().includes(shadowHost));
    },
    getDebugState() {
      return {
        hostMounted: Boolean(shadowHost && shadowHost.isConnected),
        fabVisible: Boolean(fabDockEl && fabDockEl.isConnected),
        fabTopPct: fabState.topPct,
        fabActive: Boolean(fabState.pageActive),
        fabMode: fabState.displayMode,
        hasPill: Boolean(activeUiEl && activeUiEl.classList.contains('pill')),
        hasCard: Boolean(activeUiEl && activeUiEl.classList.contains('card')),
        hasSkeleton: Boolean(activeCardState?.hasSkeleton),
        pinned: Boolean(activeCardState?.pinned),
        hasToast: Boolean(toastEl && toastEl.isConnected),
        cardLeft: activeUiEl && activeUiEl.classList.contains('card') ? parseFloat(activeUiEl.style.left) || 0 : null,
        cardTop: activeUiEl && activeUiEl.classList.contains('card') ? parseFloat(activeUiEl.style.top) || 0 : null,
      };
    },
  };
})();
