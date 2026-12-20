(function () {
  'use strict';

  const ClosureLib = globalThis.StoreClosureLib;
  const STORAGE_STATE = ClosureLib.STORAGE_KEY;

  const INPUT_IDS = {
    closeDate: 'close-date',
    reopenDate: 'reopen-date',
    ordersPerDay: 'orders-per-day',
    avgOrderValue: 'avg-order-value',
    grossMarginPct: 'gross-margin-pct',
    packagingCostPerOrder: 'packaging-cost',
    dailySavedCost: 'daily-saved-cost',
    preorderPct: 'preorder-pct'
  };

  const state = {
    input: Object.assign({}, ClosureLib.DEFAULT_INPUT),
    checklist: ClosureLib.normalizeChecklist(null),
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

  function countOpenBySeverity() {
    const counts = { critical: 0, important: 0, optional: 0 };
    ClosureLib.CHECKLIST_ITEMS.forEach(function (item) {
      if (!state.checklist[item.id]) {
        counts[item.severity] += 1;
      }
    });
    return counts;
  }

  function renderVerdict(errors) {
    const verdict = byId('verdict');
    const report = state.report;
    verdict.classList.remove('verdict--ok', 'verdict--ember', 'verdict--signal');

    if (errors && errors.length > 0) {
      verdict.classList.add('verdict--ember');
      byId('verdict-title').textContent = 'Belum valid';
      let note = errors[0] + '.';
      if (errors.length > 1) {
        note += ' Ada ' + (errors.length - 1) + ' masalah lain di isian.';
      }
      byId('verdict-note').textContent = note;
      return;
    }

    if (!report) {
      verdict.classList.add('verdict--signal');
      byId('verdict-title').textContent = '-';
      byId('verdict-note').textContent = 'Isi tanggal tutup dan buka kembali.';
      return;
    }

    let tone = 'signal';
    if (report.status === 'siap') {
      tone = 'ok';
    } else if (report.status === 'berisiko') {
      tone = 'ember';
    }
    verdict.classList.add('verdict--' + tone);
    byId('verdict-title').textContent = report.score + '/100';

    const open = countOpenBySeverity();
    const openTotal = open.critical + open.important + open.optional;
    byId('verdict-note').textContent = report.statusLabel + '. ' +
      report.closedDays + ' hari tutup (' + report.closeDateLabel + ' sampai ' +
      report.reopenDateLabel + '). ' + openTotal + ' item belum selesai.';
  }

  function renderStats() {
    const counts = countOpenBySeverity();
    const critical = byId('stat-critical');
    const important = byId('stat-important');
    const optional = byId('stat-optional');

    critical.textContent = String(counts.critical);
    important.textContent = String(counts.important);
    optional.textContent = String(counts.optional);
    critical.classList.toggle('stat__value--ember', counts.critical > 0);
  }

  function renderChecklistMeta() {
    const counts = countOpenBySeverity();
    const total = counts.critical + counts.important + counts.optional;
    const meta = byId('checklist-count');
    meta.textContent = total + ' belum selesai';
    meta.classList.toggle('panel__meta--ember', counts.critical > 0);
  }

  function handleChecklistChange(event) {
    const checkbox = event.target;
    const itemId = checkbox.dataset.itemId;
    if (!itemId) return;

    state.checklist[itemId] = checkbox.checked;
    const row = checkbox.closest('.check-item');
    if (row) {
      row.classList.toggle('check-item--done', checkbox.checked);
    }
    analyzeCurrent();
    setNote(
      byId('input-note'),
      'Checklist berubah. Klik Hitung dan simpan untuk menyimpan hasil.',
      false
    );
  }

  function renderChecklist() {
    const list = byId('checklist-list');
    list.textContent = '';

    ClosureLib.CHECKLIST_ITEMS.forEach(function (item) {
      const checked = Boolean(state.checklist[item.id]);
      const row = createElement('label', 'check-item');
      row.classList.toggle('check-item--done', checked);
      row.htmlFor = 'check-' + item.id;

      const checkbox = createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = 'check-' + item.id;
      checkbox.dataset.itemId = item.id;
      checkbox.checked = checked;
      checkbox.addEventListener('change', handleChecklistChange);

      const body = createElement('span', 'check-item__body');
      const head = createElement('span', 'check-item__head');
      head.appendChild(createElement('span', 'check-item__label', item.label));
      head.appendChild(createElement(
        'span',
        'pill pill--' + item.severity,
        ClosureLib.SEVERITY_LABELS[item.severity]
      ));
      body.appendChild(head);
      body.appendChild(createElement('span', 'check-item__note', item.note));

      row.appendChild(checkbox);
      row.appendChild(body);
      list.appendChild(row);
    });
  }

  function setValue(identifier, text) {
    byId(identifier).textContent = text;
  }

  function renderEconomics() {
    const report = state.report;
    const note = byId('econ-note');
    const netRow = byId('econ-net-row');

    if (!report) {
      setValue('money-meta', 'Belum dihitung');
      [
        'econ-contribution',
        'econ-lost-orders',
        'econ-lost-contribution',
        'econ-saved',
        'econ-net',
        'econ-recovery-orders',
        'econ-recovery-days'
      ].forEach(function (identifier) {
        setValue(identifier, '-');
      });
      netRow.classList.remove('metric--ok');
      setNote(note, '', false);
      return;
    }

    const economics = report.economics;
    setValue('money-meta', report.closedDays + ' hari tutup');
    setValue('econ-contribution', ClosureLib.formatRupiah(economics.contributionPerOrder));
    setValue('econ-lost-orders', ClosureLib.formatDecimal(economics.lostOrders, 2));
    setValue('econ-lost-contribution', ClosureLib.formatRupiah(economics.lostContribution));
    setValue('econ-saved', ClosureLib.formatRupiah(economics.savedCost));
    setValue('econ-net', ClosureLib.formatRupiah(economics.netImpact));
    setValue('econ-recovery-orders', ClosureLib.formatDecimal(economics.recoveryOrders, 0));
    setValue('econ-recovery-days', ClosureLib.formatDecimal(economics.recoveryDays, 0));
    netRow.classList.toggle('metric--ok', economics.netImpact >= 0);

    if (economics.lowMargin) {
      setNote(
        note,
        'Margin kotor tidak menutup biaya kemasan. Kontribusi per pesanan nol ' +
          'atau negatif, jadi setiap pesanan yang hilang tidak selalu menambah kerugian.',
        true
      );
    } else if (economics.netImpact >= 0) {
      setNote(
        note,
        'Dengan angka ini, tutup toko menghemat biaya dibanding tetap buka.',
        false
      );
    } else {
      setNote(
        note,
        'Tutup toko mengurangi laba. Pesanan tambahan setelah buka diperlukan ' +
          'untuk menutup selisih.',
        false
      );
    }
  }

  function renderTimeline() {
    const list = byId('timeline-list');
    list.textContent = '';
    const report = state.report;

    if (!report || report.timeline.length === 0) {
      list.appendChild(createElement(
        'p',
        'status-note',
        'Isi tanggal tutup dan buka kembali yang valid untuk melihat jadwal.'
      ));
      return;
    }

    report.timeline.forEach(function (entry) {
      const row = createElement('div', 'timeline__item');
      row.appendChild(createElement('span', 'timeline__code', entry.code));
      row.appendChild(createElement('span', 'timeline__date', entry.dateLabel));
      row.appendChild(createElement('span', 'timeline__task', entry.task));
      list.appendChild(row);
    });
  }

  function renderReport(errors) {
    renderVerdict(errors);
    renderStats();
    renderChecklistMeta();
    renderEconomics();
    renderTimeline();
  }

  function analyzeCurrent() {
    const raw = readInput();
    const errors = ClosureLib.validateInput(raw);
    if (errors.length > 0) {
      state.report = null;
      renderReport(errors);
      return null;
    }

    try {
      state.report = ClosureLib.analyzeClosure(raw, state.checklist);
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
      state.input = ClosureLib.buildInitialState().input;
      state.checklist = ClosureLib.buildInitialState().checklist;
      return;
    }
    try {
      const data = await chrome.storage.local.get([STORAGE_STATE]);
      const normalized = ClosureLib.normalizeState(data[STORAGE_STATE]);
      state.input = normalized.input;
      state.checklist = normalized.checklist;
    } catch (error) {
      const initial = ClosureLib.buildInitialState();
      state.input = initial.input;
      state.checklist = initial.checklist;
      setNote(byId('input-note'), 'Gagal membaca data lokal: ' + error.message, true);
    }
  }

  async function handleCheck() {
    const raw = readInput();
    const errors = ClosureLib.validateInput(raw);
    if (errors.length > 0) {
      state.report = null;
      renderReport(errors);
      setNote(byId('input-note'), errors.join('. ') + '.', true);
      return;
    }

    const normalized = ClosureLib.normalizeState({
      input: raw,
      checklist: state.checklist
    });
    state.input = normalized.input;
    state.checklist = normalized.checklist;
    renderForm();
    renderChecklist();
    analyzeCurrent();

    const saved = await writeStorage({
      [STORAGE_STATE]: {
        input: state.input,
        checklist: state.checklist
      }
    });
    if (!saved || !state.report) return;

    let message = 'Hasil disimpan.';
    if (state.report.criticalMissing > 0) {
      message += ' Badge menampilkan ' + state.report.criticalMissing +
        ' item kritis yang belum selesai.';
    } else if (state.report.status === 'siap') {
      message += ' Badge menampilkan status siap.';
    } else {
      message += ' Badge menampilkan skor ' + state.report.score + '.';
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
    const sample = ClosureLib.buildSampleState(new Date());
    state.input = sample.input;
    state.checklist = sample.checklist;
    renderForm();
    renderChecklist();
    analyzeCurrent();
    setNote(
      byId('input-note'),
      'Contoh dimuat. Klik Hitung dan simpan untuk menyimpan hasil.',
      false
    );
  }

  function handleExport() {
    if (!state.report) {
      setNote(byId('input-note'), 'Belum ada hasil valid yang bisa diekspor.', true);
      return;
    }

    const csv = ClosureLib.toCsv(state.report);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kesiapan-tutup-toko-' + todayKey() + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNote(byId('input-note'), 'File CSV kesiapan tutup toko diunduh.', false);
  }

  async function handleClear() {
    const hasData = Boolean(state.report) || Boolean(state.input.closeDate) ||
      Boolean(state.input.reopenDate);
    if (!hasData) return;

    const approved = window.confirm(
      'Hapus rencana dan hasil pemeriksaan? Tindakan ini tidak bisa dibatalkan.'
    );
    if (!approved) return;

    const initial = ClosureLib.buildInitialState();
    state.input = initial.input;
    state.checklist = initial.checklist;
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
    renderChecklist();
    analyzeCurrent();
    setNote(byId('input-note'), 'Rencana dan hasil pemeriksaan dihapus.', false);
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
    renderChecklist();
    applyThemeLabel();
    bindEvents();
    analyzeCurrent();
  }

  init();
})();
