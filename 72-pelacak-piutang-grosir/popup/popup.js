(function () {
  'use strict';

  const ReceivablesLib = globalThis.ReceivablesLib;
  const STORAGE_INVOICES = 'invoices';
  const STORAGE_SETTINGS = 'settings';

  const state = {
    invoices: [],
    settings: Object.assign({}, ReceivablesLib.DEFAULT_SETTINGS)
  };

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

  function toDateInputValue(date) {
    return date.getFullYear() + '-' + padTwo(date.getMonth() + 1) + '-' +
      padTwo(date.getDate());
  }

  function setNote(node, message, isError) {
    node.textContent = message;
    node.classList.toggle('status-note--error', Boolean(isError));
    node.hidden = !message;
  }

  async function writeStorage(values) {
    if (!hasChromeStorage) return true;
    try {
      await chrome.storage.local.set(values);
      notifyBackground();
      return true;
    } catch (error) {
      setNote(byId('form-note'), 'Gagal menyimpan data lokal: ' + error.message, true);
      return false;
    }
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

  async function loadState() {
    if (!hasChromeStorage) return;
    try {
      const data = await chrome.storage.local.get([STORAGE_INVOICES, STORAGE_SETTINGS]);
      state.invoices = Array.isArray(data[STORAGE_INVOICES])
        ? data[STORAGE_INVOICES]
        : [];
      state.settings = ReceivablesLib.normalizeSettings(data[STORAGE_SETTINGS]);
    } catch (error) {
      setNote(byId('form-note'), 'Gagal membaca data lokal: ' + error.message, true);
    }
  }

  function resetInvoiceForm() {
    byId('invoice-number').value = '';
    byId('invoice-buyer').value = '';
    byId('invoice-date').value = toDateInputValue(new Date());
    byId('invoice-term').value = '14';
    byId('invoice-amount').value = '1500000';
    byId('invoice-paid').value = '0';
  }

  function renderSettings() {
    byId('store-name').value = state.settings.storeName;
    byId('warn-days').value = String(state.settings.warnDays);
    byId('prov-current').value = String(state.settings.provisions.current);
    byId('prov-d1-30').value = String(state.settings.provisions.d1_30);
    byId('prov-d31-60').value = String(state.settings.provisions.d31_60);
    byId('prov-d61-90').value = String(state.settings.provisions.d61_90);
    byId('prov-d90-plus').value = String(state.settings.provisions.d90_plus);
  }

  function dueNote(item) {
    if (item.status === 'paid') return 'Faktur sudah lunas.';
    if (item.status === 'overdue') {
      return ReceivablesLib.formatDaysOverdue(item.daysOverdue) + '.';
    }
    if (item.daysUntilDue === 0) return 'Jatuh tempo hari ini.';
    return 'Jatuh tempo ' + item.daysUntilDue + ' hari lagi.';
  }

  function createInvoiceCard(item, index) {
    const card = createElement('article', 'invoice');
    card.style.animationDelay = Math.min(index * 60, 300) + 'ms';

    const head = createElement('div', 'invoice__head');
    const identity = createElement('div');
    identity.appendChild(createElement('p', 'invoice__number', item.invoiceNumber));
    identity.appendChild(createElement('p', 'invoice__buyer', item.buyer));
    identity.appendChild(createElement(
      'p',
      'invoice__meta',
      'Faktur ' + ReceivablesLib.formatDate(item.issueDate) +
        ' | termin ' + item.termDays + ' hari' +
        ' | jatuh tempo ' + ReceivablesLib.formatDate(item.dueDate)
    ));
    head.appendChild(identity);
    head.appendChild(createElement(
      'span',
      'pill pill--' + item.status,
      item.statusLabel
    ));

    const grid = createElement('div', 'invoice__grid');
    [
      ['Sisa tagihan', ReceivablesLib.formatRupiah(item.outstanding)],
      ['Sudah dibayar', ReceivablesLib.formatRupiah(item.paidAmount)],
      ['Umur piutang', item.daysSinceIssue + ' hari'],
      [
        'Penyisihan',
        ReceivablesLib.formatRupiah(item.provisionAmount) +
          ' (' + ReceivablesLib.formatPercent(item.provisionRate) + ')'
      ]
    ].forEach(function (entry) {
      const block = createElement('div');
      block.appendChild(createElement('p', 'invoice__label', entry[0]));
      block.appendChild(createElement('p', 'invoice__value', entry[1]));
      grid.appendChild(block);
    });

    const foot = createElement('div', 'invoice__foot');
    foot.appendChild(createElement(
      'p',
      'invoice__note' + (item.status === 'overdue' ? ' invoice__note--ember' : ''),
      dueNote(item)
    ));

    const actions = createElement('div', 'invoice__actions');
    if (item.outstanding > 0) {
      const settle = createElement('button', 'mini-button', 'Lunas');
      settle.type = 'button';
      settle.dataset.settle = item.id;
      settle.setAttribute('aria-label', 'Tandai lunas faktur ' + item.invoiceNumber);
      actions.appendChild(settle);
    }

    const remove = createElement('button', 'mini-button mini-button--danger', 'Hapus');
    remove.type = 'button';
    remove.dataset.remove = item.id;
    remove.setAttribute('aria-label', 'Hapus faktur ' + item.invoiceNumber);
    actions.appendChild(remove);
    foot.appendChild(actions);

    card.appendChild(head);
    card.appendChild(grid);
    card.appendChild(foot);
    return card;
  }

  function renderInvoiceList(items) {
    const list = byId('invoice-list');
    list.textContent = '';

    if (items.length === 0) {
      list.appendChild(createElement(
        'p',
        'empty',
        'Belum ada faktur. Tambahkan manual, impor CSV, atau muat contoh.'
      ));
      return;
    }

    items.forEach(function (item, index) {
      list.appendChild(createInvoiceCard(item, index));
    });
  }

  function renderVerdict(summary) {
    const verdict = byId('verdict');
    verdict.classList.remove('verdict--ok', 'verdict--ember', 'verdict--signal');

    let tone = 'signal';
    let title = 'Rp 0';
    let note = 'Tambahkan faktur atau muat contoh untuk mulai memantau.';

    if (summary.totalInvoices > 0) {
      title = ReceivablesLib.formatRupiah(summary.totalOutstanding);

      if (summary.overdueCount > 0) {
        tone = 'ember';
        note = ReceivablesLib.formatRupiah(summary.overdueAmount) + ' dari ' +
          summary.overdueCount + ' faktur terlambat, tertua ' +
          summary.oldestOverdueDays + ' hari. ';
        note += summary.dueSoonCount > 0
          ? summary.dueSoonCount + ' faktur jatuh tempo dalam ' +
            state.settings.warnDays + ' hari.'
          : 'Tidak ada faktur yang mendekati jatuh tempo.';
      } else if (summary.dueSoonCount > 0) {
        tone = 'signal';
        note = summary.dueSoonCount + ' faktur senilai ' +
          ReceivablesLib.formatRupiah(summary.dueSoonAmount) +
          ' jatuh tempo dalam ' + state.settings.warnDays + ' hari.';
      } else if (summary.unpaidCount > 0) {
        tone = 'ok';
        note = summary.unpaidCount + ' faktur berjalan, belum ada yang ' +
          'terlambat. Rata-rata umur piutang ' +
          (summary.weightedAgeDays === null
            ? '0'
            : ReceivablesLib.formatNumber(summary.weightedAgeDays, 1)) +
          ' hari.';
      } else {
        tone = 'ok';
        note = 'Semua faktur lunas. Penyisihan piutang ' +
          ReceivablesLib.formatRupiah(summary.provisionAmount) + '.';
      }

      if (summary.dsoDays !== null) {
        note += ' DSO ' + ReceivablesLib.formatNumber(summary.dsoDays, 1) + ' hari.';
      }
    }

    if (summary.invalid > 0) {
      note += ' ' + summary.invalid + ' data rusak diabaikan.';
    }

    verdict.classList.add('verdict--' + tone);
    byId('verdict-title').textContent = title;
    byId('verdict-note').textContent = note;
  }

  function renderLetterOptions(items) {
    const select = byId('letter-buyer');
    const previous = select.value;
    const buyers = [];

    items.forEach(function (item) {
      if (item.outstanding <= 0) return;
      if (buyers.indexOf(item.buyer) === -1) buyers.push(item.buyer);
    });

    select.textContent = '';
    buyers.forEach(function (buyer) {
      const total = items.reduce(function (sum, item) {
        return item.buyer === buyer ? sum + item.outstanding : sum;
      }, 0);
      const option = createElement(
        'option',
        null,
        buyer + ' (' + ReceivablesLib.formatRupiah(total) + ')'
      );
      option.value = buyer;
      select.appendChild(option);
    });

    if (buyers.indexOf(previous) >= 0) {
      select.value = previous;
    }

    byId('letter-button').disabled = buyers.length === 0;
    byId('copy-letter').disabled = buyers.length === 0;
  }

  function render() {
    const result = ReceivablesLib.evaluateInvoices(
      state.invoices, state.settings, Date.now()
    );
    const summary = result.summary;

    renderVerdict(summary);
    byId('stat-overdue').textContent = ReceivablesLib.formatRupiah(summary.overdueAmount);
    byId('stat-duesoon').textContent = ReceivablesLib.formatRupiah(summary.dueSoonAmount);
    byId('stat-provision').textContent =
      ReceivablesLib.formatRupiah(summary.provisionAmount);
    byId('invoice-count').textContent = summary.totalInvoices + ' faktur';

    const dataNote = byId('data-note');
    if (summary.invalid > 0) {
      dataNote.textContent = summary.invalid +
        ' data faktur rusak diabaikan. Hapus semua lalu tambahkan ulang bila perlu.';
      dataNote.hidden = false;
    } else {
      dataNote.hidden = true;
    }

    renderInvoiceList(result.invoices);
    renderLetterOptions(result.invoices);
  }

  function duplicateNumber(number) {
    const wanted = String(number).trim().toLowerCase();
    return state.invoices.some(function (item) {
      return String(item.invoiceNumber).trim().toLowerCase() === wanted;
    });
  }

  async function handleInvoiceSubmit(event) {
    event.preventDefault();
    const note = byId('form-note');
    const number = byId('invoice-number').value.trim();

    if (duplicateNumber(number)) {
      setNote(note, 'Nomor faktur ' + number + ' sudah ada.', true);
      return;
    }

    try {
      const created = ReceivablesLib.createInvoice({
        invoiceNumber: number,
        buyer: byId('invoice-buyer').value,
        issueDate: byId('invoice-date').value,
        termDays: Number(byId('invoice-term').value),
        amount: Number(byId('invoice-amount').value),
        paidAmount: Number(byId('invoice-paid').value || 0)
      });
      state.invoices.push(created);
      await writeStorage({ [STORAGE_INVOICES]: state.invoices });
      resetInvoiceForm();
      setNote(note, 'Faktur ' + created.invoiceNumber + ' ditambahkan.', false);
      render();
    } catch (error) {
      const message = error.details ? error.details.join('. ') : error.message;
      setNote(note, message, true);
    }
  }

  async function handleSettingsSubmit(event) {
    event.preventDefault();
    const note = byId('settings-note');

    state.settings = ReceivablesLib.normalizeSettings({
      storeName: byId('store-name').value,
      warnDays: Number(byId('warn-days').value),
      provisions: {
        current: Number(byId('prov-current').value),
        d1_30: Number(byId('prov-d1-30').value),
        d31_60: Number(byId('prov-d31-60').value),
        d61_90: Number(byId('prov-d61-90').value),
        d90_plus: Number(byId('prov-d90-plus').value)
      }
    });

    await writeStorage({ [STORAGE_SETTINGS]: state.settings });
    renderSettings();
    setNote(note, 'Pengaturan disimpan dan langsung dipakai.', false);
    render();
  }

  async function handleImport() {
    const note = byId('import-note');
    const parsed = ReceivablesLib.parseInvoicesCsv(byId('csv-input').value);

    if (parsed.invoices.length === 0 && parsed.errors.length === 0) {
      setNote(note, 'Tidak ada baris untuk diimpor.', true);
      return;
    }

    const seen = new Set(state.invoices.map(function (item) {
      return String(item.invoiceNumber).trim().toLowerCase();
    }));
    let added = 0;
    let skipped = 0;

    parsed.invoices.forEach(function (item) {
      const key = item.invoiceNumber.trim().toLowerCase();
      if (seen.has(key)) {
        skipped += 1;
        return;
      }
      seen.add(key);
      state.invoices.push(item);
      added += 1;
    });

    if (added > 0) {
      await writeStorage({ [STORAGE_INVOICES]: state.invoices });
      byId('csv-input').value = '';
      render();
    }

    const parts = [];
    if (added > 0) parts.push(added + ' faktur diimpor');
    if (skipped > 0) parts.push(skipped + ' duplikat dilewati');
    if (parsed.errors.length > 0) {
      const details = parsed.errors.slice(0, 3).map(function (item) {
        const label = item.line > 0 ? 'baris ' + item.line + ': ' : '';
        return label + item.message;
      }).join('; ');
      parts.push(parsed.errors.length + ' baris gagal (' + details + ')');
    }
    if (parts.length === 0) parts.push('Tidak ada perubahan');

    setNote(note, parts.join('. ') + '.', added === 0 && parsed.errors.length > 0);
  }

  async function handleExport() {
    if (state.invoices.length === 0) {
      setNote(byId('form-note'), 'Belum ada faktur untuk diekspor.', true);
      return;
    }

    const csv = ReceivablesLib.toCsv(state.invoices, state.settings, Date.now());
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date();
    link.href = url;
    link.download = 'piutang-grosir-' + today.getFullYear() + '-' +
      padTwo(today.getMonth() + 1) + '-' + padTwo(today.getDate()) + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleSample() {
    if (state.invoices.length > 0) {
      const approved = window.confirm(
        'Ganti daftar faktur saat ini dengan 5 contoh faktur?'
      );
      if (!approved) return;
    }

    state.invoices = ReceivablesLib.buildSampleInvoices(Date.now());
    await writeStorage({ [STORAGE_INVOICES]: state.invoices });
    setNote(byId('form-note'), '5 contoh faktur dimuat.', false);
    render();
  }

  async function handleClear() {
    if (state.invoices.length === 0) return;
    const approved = window.confirm(
      'Hapus semua faktur dari daftar? Tindakan ini tidak bisa dibatalkan.'
    );
    if (!approved) return;

    state.invoices = [];
    await writeStorage({ [STORAGE_INVOICES]: state.invoices });
    setNote(byId('form-note'), 'Semua faktur dihapus.', false);
    render();
  }

  async function handleListClick(event) {
    const settle = event.target.closest('button[data-settle]');
    if (settle) {
      state.invoices = state.invoices.map(function (item) {
        if (item.id !== settle.dataset.settle) return item;
        return Object.assign({}, item, { paidAmount: item.amount });
      });
      await writeStorage({ [STORAGE_INVOICES]: state.invoices });
      setNote(byId('form-note'), 'Faktur ditandai lunas.', false);
      render();
      return;
    }

    const remove = event.target.closest('button[data-remove]');
    if (!remove) return;

    state.invoices = state.invoices.filter(function (item) {
      return item.id !== remove.dataset.remove;
    });
    await writeStorage({ [STORAGE_INVOICES]: state.invoices });
    render();
  }

  function handleLetter() {
    const note = byId('letter-note');
    const buyer = byId('letter-buyer').value;
    const letter = ReceivablesLib.buildReminderLetter(
      state.invoices, buyer, state.settings, Date.now()
    );

    byId('letter-output').value = letter;
    if (!letter) {
      setNote(note, 'Tidak ada sisa tagihan untuk pembeli ini.', true);
      return;
    }
    setNote(note, 'Surat dibuat. Periksa kembali sebelum dikirim.', false);
  }

  async function handleCopy() {
    const note = byId('letter-note');
    const output = byId('letter-output');

    if (!output.value) {
      setNote(note, 'Buat surat terlebih dahulu.', true);
      return;
    }

    try {
      await navigator.clipboard.writeText(output.value);
      setNote(note, 'Surat disalin ke clipboard.', false);
    } catch (error) {
      output.select();
      const copied = document.execCommand('copy');
      setNote(
        note,
        copied ? 'Surat disalin ke clipboard.' : 'Gagal menyalin, salin manual.',
        !copied
      );
    }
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
    byId('invoice-form').addEventListener('submit', handleInvoiceSubmit);
    byId('settings-form').addEventListener('submit', handleSettingsSubmit);
    byId('import-button').addEventListener('click', handleImport);
    byId('export-button').addEventListener('click', handleExport);
    byId('sample-button').addEventListener('click', handleSample);
    byId('clear-button').addEventListener('click', handleClear);
    byId('invoice-list').addEventListener('click', handleListClick);
    byId('letter-button').addEventListener('click', handleLetter);
    byId('copy-letter').addEventListener('click', handleCopy);
    byId('theme-toggle').addEventListener('click', handleThemeToggle);
  }

  async function init() {
    await loadState();
    renderSettings();
    resetInvoiceForm();
    applyThemeLabel();
    bindEvents();
    render();
    setInterval(render, 60000);
  }

  init();
})();
