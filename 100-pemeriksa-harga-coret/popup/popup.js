(function () {
  'use strict';

  const Lib = globalThis.StrikethroughLib;
  const STORAGE_STATE = Lib.STORAGE_KEY;

  const INPUT_IDS = {
    productName: 'product-name',
    normalPrice: 'normal-price',
    lowestPrice30d: 'lowest-price',
    strikePrice: 'strike-price',
    salePrice: 'sale-price',
    feePct: 'fee-pct',
    unitCost: 'unit-cost',
    targetMarginPct: 'target-margin-pct'
  };

  const RESULT_IDS = [
    'res-reference',
    'res-claimed',
    'res-honest',
    'res-inflated',
    'res-ratio',
    'res-margin',
    'res-break-even',
    'res-target',
    'res-recommended'
  ];

  const state = {
    input: Lib.buildInitialState().input,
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

  function readInput() {
    const result = {};
    Object.keys(INPUT_IDS).forEach(function (key) {
      result[key] = byId(INPUT_IDS[key]).value;
    });
    return result;
  }

  function renderForm() {
    Object.keys(INPUT_IDS).forEach(function (key) {
      const value = state.input[key];
      byId(INPUT_IDS[key]).value =
        value === undefined || value === null ? '' : String(value);
    });
  }

  function verdictValue(report) {
    if (report.status === 'gelembung') {
      return Lib.formatRupiah(report.recommendedStrikePrice);
    }
    if (report.status === 'rugi') {
      return Lib.formatRupiah(Math.abs(report.netProfit));
    }
    return Lib.formatPercent(report.honestDiscountPct);
  }

  function renderVerdict(errors) {
    const verdict = byId('verdict');
    const label = byId('verdict-label');
    const title = byId('verdict-title');
    const note = byId('verdict-note');
    verdict.classList.remove('verdict--ok', 'verdict--ember', 'verdict--signal');

    if (errors && errors.length > 0) {
      verdict.classList.add('verdict--ember');
      label.textContent = 'Status harga coret';
      title.textContent = 'Belum valid';
      let message = errors[0] + '.';
      if (errors.length > 1) {
        message += ' Ada ' + (errors.length - 1) + ' masalah lain di isian.';
      }
      note.textContent = message;
      return;
    }

    const report = state.report;
    if (!report) {
      verdict.classList.add('verdict--signal');
      label.textContent = 'Status harga coret';
      title.textContent = '-';
      note.textContent = 'Isi harga normal, harga coret, dan harga jual.';
      return;
    }

    verdict.classList.add('verdict--' + report.statusClass);
    label.textContent = 'Status: ' + report.statusLabel;
    title.textContent = verdictValue(report);
    note.textContent = report.statusNote;
  }

  function setStat(identifier, text, tone) {
    const node = byId(identifier);
    node.textContent = text;
    node.classList.remove(
      'stat__value--ember',
      'stat__value--signal',
      'stat__value--ok'
    );
    if (tone) node.classList.add('stat__value--' + tone);
  }

  function renderStats() {
    const report = state.report;
    if (!report) {
      setStat('stat-claimed', '-', '');
      setStat('stat-honest', '-', '');
      setStat('stat-margin', '-', '');
      return;
    }

    const marginTone = report.netProfit <= 0 ? 'ember' :
      (report.marginPct < report.input.targetMarginPct ? 'signal' : 'ok');
    setStat(
      'stat-claimed',
      Lib.formatPercent(report.claimedDiscountPct),
      report.input.strikePrice > report.referencePrice ? 'ember' : ''
    );
    setStat(
      'stat-honest',
      Lib.formatPercent(report.honestDiscountPct),
      report.honestDiscount > 0 ? 'ok' : 'signal'
    );
    setStat('stat-margin', Lib.formatPercent(report.marginPct), marginTone);
  }

  function renderResults() {
    const report = state.report;
    const meta = byId('result-meta');
    const note = byId('result-note');
    const marginRow = byId('res-margin-row');

    if (!report) {
      meta.textContent = 'Belum dihitung';
      RESULT_IDS.forEach(function (identifier) {
        byId(identifier).textContent = '-';
      });
      marginRow.classList.remove('metric--ok');
      setNote(note, '', false);
      return;
    }

    meta.textContent = 'Rasio ' + Lib.formatDecimal(report.inflationRatio, 2) + 'x acuan';
    byId('res-reference').textContent = Lib.formatRupiah(report.referencePrice);
    byId('res-claimed').textContent = Lib.formatPercent(report.claimedDiscountPct) +
      ' (' + Lib.formatRupiah(report.claimedDiscount) + ')';
    byId('res-honest').textContent = Lib.formatPercent(report.honestDiscountPct) +
      ' (' + Lib.formatRupiah(report.honestDiscount) + ')';
    byId('res-inflated').textContent = Lib.formatRupiah(report.inflatedReference);
    byId('res-ratio').textContent = Lib.formatDecimal(report.inflationRatio, 2) + 'x';
    byId('res-margin').textContent = Lib.formatRupiah(report.netProfit) +
      ' (' + Lib.formatPercent(report.marginPct) + ')';
    byId('res-break-even').textContent = Lib.formatRupiah(report.breakEvenPrice);
    byId('res-target').textContent = Lib.formatRupiah(report.targetPrice);
    byId('res-recommended').textContent = Lib.formatRupiah(report.recommendedStrikePrice);
    marginRow.classList.toggle('metric--ok', report.netProfit > 0);

    let message;
    if (report.netProfit <= 0) {
      message = 'Harga jual di bawah harga impas ' +
        Lib.formatRupiah(report.breakEvenPrice) + '.';
    } else if (report.honestDiscount <= 0) {
      message = 'Harga jual tidak lebih rendah dari harga acuan. Jangan tampilkan diskon.';
    } else if (report.status === 'sehat') {
      message = 'Diskon jujur ' + Lib.formatPercent(report.honestDiscountPct) +
        ' dan margin ' + Lib.formatPercent(report.marginPct) + '.';
    } else {
      message = 'Diskon jujur hanya ' + Lib.formatPercent(report.honestDiscountPct) +
        ' dari harga acuan ' + Lib.formatRupiah(report.referencePrice) + '.';
    }
    setNote(note, message, report.highCount > 0);
  }

  function renderFindings() {
    const list = byId('finding-list');
    const meta = byId('finding-meta');
    list.textContent = '';
    meta.classList.remove('panel__meta--ember');
    const report = state.report;

    if (!report) {
      meta.textContent = 'Belum diperiksa';
      list.appendChild(createElement(
        'p',
        'status-note',
        'Isi data yang valid untuk melihat temuan.'
      ));
      return;
    }

    meta.textContent = 'Skor risiko ' + report.riskScore + '/100, ' + report.riskLevel;
    meta.classList.toggle('panel__meta--ember', report.highCount > 0);

    if (report.findings.length === 0) {
      list.appendChild(createElement(
        'p',
        'status-note',
        'Tidak ada temuan. Harga coret dan margin sudah wajar.'
      ));
      return;
    }

    report.findings.forEach(function (finding) {
      const card = createElement('article', 'finding');
      const head = createElement('div', 'finding__head');
      head.appendChild(createElement('span', 'finding__label', finding.label));
      head.appendChild(createElement(
        'span',
        'pill pill--' + finding.severity,
        finding.severityLabel
      ));
      card.appendChild(head);
      card.appendChild(createElement('p', 'finding__note', finding.note));
      list.appendChild(card);
    });
  }

  function renderActions() {
    const list = byId('action-list');
    const empty = byId('action-empty');
    list.textContent = '';
    const report = state.report;

    if (!report) {
      list.hidden = true;
      empty.hidden = false;
      empty.textContent = 'Isi data yang valid untuk melihat tindak lanjut.';
      return;
    }

    list.hidden = false;
    empty.hidden = true;
    report.actions.forEach(function (action) {
      list.appendChild(createElement('li', '', action));
    });
  }

  function renderReport(errors) {
    renderVerdict(errors);
    renderStats();
    renderResults();
    renderFindings();
    renderActions();
  }

  function analyzeCurrent() {
    const raw = readInput();
    const errors = Lib.validateInput(raw);
    if (errors.length > 0) {
      state.report = null;
      renderReport(errors);
      return null;
    }

    try {
      state.report = Lib.analyzeStrikethrough(raw);
    } catch (error) {
      state.report = null;
      renderReport([error.message]);
      return null;
    }
    renderReport([]);
    return state.report;
  }

  async function loadState() {
    if (!hasChromeStorage) {
      state.input = Lib.buildInitialState().input;
      return;
    }
    try {
      const data = await chrome.storage.local.get([STORAGE_STATE]);
      const normalized = Lib.normalizeState(data[STORAGE_STATE]);
      state.input = normalized.input;
    } catch (error) {
      state.input = Lib.buildInitialState().input;
      setNote(byId('input-note'), 'Gagal membaca data lokal: ' + error.message, true);
    }
  }

  async function handleCheck() {
    const raw = readInput();
    const errors = Lib.validateInput(raw);
    if (errors.length > 0) {
      state.report = null;
      renderReport(errors);
      setNote(byId('input-note'), errors.join('. ') + '.', true);
      return;
    }

    const normalized = Lib.normalizeState({ input: raw });
    state.input = normalized.input;

    try {
      state.report = Lib.analyzeStrikethrough(state.input);
    } catch (error) {
      state.report = null;
      renderReport([error.message]);
      setNote(byId('input-note'), error.message + '.', true);
      return;
    }

    renderForm();
    renderReport([]);

    const saved = await writeStorage({
      [STORAGE_STATE]: { input: state.input }
    });
    if (!saved) return;

    let message = 'Hasil disimpan.';
    if (state.report.status === 'sehat') {
      message += ' Badge menampilkan status wajar.';
    } else if (state.report.highCount > 0) {
      message += ' Badge menampilkan ' + state.report.highCount + ' temuan tinggi.';
    } else {
      message += ' Badge menampilkan ' + state.report.findingCount + ' temuan.';
    }
    setNote(byId('input-note'), message, false);
  }

  function handleInput() {
    setNote(byId('input-note'), '', false);
    clearTimeout(inputTimer);
    inputTimer = setTimeout(function () {
      analyzeCurrent();
    }, 180);
  }

  function handleSample() {
    const sample = Lib.buildSampleState();
    state.input = sample.input;
    renderForm();
    analyzeCurrent();
    setNote(
      byId('input-note'),
      'Contoh dimuat. Klik Periksa dan simpan untuk menyimpan hasil.',
      false
    );
  }

  function handleExport() {
    if (!state.report) {
      setNote(byId('input-note'), 'Belum ada hasil valid yang bisa diekspor.', true);
      return;
    }

    const csv = Lib.toCsv(state.report);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'harga-coret-' + todayKey() + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNote(byId('input-note'), 'File CSV harga coret diunduh.', false);
  }

  async function handleClear() {
    const hasData = Boolean(state.report) || Boolean(state.input.productName) ||
      Boolean(state.input.normalPrice);
    if (!hasData) return;

    const approved = window.confirm(
      'Hapus data dan hasil pemeriksaan? Tindakan ini tidak bisa dibatalkan.'
    );
    if (!approved) return;

    state.input = Lib.buildInitialState().input;
    state.report = null;

    if (hasChromeStorage) {
      try {
        await chrome.storage.local.remove(STORAGE_STATE);
        notifyBackground();
      } catch (error) {
        setNote(byId('input-note'), 'Gagal menghapus data lokal: ' + error.message, true);
        return;
      }
    }

    renderForm();
    analyzeCurrent();
    setNote(byId('input-note'), 'Data dan hasil pemeriksaan dihapus.', false);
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
    Object.keys(INPUT_IDS).forEach(function (key) {
      byId(INPUT_IDS[key]).addEventListener('input', handleInput);
    });
    byId('check-button').addEventListener('click', handleCheck);
    byId('sample-button').addEventListener('click', handleSample);
    byId('export-button').addEventListener('click', handleExport);
    byId('clear-button').addEventListener('click', handleClear);
  }

  async function init() {
    await loadState();
    renderForm();
    applyThemeLabel();
    bindEvents();
    analyzeCurrent();
  }

  init();
})();
