(function () {
  'use strict';

  const ListingsLib = globalThis.ListingsLib;
  const STORAGE_DRAFT = 'draft';
  const STORAGE_SETTINGS = 'settings';
  const MAX_VISIBLE_MATCHES = 6;

  const state = {
    draft: { title: '', description: '' },
    settings: Object.assign({}, ListingsLib.DEFAULT_SETTINGS),
    report: null
  };

  let inputTimer = null;

  const hasChromeStorage = Boolean(
    globalThis.chrome && chrome.storage && chrome.storage.local
  );

  function byId(identifier) {
    return document.getElementById(identifier);
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function padTwo(value) {
    return String(value).padStart(2, '0');
  }

  function todayKey() {
    const now = new Date();
    return now.getFullYear() + '-' + padTwo(now.getMonth() + 1) + '-' +
      padTwo(now.getDate());
  }

  function setNote(node, message, isError) {
    node.textContent = message;
    node.classList.toggle('status-note--error', Boolean(isError));
    node.hidden = !message;
  }

  function notifyBackground() {
    if (!globalThis.chrome || !chrome.runtime || !chrome.runtime.sendMessage) return;
    try {
      chrome.runtime.sendMessage({ type: 'refresh-badge' }, function () {
        void chrome.runtime.lastError;
      });
    } catch (error) {
      return;
    }
  }

  async function writeStorage(values) {
    if (!hasChromeStorage) return true;
    try {
      await chrome.storage.local.set(values);
      notifyBackground();
      return true;
    } catch (error) {
      setNote(byId('input-note'), 'Gagal menyimpan data lokal: ' + error.message, true);
      return false;
    }
  }

  async function loadState() {
    if (!hasChromeStorage) return;
    try {
      const data = await chrome.storage.local.get([STORAGE_DRAFT, STORAGE_SETTINGS]);
      const draft = data[STORAGE_DRAFT] && typeof data[STORAGE_DRAFT] === 'object'
        ? data[STORAGE_DRAFT]
        : {};
      state.draft = {
        title: typeof draft.title === 'string' ? draft.title : '',
        description: typeof draft.description === 'string' ? draft.description : ''
      };
      state.settings = ListingsLib.normalizeSettings(data[STORAGE_SETTINGS]);
    } catch (error) {
      setNote(byId('input-note'), 'Gagal membaca data lokal: ' + error.message, true);
    }
  }

  function currentInput() {
    return {
      title: byId('title-input').value,
      description: byId('description-input').value
    };
  }

  function renderTitleCount() {
    const input = byId('title-input');
    const node = byId('title-count');
    const length = input.value.length;
    const limit = state.settings.titleLimit;
    node.textContent = length + ' / ' + limit + ' karakter';
    node.classList.toggle('panel__meta--ember', length > limit);
  }

  function renderSettings() {
    byId('title-limit').value = String(state.settings.titleLimit);
  }

  function renderVerdict() {
    const verdict = byId('verdict');
    const report = state.report;
    verdict.classList.remove('verdict--ok', 'verdict--ember', 'verdict--signal');

    if (!report) {
      verdict.classList.add('verdict--signal');
      byId('verdict-title').textContent = '0/100';
      byId('verdict-note').textContent =
        'Tempel judul atau deskripsi, lalu periksa.';
      return;
    }

    let tone = 'signal';
    if (report.riskLevel === 'aman') {
      tone = 'ok';
    } else if (report.riskLevel === 'berisiko') {
      tone = 'ember';
    }
    verdict.classList.add('verdict--' + tone);
    byId('verdict-title').textContent = report.riskScore + '/100';

    if (report.findings.length === 0) {
      byId('verdict-note').textContent =
        'Tidak ada pola berisiko yang cocok. Tetap cek kebijakan marketplace.';
      return;
    }

    let note = report.riskLabel + '. ' + report.counts.high +
      ' temuan tinggi, ' + report.counts.medium + ' sedang, ' +
      report.counts.low + ' ringan.';
    if (report.titleOverLimit) {
      note += ' Judul ' + report.titleLength + ' karakter, batas ' +
        report.titleLimit + '.';
    }
    byId('verdict-note').textContent = note;
  }

  function renderStats() {
    const report = state.report;
    byId('stat-high').textContent = report ? String(report.counts.high) : '0';
    byId('stat-medium').textContent = report ? String(report.counts.medium) : '0';
    byId('stat-low').textContent = report ? String(report.counts.low) : '0';
  }

  function findingMeta(finding) {
    return finding.category + ' | ' + finding.sections.join(' + ') +
      ' | ' + finding.count + ' kemunculan';
  }

  function createFindingCard(finding, index) {
    const card = createElement('article', 'finding');
    card.style.animationDelay = Math.min(index * 60, 300) + 'ms';

    const head = createElement('div', 'finding__head');
    const identity = createElement('div');
    identity.appendChild(createElement('p', 'finding__label', finding.label));
    identity.appendChild(createElement('p', 'finding__meta', findingMeta(finding)));
    head.appendChild(identity);
    head.appendChild(createElement(
      'span',
      'pill pill--' + finding.severity,
      finding.severityLabel
    ));
    card.appendChild(head);

    if (finding.matches.length > 0) {
      const visible = finding.matches.slice(0, MAX_VISIBLE_MATCHES);
      const phrases = visible.map(function (match) {
        return match.phrase + ' (' + match.count + ')';
      }).join(', ');
      const extra = finding.matches.length > visible.length ? ', ...' : '';
      card.appendChild(createElement(
        'p',
        'finding__matches',
        'Frasa: ' + phrases + extra
      ));
    }

    card.appendChild(createElement('p', 'finding__note', finding.note));
    return card;
  }

  function renderFindings() {
    const list = byId('finding-list');
    const count = byId('finding-count');
    const report = state.report;
    list.textContent = '';

    if (!report || report.findings.length === 0) {
      list.appendChild(createElement(
        'p',
        'empty',
        report
          ? 'Tidak ada pola berisiko yang cocok pada teks ini.'
          : 'Belum ada temuan. Isi teks listing atau muat contoh untuk mulai memeriksa.'
      ));
      count.textContent = '0 temuan';
      count.classList.remove('panel__meta--ember');
      return;
    }

    report.findings.forEach(function (finding, index) {
      list.appendChild(createFindingCard(finding, index));
    });
    count.textContent = report.findings.length + ' temuan';
    count.classList.toggle('panel__meta--ember', report.counts.high > 0);
  }

  function renderSafeCopy() {
    const report = state.report;
    byId('safe-title').textContent = report && report.safeTitle
      ? report.safeTitle
      : '-';
    byId('safe-description').textContent = report && report.safeDescription
      ? report.safeDescription
      : '-';

    const note = byId('safe-note');
    if (report && report.findings.length === 0) {
      note.textContent = 'Tidak ada frasa yang perlu diganti pada teks ini.';
    } else {
      note.textContent = 'Draf versi aman dibuat dengan mengganti frasa yang ' +
        'cocok. Periksa lagi sebelum dipakai.';
    }
  }

  function render() {
    renderTitleCount();
    renderVerdict();
    renderStats();
    renderFindings();
    renderSafeCopy();
  }

  function analyzeCurrent() {
    const input = currentInput();
    if (!input.title.trim() && !input.description.trim()) {
      state.report = null;
      render();
      return null;
    }

    try {
      state.report = ListingsLib.analyzeCopy(input, state.settings);
    } catch (error) {
      state.report = null;
      setNote(byId('input-note'), error.message, true);
    }
    render();
    return state.report;
  }

  async function saveDraft() {
    const input = currentInput();
    const errors = ListingsLib.validateDraft(input);
    if (errors.length > 0) {
      setNote(byId('input-note'), errors.join('. ') + '.', true);
      return false;
    }

    state.draft = {
      title: input.title,
      description: input.description
    };
    return writeStorage({ [STORAGE_DRAFT]: state.draft });
  }

  async function handleCheck() {
    const input = currentInput();
    const errors = ListingsLib.validateDraft(input);
    if (errors.length > 0) {
      setNote(byId('input-note'), errors.join('. ') + '.', true);
      return;
    }

    state.report = ListingsLib.analyzeCopy(input, state.settings);
    render();

    const saved = await saveDraft();
    if (!saved) return;

    setNote(
      byId('input-note'),
      'Hasil disimpan. Badge menampilkan ' + state.report.counts.high +
        ' temuan tinggi.',
      false
    );
  }

  function handleInput() {
    renderTitleCount();
    setNote(byId('input-note'), '', false);
    clearTimeout(inputTimer);
    inputTimer = setTimeout(function () {
      analyzeCurrent();
    }, 180);
  }

  async function handleSettingsSubmit(event) {
    event.preventDefault();
    state.settings = ListingsLib.normalizeSettings({
      titleLimit: Number(byId('title-limit').value)
    });
    renderSettings();
    await writeStorage({ [STORAGE_SETTINGS]: state.settings });
    analyzeCurrent();
    setNote(
      byId('settings-note'),
      'Pengaturan disimpan dan langsung dipakai.',
      false
    );
  }

  async function handleSample() {
    const sample = ListingsLib.buildSampleDraft();
    byId('title-input').value = sample.title;
    byId('description-input').value = sample.description;
    renderTitleCount();
    analyzeCurrent();
    setNote(
      byId('input-note'),
      'Contoh dimuat. Klik Periksa dan simpan untuk menyimpan hasil.',
      false
    );
  }

  function handleExport() {
    const report = state.report;
    if (!report || report.findings.length === 0) {
      setNote(
        byId('input-note'),
        'Belum ada temuan yang bisa diekspor.',
        true
      );
      return;
    }

    const csv = ListingsLib.toCsv(report);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'temuan-listing-' + todayKey() + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNote(byId('input-note'), 'File CSV temuan diunduh.', false);
  }

  async function handleClear() {
    const hasText = byId('title-input').value.trim() ||
      byId('description-input').value.trim();
    if (!hasText && !state.report) return;

    const approved = window.confirm(
      'Hapus teks dan hasil pemeriksaan? Tindakan ini tidak bisa dibatalkan.'
    );
    if (!approved) return;

    byId('title-input').value = '';
    byId('description-input').value = '';
    state.draft = { title: '', description: '' };
    state.report = null;
    await writeStorage({ [STORAGE_DRAFT]: state.draft });
    render();
    setNote(byId('input-note'), 'Teks dan hasil pemeriksaan dihapus.', false);
  }

  function applyThemeLabel() {
    const isDark = document.documentElement.dataset.theme === 'dark';
    const button = byId('theme-toggle');
    button.textContent = isDark ? 'Terang' : 'Gelap';
    button.setAttribute(
      'aria-label',
      isDark ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'
    );
  }

  function handleThemeToggle() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch (error) {
      return;
    }
    applyThemeLabel();
  }

  function bindEvents() {
    byId('theme-toggle').addEventListener('click', handleThemeToggle);
    byId('title-input').addEventListener('input', handleInput);
    byId('description-input').addEventListener('input', handleInput);
    byId('check-button').addEventListener('click', handleCheck);
    byId('settings-form').addEventListener('submit', handleSettingsSubmit);
    byId('sample-button').addEventListener('click', handleSample);
    byId('export-button').addEventListener('click', handleExport);
    byId('clear-button').addEventListener('click', handleClear);
  }

  async function init() {
    await loadState();
    byId('title-input').value = state.draft.title;
    byId('description-input').value = state.draft.description;
    renderSettings();
    applyThemeLabel();
    bindEvents();
    analyzeCurrent();
  }

  init();
})();
