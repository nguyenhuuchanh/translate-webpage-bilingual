(() => {
  'use strict';

  const tabTranslate = document.getElementById('tab-translate');
  const tabVocab = document.getElementById('tab-vocab');
  const panelTranslate = document.getElementById('panel-translate');
  const panelVocab = document.getElementById('panel-vocab');
  const btnTogglePage = document.getElementById('btn-toggle-page');
  const pageMsg = document.getElementById('page-msg');
  const selectMode = document.getElementById('select-mode');
  const toggleSelection = document.getElementById('toggle-selection');
  const toggleMask = document.getElementById('toggle-mask');
  const toggleMyMemory = document.getElementById('toggle-mymemory');
  const vocabCount = document.getElementById('vocab-count');
  const vocabListEl = document.getElementById('vocab-list');
  const vocabEmpty = document.getElementById('vocab-empty');
  const btnExportCsv = document.getElementById('btn-export-csv');
  const btnClearVocab = document.getElementById('btn-clear-vocab');

  let currentVocab = [];
  let confirmingClear = false;
  let confirmClearTimer = null;

  function resetClearConfirm() {
    confirmingClear = false;
    if (confirmClearTimer) {
      clearTimeout(confirmClearTimer);
      confirmClearTimer = null;
    }
    btnClearVocab.textContent = 'Xóa hết';
  }

  function switchTab(name) {
    const isTranslate = name === 'translate';
    tabTranslate.classList.toggle('active', isTranslate);
    tabVocab.classList.toggle('active', !isTranslate);
    panelTranslate.classList.toggle('hidden', !isTranslate);
    panelVocab.classList.toggle('hidden', isTranslate);
    if (isTranslate) resetClearConfirm();
  }

  function renderPageButton(active) {
    btnTogglePage.classList.toggle('active', Boolean(active));
    btnTogglePage.textContent = active ? 'Tắt dịch trang (Alt + T)' : 'Dịch trang này (Alt + T)';
  }

  function speak(word, lang = 'en-US') {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = lang || 'en-US';
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }

  function renderVocab(list) {
    currentVocab = Array.isArray(list) ? list : [];
    vocabCount.textContent = String(currentVocab.length);
    vocabListEl.replaceChildren();
    vocabEmpty.classList.toggle('hidden', currentVocab.length > 0);
    if (currentVocab.length === 0) resetClearConfirm();

    const frag = document.createDocumentFragment();
    currentVocab.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'vocab-item';

      const box = document.createElement('div');
      const w = document.createElement('div');
      w.className = 'vocab-word';
      w.textContent = item.word;
      const m = document.createElement('div');
      m.className = 'vocab-meaning';
      m.textContent = item.meaning;
      box.append(w, m);

      const acts = document.createElement('div');
      acts.className = 'vocab-actions';
      const btnSpeak = document.createElement('button');
      btnSpeak.type = 'button';
      btnSpeak.className = 'icon-btn';
      btnSpeak.textContent = 'Nghe';
      btnSpeak.addEventListener('click', () => speak(item.word, item.lang));

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'icon-btn';
      btnDel.textContent = '×';
      btnDel.addEventListener('click', async () => {
        const targetWord = String(item.word || '').toLowerCase();
        const latest = await chrome.storage.local.get({ vocabList: [] });
        const fresh = Array.isArray(latest.vocabList) ? latest.vocabList : [];
        const next = fresh.filter((entry) => String(entry?.word || '').toLowerCase() !== targetWord);
        await chrome.storage.local.set({ vocabList: next });
        renderVocab(next);
      });

      acts.append(btnSpeak, btnDel);
      li.append(box, acts);
      frag.appendChild(li);
    });
    vocabListEl.appendChild(frag);
  }

  tabTranslate.addEventListener('click', () => switchTab('translate'));
  tabVocab.addEventListener('click', () => switchTab('vocab'));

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

  selectMode.addEventListener('change', async () => {
    await chrome.storage.local.set({ displayMode: selectMode.value });
  });

  toggleSelection.addEventListener('change', async () => {
    await chrome.storage.local.set({ selectionEnabled: toggleSelection.checked });
  });

  toggleMask.addEventListener('change', async () => {
    await chrome.storage.local.set({ maskPii: toggleMask.checked });
  });

  if (toggleMyMemory) {
    toggleMyMemory.addEventListener('change', async () => {
      await chrome.storage.local.set({ allowMyMemory: toggleMyMemory.checked });
    });
  }

  btnExportCsv.addEventListener('click', () => {
    if (currentVocab.length === 0) return;
    const escapeCsv = (s) => {
      let raw = String(s || '');
      if (/^[=+\-@\t\r]/.test(raw)) raw = `'${raw}`;
      return `"${raw.replace(/"/g, '""')}"`;
    };
    const rows = [
      'Word,Meaning,Date',
      ...currentVocab.map((i) => `${escapeCsv(i.word)},${escapeCsv(i.meaning)},${escapeCsv(i.savedAt)}`),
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
    await chrome.storage.local.set({ vocabList: [] });
    renderVocab([]);
  });

  chrome.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (changes.vocabList) {
      renderVocab(changes.vocabList.newValue);
    }
  });

  (async () => {
    const res = await chrome.storage.local.get({
      displayMode: 'bilingual',
      selectionEnabled: true,
      maskPii: true,
      allowMyMemory: false,
      vocabList: [],
    });
    selectMode.value = res.displayMode;
    toggleSelection.checked = Boolean(res.selectionEnabled);
    toggleMask.checked = Boolean(res.maskPii);
    if (toggleMyMemory) toggleMyMemory.checked = Boolean(res.allowMyMemory);
    renderVocab(res.vocabList);

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id || !/^https?:/.test(tab.url || '')) {
        pageMsg.textContent = 'Mở một trang web (http/https) để dịch.';
        btnTogglePage.disabled = true;
        return;
      }
      const status = await chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_STATUS' });
      renderPageButton(Boolean(status?.active));
    } catch {
      pageMsg.textContent = 'Bấm F5 nếu bạn vừa cập nhật tiện ích.';
    }
  })();
})();
