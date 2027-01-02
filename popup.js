(() => {
  'use strict';

  const tabTranslate = document.getElementById('tab-translate');
  const tabQuick = document.getElementById('tab-quick');
  const tabVocab = document.getElementById('tab-vocab');
  const tabs = [tabTranslate, tabQuick, tabVocab];
  const tabIndicator = document.getElementById('tab-indicator');

  const panelTranslate = document.getElementById('panel-translate');
  const panelQuick = document.getElementById('panel-quick');
  const panelVocab = document.getElementById('panel-vocab');

  const btnTogglePage = document.getElementById('btn-toggle-page');
  const pageMsg = document.getElementById('page-msg');
  const selectTargetLang = document.getElementById('select-target-lang');
  const selectMode = document.getElementById('select-mode');
  const selectBlockStyle = document.getElementById('select-block-style');
  const stylePreview = document.getElementById('style-preview');
  const rowAutoSite = document.getElementById('row-auto-site');
  const autoSiteLabel = document.getElementById('auto-site-label');
  const toggleAutoSite = document.getElementById('toggle-auto-site');
  const toggleFab = document.getElementById('toggle-fab');
  const toggleInputTranslate = document.getElementById('toggle-input-translate');
  const toggleSelection = document.getElementById('toggle-selection');
  const toggleHover = document.getElementById('toggle-hover');
  const toggleMask = document.getElementById('toggle-mask');
  const toggleMyMemory = document.getElementById('toggle-mymemory');

  const quickSrcLang = document.getElementById('quick-src-lang');
  const btnSwapLang = document.getElementById('btn-swap-lang');
  const quickDstLang = document.getElementById('quick-dst-lang');
  const quickInput = document.getElementById('quick-input');
  const btnQuickClear = document.getElementById('btn-quick-clear');
  const quickCount = document.getElementById('quick-count');
  const btnQuickTranslate = document.getElementById('btn-quick-translate');
  const quickError = document.getElementById('quick-error');
  const quickLoading = document.getElementById('quick-loading');
  const quickResult = document.getElementById('quick-result');
  const quickResMeta = document.getElementById('quick-res-meta');
  const quickResPhonetic = document.getElementById('quick-res-phonetic');
  const quickResText = document.getElementById('quick-res-text');
  const quickResDict = document.getElementById('quick-res-dict');
  const btnQuickSpeak = document.getElementById('btn-quick-speak');
  const btnQuickCopy = document.getElementById('btn-quick-copy');
  const btnQuickSave = document.getElementById('btn-quick-save');

  const vocabCount = document.getElementById('vocab-count');
  const streakCount = document.getElementById('streak-count');
  const masteredCount = document.getElementById('mastered-count');
  const totalVocabStats = document.getElementById('total-vocab-stats');
  const vocabBrowseView = document.getElementById('vocab-browse-view');
  const vocabSearch = document.getElementById('vocab-search');
  const btnFlashcard = document.getElementById('btn-flashcard');
  const vocabListEl = document.getElementById('vocab-list');
  const vocabEmpty = document.getElementById('vocab-empty');
  const btnExportCsv = document.getElementById('btn-export-csv');
  const btnClearVocab = document.getElementById('btn-clear-vocab');

  const flashcardBox = document.getElementById('flashcard-box');
  const fcProgress = document.getElementById('fc-progress');
  const fcBoxBadge = document.getElementById('fc-box-badge');
  const fcProgressBar = document.getElementById('fc-progress-bar');
  const btnFcExit = document.getElementById('btn-fc-exit');
  const btnFcSpeak = document.getElementById('btn-fc-speak');
  const fcCard = document.getElementById('fc-card');
  const fcFrontLbl = document.getElementById('fc-front-lbl');
  const fcFrontMain = document.getElementById('fc-front-main');
  const fcFrontSub = document.getElementById('fc-front-sub');
  const fcBackLbl = document.getElementById('fc-back-lbl');
  const fcBackMain = document.getElementById('fc-back-main');
  const fcBackSub = document.getElementById('fc-back-sub');
  const btnFcForgot = document.getElementById('btn-fc-forgot');
  const btnFcAgain = document.getElementById('btn-fc-again');
  const btnFcKnown = document.getElementById('btn-fc-known');

  const MAX_VOCAB_ITEMS = 300;
  const BOX_LABELS = ['Mới', 'Đang học', 'Khá quen', 'Thuộc'];
  const DEFAULT_STATS = { streak: 0, lastReviewDate: '', todayReviewed: 0 };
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

  let currentVocab = [];
  let studyStats = { ...DEFAULT_STATS };
  let autoTranslateDomains = [];
  let currentHost = '';
  let confirmingClear = false;
  let confirmClearTimer = null;
  let lastQuickState = null;

  let fcQueue = [];
  let fcFlipped = false;
  let fcTotal = 0;
  let fcDone = 0;

  function normalizeHost(raw) {
    return String(raw || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '').trim();
  }

  function mapSpeechLang(rawLang) {
    const k = String(rawLang || '').trim().toLowerCase();
    return SPEECH_LANG_MAP[k] || SPEECH_LANG_MAP[k.split('-')[0]] || 'en-US';
  }

  function getBox(item) {
    const n = Number(item?.box);
    if (!Number.isFinite(n)) return 0;
    return Math.min(3, Math.max(0, Math.round(n)));
  }

  function localDateStr(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function yesterdayDateStr() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return localDateStr(d);
  }

  function normalizeStats(raw) {
    const last = typeof raw?.lastReviewDate === 'string' ? raw.lastReviewDate : '';
    const today = localDateStr();
    const yest = yesterdayDateStr();
    const isFresh = last === today || last === yest;
    return {
      streak: isFresh ? Math.max(0, Number(raw?.streak) || 0) : 0,
      lastReviewDate: last,
      todayReviewed: last === today ? Math.max(0, Number(raw?.todayReviewed) || 0) : 0,
    };
  }

  async function safeStorageSet(patch, errorMsg = 'Không thể lưu thay đổi (có thể bộ nhớ đã đầy).') {
    try {
      await chrome.storage.local.set(patch);
      return true;
    } catch {
      if (pageMsg && !panelTranslate.classList.contains('hidden')) pageMsg.textContent = errorMsg;
      else if (quickError && !panelQuick.classList.contains('hidden')) quickError.textContent = errorMsg;
      else if (vocabEmpty) {
        vocabEmpty.classList.remove('hidden');
        vocabEmpty.textContent = errorMsg;
      }
      return false;
    }
  }

  function renderStats() {
    if (streakCount) streakCount.textContent = String(studyStats.streak);
    const mastered = currentVocab.filter((i) => getBox(i) >= 3).length;
    if (masteredCount) masteredCount.textContent = String(mastered);
    if (totalVocabStats) totalVocabStats.textContent = String(currentVocab.length);
  }

  async function recordStudyActivity() {
    const today = localDateStr();
    const yest = yesterdayDateStr();
    const next = { ...studyStats };
    if (next.lastReviewDate === today) {
      next.streak = Math.max(1, next.streak);
      next.todayReviewed += 1;
    } else if (next.lastReviewDate === yest) {
      next.streak = next.streak + 1;
      next.todayReviewed = 1;
      next.lastReviewDate = today;
    } else {
      next.streak = 1;
      next.todayReviewed = 1;
      next.lastReviewDate = today;
    }
    studyStats = next;
    renderStats();
    await safeStorageSet({ studyStats: next });
  }

  function updateStylePreview(style) {
    const safe = ['border', 'soft', 'underline', 'wavy', 'blur'].includes(style) ? style : 'border';
    if (stylePreview) stylePreview.dataset.style = safe;
  }

  function updateQuickClearState() {
    const hasText = quickInput.value.length > 0;
    btnQuickClear.classList.toggle('hidden', !hasText);
    quickCount.textContent = `${quickInput.value.length}/1500`;
  }

  function resetClearConfirm() {
    confirmingClear = false;
    if (confirmClearTimer) {
      clearTimeout(confirmClearTimer);
      confirmClearTimer = null;
    }
    btnClearVocab.textContent = 'Xóa hết';
  }

  function switchTab(name, focusTab = false) {
    const map = { translate: tabTranslate, quick: tabQuick, vocab: tabVocab };
    const panels = { translate: panelTranslate, quick: panelQuick, vocab: panelVocab };
    const indexMap = { translate: 0, quick: 1, vocab: 2 };
    const idx = indexMap[name] ?? 0;
    if (tabIndicator) {
      tabIndicator.style.transform = `translateX(${idx * 100}%)`;
    }
    for (const key of Object.keys(map)) {
      const isAct = key === name;
      map[key].classList.toggle('active', isAct);
      map[key].setAttribute('aria-selected', String(isAct));
      panels[key].classList.toggle('hidden', !isAct);
      if (isAct && focusTab) map[key].focus();
    }
    if (name !== 'vocab') {
      resetClearConfirm();
      exitFlashcard();
    }
  }

  function renderPageButton(active) {
    btnTogglePage.classList.toggle('active', Boolean(active));
    btnTogglePage.textContent = active ? 'Tắt dịch trang (Alt + T)' : 'Dịch trang này (Alt + T)';
  }

  function speak(word, lang = 'en-US', rate = 0.95) {
    if (!window.speechSynthesis || !word) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = lang || 'en-US';
    u.rate = rate;
    window.speechSynthesis.speak(u);
  }

  function renderVocab(list) {
    currentVocab = Array.isArray(list)
      ? list.filter((i) => i && typeof i === 'object' && typeof i.word === 'string' && i.word.trim())
      : [];
    vocabCount.textContent = String(currentVocab.length);
    btnFlashcard.disabled = currentVocab.length === 0;
    vocabListEl.replaceChildren();
    renderStats();
    if (currentVocab.length === 0) resetClearConfirm();

    const q = (vocabSearch?.value || '').trim().toLowerCase();
    const filtered = q
      ? currentVocab.filter(
          (i) =>
            String(i.word || '').toLowerCase().includes(q) ||
            String(i.meaning || '').toLowerCase().includes(q)
        )
      : currentVocab;

    vocabEmpty.classList.toggle('hidden', filtered.length > 0);
    if (filtered.length === 0) {
      vocabEmpty.textContent = q
        ? 'Không tìm thấy từ khớp với từ khóa.'
        : 'Chưa có từ nào (tối đa 300 từ). Bôi đen từ rồi bấm "Lưu".';
    }

    const frag = document.createDocumentFragment();
    filtered.forEach((item) => {
      const box = getBox(item);
      const li = document.createElement('li');
      li.className = 'vocab-item';

      const textBox = document.createElement('div');
      textBox.className = 'vocab-text';
      const wRow = document.createElement('div');
      wRow.className = 'vocab-word-row';
      const w = document.createElement('span');
      w.className = 'vocab-word';
      w.textContent = item.word;
      wRow.appendChild(w);
      if (item.phonetic) {
        const ph = document.createElement('span');
        ph.className = 'vocab-ph';
        ph.textContent = `/${String(item.phonetic).replace(/^\/|\/$/g, '')}/`;
        wRow.appendChild(ph);
      }
      const badge = document.createElement('span');
      badge.className = `srs-badge box-${box}`;
      badge.textContent = BOX_LABELS[box];
      wRow.appendChild(badge);

      const m = document.createElement('div');
      m.className = 'vocab-meaning';
      m.textContent = item.meaning;
      textBox.append(wRow, m);

      const acts = document.createElement('div');
      acts.className = 'vocab-actions';
      const btnSpeak = document.createElement('button');
      btnSpeak.type = 'button';
      btnSpeak.className = 'icon-btn';
      btnSpeak.textContent = 'Nghe';
      btnSpeak.addEventListener('click', () => speak(item.word, item.lang));

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'icon-btn vocab-del';
      btnDel.textContent = '×';
      btnDel.setAttribute('aria-label', `Xóa ${item.word}`);
      btnDel.title = 'Xóa từ';
      btnDel.addEventListener('click', async () => {
        const targetWord = String(item.word || '').toLowerCase();
        const latest = await chrome.storage.local.get({ vocabList: [] });
        const fresh = Array.isArray(latest.vocabList) ? latest.vocabList : [];
        const next = fresh.filter((entry) => entry && typeof entry === 'object' && String(entry.word || '').toLowerCase() !== targetWord);
        if (await safeStorageSet({ vocabList: next })) renderVocab(next);
      });

      acts.append(btnSpeak, btnDel);
      li.append(textBox, acts);
      frag.appendChild(li);
    });
    vocabListEl.appendChild(frag);
  }

  function renderFlashcard() {
    const pct = fcTotal > 0 ? Math.min(100, Math.round((fcDone / fcTotal) * 100)) : 0;
    if (fcProgressBar) fcProgressBar.style.width = `${pct}%`;

    if (fcQueue.length === 0) {
      fcProgress.textContent = `Hoàn thành ${fcTotal}/${fcTotal}`;
      fcBoxBadge.className = 'srs-badge box-3';
      fcBoxBadge.textContent = 'Xong';
      fcCard.classList.remove('is-flipped');
      fcCard.setAttribute('aria-pressed', 'false');
      fcFrontLbl.textContent = 'ĐÃ ÔN XONG';
      fcFrontMain.textContent = 'Tuyệt vời!';
      fcFrontSub.textContent = `Chuỗi học ${studyStats.streak} ngày · Đã ôn xong bộ thẻ.`;
      fcBackLbl.textContent = '';
      fcBackMain.textContent = '';
      fcBackSub.textContent = '';
      btnFcForgot.disabled = true;
      btnFcAgain.disabled = true;
      btnFcKnown.disabled = true;
      btnFcSpeak.disabled = true;
      fcCard.disabled = true;
      return;
    }

    const item = fcQueue[0];
    const box = getBox(item);
    fcCard.disabled = false;
    btnFcForgot.disabled = false;
    btnFcAgain.disabled = false;
    btnFcKnown.disabled = false;
    btnFcSpeak.disabled = false;
    fcProgress.textContent = `${Math.min(fcTotal, fcDone + 1)} / ${fcTotal}`;
    fcBoxBadge.className = `srs-badge box-${box}`;
    fcBoxBadge.textContent = BOX_LABELS[box];

    fcFrontLbl.textContent = 'MẶT TRƯỚC · Bấm để lật';
    fcFrontMain.textContent = item.word || '';
    fcFrontSub.textContent = item.phonetic ? `/${String(item.phonetic).replace(/^\/|\/$/g, '')}/` : '';

    fcBackLbl.textContent = 'NGHĨA · Bấm để lật lại';
    fcBackMain.textContent = item.meaning || '';
    fcBackSub.textContent = item.word || '';

    fcCard.classList.toggle('is-flipped', fcFlipped);
    fcCard.setAttribute('aria-pressed', String(fcFlipped));
  }

  async function updateCardBox(wordKey, nextBox) {
    const safeBox = Math.min(3, Math.max(0, nextBox));
    const updated = currentVocab.map((entry) =>
      String(entry?.word || '').toLowerCase() === wordKey
        ? { ...entry, box: safeBox }
        : entry
    );
    if (await safeStorageSet({ vocabList: updated })) {
      currentVocab = updated;
      renderVocab(updated);
    }
    return safeBox;
  }

  async function handleRecall(grade) {
    if (fcQueue.length === 0) return;
    const cur = fcQueue.shift();
    const curBox = getBox(cur);
    const wordKey = String(cur.word || '').toLowerCase();

    let nextBox = curBox;
    if (grade === 'forgot') {
      nextBox = 0;
      fcQueue.push({ ...cur, box: nextBox });
    } else if (grade === 'again') {
      nextBox = curBox === 0 ? 1 : Math.max(1, curBox - 1);
      fcQueue.push({ ...cur, box: nextBox });
    } else {
      nextBox = Math.min(3, curBox + 1);
      fcDone += 1;
    }

    await updateCardBox(wordKey, nextBox);
    await recordStudyActivity();
    fcFlipped = false;
    renderFlashcard();
  }

  function startFlashcard() {
    if (currentVocab.length === 0) return;
    // Prioritize lower SRS boxes first so weak words show up sooner
    fcQueue = currentVocab.slice().sort((a, b) => getBox(a) - getBox(b));
    fcTotal = fcQueue.length;
    fcDone = 0;
    fcFlipped = false;
    vocabBrowseView.classList.add('hidden');
    flashcardBox.classList.remove('hidden');
    renderFlashcard();
  }

  function exitFlashcard() {
    if (!flashcardBox || flashcardBox.classList.contains('hidden')) return;
    flashcardBox.classList.add('hidden');
    vocabBrowseView.classList.remove('hidden');
  }

  async function runQuickTranslate() {
    const raw = (quickInput.value || '').trim();
    quickError.textContent = '';
    if (!raw) {
      quickError.textContent = 'Nhập nội dung cần dịch trước.';
      return;
    }
    btnQuickTranslate.disabled = true;
    btnQuickTranslate.textContent = 'Đang dịch...';
    quickResult.classList.add('hidden');
    quickLoading.classList.remove('hidden');
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'TRANSLATE_TEXT',
        text: raw,
        sourceLang: quickSrcLang.value,
        targetLang: quickDstLang.value,
        detailed: true,
        maskPii: toggleMask.checked,
        allowMyMemory: toggleMyMemory.checked,
      });
      if (!res || !res.ok) {
        throw new Error(res?.error || 'Không dịch được lúc này.');
      }
      const srcCode = (res.srcLang || quickSrcLang.value).toUpperCase();
      const dstCode = quickDstLang.value.toUpperCase();
      quickResMeta.textContent = `${srcCode} → ${dstCode}`;
      const phonetic = String(res.phonetic || '').trim();
      quickResPhonetic.textContent = phonetic ? `/${phonetic.replace(/^\/|\/$/g, '')}/` : '';
      quickResPhonetic.classList.toggle('hidden', !phonetic);
      quickResText.textContent = res.translated || 'Không có bản dịch.';

      quickResDict.replaceChildren();
      const dict = Array.isArray(res.dict) ? res.dict : [];
      if (dict.length > 0 && raw.length <= 80) {
        for (const group of dict) {
          const row = document.createElement('div');
          row.className = 'dict-row';
          if (group.pos) {
            const pos = document.createElement('span');
            pos.className = 'dict-chip';
            pos.textContent = group.pos;
            row.appendChild(pos);
          }
          const terms = document.createElement('span');
          terms.textContent = (group.terms || []).join(', ');
          row.appendChild(terms);
          quickResDict.appendChild(row);
        }
        quickResDict.classList.remove('hidden');
      } else {
        quickResDict.classList.add('hidden');
      }

      lastQuickState = {
        word: raw,
        translated: res.translated || '',
        phonetic,
        lang: mapSpeechLang(res.srcLang || (quickSrcLang.value === 'auto' ? 'en' : quickSrcLang.value)),
      };
      btnQuickCopy.textContent = 'Chép';
      btnQuickSave.textContent = 'Lưu sổ từ';
      btnQuickSave.disabled = !lastQuickState.translated;
      quickResult.classList.remove('hidden');
    } catch (err) {
      quickError.textContent = err?.message || 'Không dịch được lúc này.';
      quickResult.classList.add('hidden');
    } finally {
      quickLoading.classList.add('hidden');
      btnQuickTranslate.disabled = false;
      btnQuickTranslate.textContent = 'Dịch';
    }
  }

  tabs.forEach((t, idx) => {
    t.addEventListener('click', () => switchTab(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = tabs[(idx + 1) % tabs.length];
        switchTab(next.dataset.tab, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
        switchTab(prev.dataset.tab, true);
      }
    });
  });

  btnTogglePage.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return;
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_PAGE_TRANSLATE' });
      pageMsg.textContent = '';
      renderPageButton(Boolean(res?.active));
    } catch {
      pageMsg.textContent = 'Hãy bấm F5 tải lại trang web này rồi bấm lại.';
    }
  });

  selectTargetLang.addEventListener('change', async () => {
    const lang = selectTargetLang.value;
    await safeStorageSet({ targetLang: lang });
    if (quickDstLang) quickDstLang.value = lang;
  });

  selectMode.addEventListener('change', async () => {
    await safeStorageSet({ displayMode: selectMode.value });
  });

  selectBlockStyle.addEventListener('change', async () => {
    const style = selectBlockStyle.value;
    updateStylePreview(style);
    await safeStorageSet({ blockStyle: style });
  });

  toggleAutoSite.addEventListener('change', async () => {
    if (!currentHost) return;
    const latest = await chrome.storage.local.get({ autoTranslateDomains: [] });
    const list = Array.isArray(latest.autoTranslateDomains)
      ? latest.autoTranslateDomains.map(normalizeHost).filter(Boolean)
      : [];
    const next = toggleAutoSite.checked
      ? Array.from(new Set([currentHost, ...list])).slice(0, 100)
      : list.filter((d) => d !== currentHost);
    if (await safeStorageSet({ autoTranslateDomains: next })) {
      autoTranslateDomains = next;
      pageMsg.textContent = toggleAutoSite.checked
        ? `Sẽ tự dịch mỗi khi bạn mở ${currentHost}.`
        : `Đã tắt tự dịch cho ${currentHost}.`;
    }
  });

  toggleFab.addEventListener('change', async () => {
    await safeStorageSet({ fabEnabled: toggleFab.checked });
  });

  toggleInputTranslate.addEventListener('change', async () => {
    await safeStorageSet({ inputTranslateEnabled: toggleInputTranslate.checked });
  });

  toggleSelection.addEventListener('change', async () => {
    await safeStorageSet({ selectionEnabled: toggleSelection.checked });
  });

  toggleHover.addEventListener('change', async () => {
    await safeStorageSet({ hoverTranslateEnabled: toggleHover.checked });
  });

  toggleMask.addEventListener('change', async () => {
    await safeStorageSet({ maskPii: toggleMask.checked });
  });

  toggleMyMemory.addEventListener('change', async () => {
    await safeStorageSet({ allowMyMemory: toggleMyMemory.checked });
  });

  quickInput.addEventListener('input', updateQuickClearState);

  btnQuickClear.addEventListener('click', () => {
    quickInput.value = '';
    quickError.textContent = '';
    quickResult.classList.add('hidden');
    quickLoading.classList.add('hidden');
    updateQuickClearState();
    quickInput.focus();
  });

  quickInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runQuickTranslate();
    }
  });

  btnQuickTranslate.addEventListener('click', runQuickTranslate);

  btnSwapLang.addEventListener('click', () => {
    const prevSrc = quickSrcLang.value;
    const prevDst = quickDstLang.value;
    if (prevSrc === 'auto') {
      quickSrcLang.value = prevDst;
      quickDstLang.value = prevDst === 'vi' ? 'en' : 'vi';
    } else {
      quickSrcLang.value = prevDst;
      quickDstLang.value = prevSrc;
    }
  });

  btnQuickSpeak.addEventListener('click', () => {
    if (lastQuickState) speak(lastQuickState.word, lastQuickState.lang);
  });

  btnQuickCopy.addEventListener('click', async () => {
    if (!lastQuickState?.translated) return;
    try {
      await navigator.clipboard.writeText(lastQuickState.translated);
      btnQuickCopy.textContent = 'Đã chép ✓';
    } catch {
      btnQuickCopy.textContent = 'Lỗi';
    }
  });

  btnQuickSave.addEventListener('click', async () => {
    if (!lastQuickState?.word || !lastQuickState?.translated) return;
    const res = await chrome.storage.local.get({ vocabList: [] });
    const list = Array.isArray(res.vocabList) ? res.vocabList : [];
    const exists = list.some(
      (i) => String(i.word || '').toLowerCase() === lastQuickState.word.toLowerCase()
    );
    if (exists) {
      btnQuickSave.textContent = 'Đã có';
      btnQuickSave.disabled = true;
      return;
    }
    if (list.length >= MAX_VOCAB_ITEMS) {
      btnQuickSave.textContent = 'Đầy 300 từ';
      return;
    }
    list.unshift({
      word: lastQuickState.word.slice(0, 120),
      meaning: lastQuickState.translated.slice(0, 240),
      phonetic: lastQuickState.phonetic.slice(0, 100),
      lang: lastQuickState.lang,
      savedAt: localDateStr(),
      box: 0,
    });
    if (await safeStorageSet({ vocabList: list })) {
      renderVocab(list);
      btnQuickSave.textContent = 'Đã lưu ✓';
      btnQuickSave.disabled = true;
    }
  });

  vocabSearch.addEventListener('input', () => renderVocab(currentVocab));
  btnFlashcard.addEventListener('click', startFlashcard);
  btnFcExit.addEventListener('click', exitFlashcard);

  fcCard.addEventListener('click', () => {
    if (fcQueue.length === 0) return;
    fcFlipped = !fcFlipped;
    renderFlashcard();
  });

  btnFcSpeak.addEventListener('click', () => {
    if (fcQueue[0]) speak(fcQueue[0].word, fcQueue[0].lang);
  });

  btnFcForgot.addEventListener('click', () => handleRecall('forgot'));
  btnFcAgain.addEventListener('click', () => handleRecall('again'));
  btnFcKnown.addEventListener('click', () => handleRecall('known'));

  btnExportCsv.addEventListener('click', () => {
    if (currentVocab.length === 0) return;
    const escapeCsv = (s) => {
      let raw = String(s || '');
      if (/^(?:[\t\r\n]|[ ]*[=+\-@])/.test(raw)) raw = `'${raw}`;
      return `"${raw.replace(/"/g, '""')}"`;
    };
    const rows = [
      'Word,Phonetic,Meaning,Box,Date',
      ...currentVocab.map(
        (i) =>
          `${escapeCsv(i.word)},${escapeCsv(i.phonetic || '')},${escapeCsv(i.meaning)},${getBox(i)},${escapeCsv(i.savedAt)}`
      ),
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'so-tu-vung.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  });

  btnClearVocab.addEventListener('click', async () => {
    if (currentVocab.length === 0) return;
    if (!confirmingClear) {
      confirmingClear = true;
      btnClearVocab.textContent = `Xác nhận xóa (${currentVocab.length})?`;
      if (confirmClearTimer) clearTimeout(confirmClearTimer);
      confirmClearTimer = setTimeout(resetClearConfirm, 4000);
      return;
    }
    resetClearConfirm();
    if (await safeStorageSet({ vocabList: [] })) renderVocab([]);
  });

  chrome.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (changes.vocabList) renderVocab(changes.vocabList.newValue);
    if (changes.studyStats) {
      studyStats = normalizeStats(changes.studyStats.newValue);
      renderStats();
    }
    if (changes.autoTranslateDomains) {
      autoTranslateDomains = Array.isArray(changes.autoTranslateDomains.newValue)
        ? changes.autoTranslateDomains.newValue.map(normalizeHost).filter(Boolean)
        : [];
      if (currentHost) toggleAutoSite.checked = autoTranslateDomains.includes(currentHost);
    }
  });

  (async () => {
    const res = await chrome.storage.local.get({
      targetLang: 'vi',
      displayMode: 'bilingual',
      blockStyle: 'border',
      fabEnabled: true,
      inputTranslateEnabled: true,
      selectionEnabled: true,
      hoverTranslateEnabled: true,
      maskPii: true,
      allowMyMemory: false,
      autoTranslateDomains: [],
      vocabList: [],
      studyStats: DEFAULT_STATS,
    });
    selectTargetLang.value = res.targetLang || 'vi';
    quickDstLang.value = res.targetLang || 'vi';
    selectMode.value = res.displayMode || 'bilingual';
    selectBlockStyle.value = res.blockStyle || 'border';
    updateStylePreview(selectBlockStyle.value);
    toggleFab.checked = Boolean(res.fabEnabled);
    toggleInputTranslate.checked = Boolean(res.inputTranslateEnabled);
    toggleSelection.checked = Boolean(res.selectionEnabled);
    toggleHover.checked = Boolean(res.hoverTranslateEnabled);
    toggleMask.checked = Boolean(res.maskPii);
    toggleMyMemory.checked = Boolean(res.allowMyMemory);
    autoTranslateDomains = Array.isArray(res.autoTranslateDomains)
      ? res.autoTranslateDomains.map(normalizeHost).filter(Boolean)
      : [];
    studyStats = normalizeStats(res.studyStats);
    renderVocab(res.vocabList);
    updateQuickClearState();

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id || !/^https?:/.test(tab.url || '')) {
        pageMsg.textContent = 'Mở một trang web (http/https) để dịch.';
        btnTogglePage.disabled = true;
        rowAutoSite.classList.add('hidden');
        return;
      }
      currentHost = normalizeHost(new URL(tab.url).hostname);
      if (currentHost) {
        autoSiteLabel.textContent = `Tự dịch mỗi khi mở ${currentHost}`;
        toggleAutoSite.disabled = false;
        toggleAutoSite.checked = autoTranslateDomains.includes(currentHost);
      }
      const status = await chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_STATUS' });
      renderPageButton(Boolean(status?.active));
    } catch {
      pageMsg.textContent = 'Bấm F5 nếu bạn vừa cập nhật tiện ích.';
    } finally {
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('bst-ready')));
    }
  })();
})();
