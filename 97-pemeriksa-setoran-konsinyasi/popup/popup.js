(function () {
  'use strict';

  const Lib = globalThis.ConsignmentLib;
  const STORAGE_STATE = Lib.STORAGE_KEY;

  const INPUT_IDS = {
    partnerName: 'partner-name',
    itemName: 'item-name',
    dropDate: 'drop-date',
    termDays: 'term-days',
    unitsDropped: 'units-dropped',
    consignmentPrice: 'consignment-price',
    commissionPct: 'commission-pct',
    unitCost: 'unit-cost',
    unitsSold: 'units-sold',
    unitsReturned: 'units-returned',
    unitsDamaged: 'units-damaged',
    cashReceived: 'cash-received'
  };

  const RESULT_IDS = [
    'res-gross',
    'res-commission',
    'res-expected',
    'res-cash',
    'res-shortfall',
    'res-exposure',
    'res-due',
    'res-payment',
    'res-days'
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
    if (report.status === 'stok') return report.unaccountedUnits + ' unit';
    if (report.status === 'rusak') return Lib.formatRupiah(report.damageLoss);
    if (report.status === 'kurang' || report.status === 'lebih') {
      return Lib.formatRupiah(Math.abs(report.shortfall));
    }
    return 'Rp 0';
  }

  function renderVerdict(errors) {
    const verdict = byId('verdict');
    const label = byId('verdict-label');
    const title = byId('verdict-title');
    const note = byId('verdict-note');
    verdict.classList.remove('verdict--ok', 'verdict--ember', 'verdict--signal');

    if (errors && errors.length > 0) {
      verdict.classList.add('verdict--ember');
      label.textContent = 'Status audit';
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
      label.textContent = 'Status audit';
      title.textContent = '-';
      note.textContent = 'Isi tanggal titip dan angka setoran.';
      return;
    }

    verdict.classList.add('verdict--' + report.statusClass);
    label.textContent = report.statusLabel;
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
      setStat('stat-exposure', '-', '');
      setStat('stat-unaccounted', '-', '');
      setStat('stat-overdue', '-', '');
      return;
    }

    setStat(
      'stat-exposure',
      Lib.formatRupiah(report.totalExposure),
      report.totalExposure > 0 ? 'ember' : 'ok'
    );
    setStat(
      'stat-unaccounted',
      String(report.unaccountedUnits),
      report.unaccountedUnits > 0 ? 'ember' : 'ok'
    );
    setStat(
      'stat-overdue',
      String(report.overdueDays),
      report.overdueDays > 0 ? 'ember' : 'ok'
    );
  }

  function renderResults() {
    const report = state.report;
    const meta = byId('result-meta');
    const note = byId('result-note');
    const shortfallRow = byId('res-shortfall-row');

    if (!report) {
      meta.textContent = 'Belum dihitung';
      RESULT_IDS.forEach(function (identifier) {
        byId(identifier).textContent = '-';
      });
      shortfallRow.classList.remove('metric--ok');
      setNote(note, '', false);
      return;
    }

    meta.textContent = report.accountedPct + '% unit tercatat';
    byId('res-gross').textContent = Lib.formatRupiah(report.grossSales);
    byId('res-commission').textContent = Lib.formatRupiah(report.commission);
    byId('res-expected').textContent = Lib.formatRupiah(report.expectedProceeds);
    byId('res-cash').textContent = Lib.formatRupiah(report.cashReceived);
    byId('res-shortfall').textContent = Lib.formatRupiah(report.shortfall);
    byId('res-exposure').textContent = Lib.formatRupiah(report.totalExposure);
    byId('res-due').textContent = report.dueDateLabel;
    byId('res-payment').textContent = report.paymentStatus;
    byId('res-days').textContent = String(report.daysSinceDrop);
    shortfallRow.classList.toggle('metric--ok', report.shortfall <= 0);

    let message;
    if (report.shortfall > 0) {
      message = 'Kurang setor ' + Lib.formatRupiah(report.shortfall) +
        '. Total berisiko ' + Lib.formatRupiah(report.totalExposure) +
        ' termasuk barang rusak dan unit belum jelas.';
    } else if (report.shortfall < 0) {
      message = 'Kelebihan setor ' + Lib.formatRupiah(-report.shortfall) +
        '. Pastikan tidak ada penjualan yang belum tercatat.';
    } else if (report.totalExposure > 0) {
      message = 'Uang cocok. Risiko tersisa dari barang rusak atau unit belum jelas ' +
        'sebesar ' + Lib.formatRupiah(report.totalExposure) + '.';
    } else {
      message = 'Uang, stok, dan tempo sudah cocok.';
    }
    setNote(note, message, report.shortfall > 0);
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
        'Tidak ada temuan. Setoran, stok, dan tempo sudah cocok.'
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
      state.report = Lib.analyzeConsignment(raw, new Date());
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
      state.report = Lib.analyzeConsignment(state.input, new Date());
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
    if (state.report.status === 'cocok') {
      message += ' Badge menampilkan status cocok.';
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
    const sample = Lib.buildSampleState(new Date());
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
    link.download = 'setoran-konsinyasi-' + todayKey() + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNote(byId('input-note'), 'File CSV setoran konsinyasi diunduh.', false);
  }

  async function handleClear() {
    const hasData = Boolean(state.report) || Boolean(state.input.dropDate) ||
      Boolean(state.input.partnerName) || Boolean(state.input.itemName);
    if (!hasData) return;

    const approved = window.confirm(
      'Hapus catatan dan hasil pemeriksaan? Tindakan ini tidak bisa dibatalkan.'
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
    setNote(byId('input-note'), 'Catatan dan hasil pemeriksaan dihapus.', false);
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
