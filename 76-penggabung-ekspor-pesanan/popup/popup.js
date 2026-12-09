(function () {
  'use strict';

  const OrdersLib = globalThis.OrdersLib;
  const STORAGE_ORDERS = 'orders';
  const STORAGE_SETTINGS = 'settings';
  const MAX_RENDERED_ORDERS = 80;

  const state = {
    orders: [],
    settings: Object.assign({}, OrdersLib.DEFAULT_SETTINGS),
    pending: []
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

  async function writeStorage(values) {
    if (!hasChromeStorage) return true;
    try {
      await chrome.storage.local.set(values);
      notifyBackground();
      return true;
    } catch (error) {
      setNote(byId('import-note'), 'Gagal menyimpan data lokal: ' + error.message, true);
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
      const data = await chrome.storage.local.get([STORAGE_ORDERS, STORAGE_SETTINGS]);
      state.orders = Array.isArray(data[STORAGE_ORDERS]) ? data[STORAGE_ORDERS] : [];
      state.settings = OrdersLib.normalizeSettings(data[STORAGE_SETTINGS]);
    } catch (error) {
      setNote(byId('import-note'), 'Gagal membaca data lokal: ' + error.message, true);
    }
  }

  function readFileText(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || ''));
      };
      reader.onerror = function () {
        reject(new Error('file tidak bisa dibaca'));
      };
      reader.readAsText(file, 'utf-8');
    });
  }

  function pendingId() {
    return 'pending-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  }

  function formatImportOutcome(outcome) {
    const parts = [];
    if (outcome.merged.added > 0) {
      parts.push(outcome.merged.added + ' pesanan ditambahkan');
    }
    if (outcome.merged.duplicates.length > 0) {
      parts.push(outcome.merged.duplicates.length + ' duplikat dilewati');
    }
    if (outcome.result.errors.length > 0) {
      const details = outcome.result.errors.slice(0, 2).map(function (item) {
        const label = item.line > 0 ? 'baris ' + item.line + ': ' : '';
        return label + item.message;
      }).join('; ');
      parts.push(outcome.result.errors.length + ' baris gagal (' + details + ')');
    }
    if (parts.length === 0) parts.push('Tidak ada perubahan');
    return parts.join('. ') + '.';
  }

  async function applyImport(text, channel, mapping, sourceName) {
    const result = OrdersLib.importCsv(text, {
      channel: channel,
      mapping: mapping,
      source: sourceName
    });
    const merged = OrdersLib.mergeOrders(state.orders, result.orders);

    if (merged.added > 0) {
      state.orders = merged.orders;
      await writeStorage({ [STORAGE_ORDERS]: state.orders });
    }

    return { result: result, merged: merged };
  }

  function createPending(text, name, inspection, channel) {
    state.pending.push({
      id: pendingId(),
      name: name,
      text: text,
      channel: channel,
      headers: inspection.headers,
      mapping: inspection.mapping,
      problems: inspection.problems,
      rowCount: inspection.rowCount
    });
  }

  function selectForField(definition, pending) {
    const field = createElement('div', 'field');
    const label = createElement(
      'label',
      null,
      definition.label + (definition.required ? ' *' : '')
    );
    const select = document.createElement('select');
    select.dataset.field = definition.key;
    select.setAttribute('aria-label', 'Kolom untuk ' + definition.label);

    const empty = createElement('option', null, 'Tidak dipakai');
    empty.value = '-1';
    select.appendChild(empty);

    pending.headers.forEach(function (header, index) {
      const option = createElement(
        'option',
        null,
        header || '(kolom tanpa nama ' + (index + 1) + ')'
      );
      option.value = String(index);
      select.appendChild(option);
    });

    const current = pending.mapping[definition.key];
    select.value = current === undefined || current === null ? '-1' : String(current);

    field.appendChild(label);
    field.appendChild(select);
    return field;
  }

  function createMappingCard(pending) {
    const card = createElement('div', 'mapping');
    card.dataset.pending = pending.id;

    const head = createElement('div', 'mapping__head');
    const identity = createElement('div');
    identity.appendChild(createElement('p', 'mapping__name', pending.name));
    identity.appendChild(createElement(
      'p',
      'mapping__meta',
      pending.rowCount + ' baris data | ' + pending.problems.join('. ')
    ));
    head.appendChild(identity);
    card.appendChild(head);

    const fields = createElement('div', 'mapping__fields');
    OrdersLib.FIELD_DEFINITIONS.forEach(function (definition) {
      fields.appendChild(selectForField(definition, pending));
    });
    card.appendChild(fields);

    const actions = createElement('div', 'mapping__actions');
    const submit = createElement('button', 'button button--ghost', 'Impor file ini');
    submit.type = 'button';
    submit.dataset.mapSubmit = pending.id;
    const cancel = createElement('button', 'button button--ghost', 'Batal');
    cancel.type = 'button';
    cancel.dataset.mapCancel = pending.id;
    actions.appendChild(submit);
    actions.appendChild(cancel);
    card.appendChild(actions);

    const note = createElement('p', 'status-note');
    note.dataset.mapNote = pending.id;
    note.hidden = true;
    card.appendChild(note);

    return card;
  }

  function renderPendingMappings() {
    const list = byId('mapping-list');
    const note = byId('mapping-note');
    list.textContent = '';

    if (state.pending.length === 0) {
      list.appendChild(createElement(
        'p',
        'empty',
        'Tidak ada file yang menunggu pemetaan. File dengan header yang dikenali langsung masuk.'
      ));
      setNote(note, '', false);
      return;
    }

    state.pending.forEach(function (pending) {
      list.appendChild(createMappingCard(pending));
    });
    byId('mapping-details').open = true;
    setNote(
      note,
      state.pending.length + ' file menunggu pemetaan kolom. Pilih kolom lalu klik Impor file ini.',
      false
    );
  }

  function renderSettings() {
    byId('tolerance').value = String(state.settings.tolerance);
  }

  function orderMeta(item) {
    const parts = [item.channelLabel];
    parts.push(item.orderDate ? OrdersLib.formatDate(item.orderDate) : 'tanpa tanggal');
    if (item.buyer) parts.push(item.buyer);
    return parts.join(' | ');
  }

  function createOrderCard(item, index) {
    const card = createElement('article', 'order');
    card.style.animationDelay = Math.min(index * 60, 300) + 'ms';

    const head = createElement('div', 'order__head');
    const identity = createElement('div');
    identity.appendChild(createElement('p', 'order__number', item.orderId));
    identity.appendChild(createElement('p', 'order__meta', orderMeta(item)));
    head.appendChild(identity);
    head.appendChild(createElement(
      'span',
      'pill pill--' + item.status,
      item.statusLabel
    ));

    const grid = createElement('div', 'order__grid');
    [
      ['Nilai', OrdersLib.formatRupiah(item.gross), false],
      ['Potongan', OrdersLib.formatRupiah(item.fee), false],
      ['Dicairkan', OrdersLib.formatRupiah(item.payout), false],
      [
        'Selisih',
        OrdersLib.formatVariance(item.variance),
        item.flagged
      ]
    ].forEach(function (entry) {
      const block = createElement('div');
      block.appendChild(createElement('p', 'order__label', entry[0]));
      block.appendChild(createElement(
        'p',
        'order__value' + (entry[2] ? ' order__value--ember' : ''),
        entry[1]
      ));
      grid.appendChild(block);
    });

    const foot = createElement('div', 'order__foot');
    const note = createElement(
      'p',
      'order__note' + (item.flagged ? ' order__note--ember' : ''),
      item.reasonLabel
    );
    foot.appendChild(note);

    const remove = createElement('button', 'mini-button mini-button--danger', 'Hapus');
    remove.type = 'button';
    remove.dataset.remove = item.id;
    remove.setAttribute('aria-label', 'Hapus pesanan ' + item.orderId);
    foot.appendChild(remove);

    card.appendChild(head);
    card.appendChild(grid);
    card.appendChild(foot);
    return card;
  }

  function renderOrderList(items) {
    const list = byId('order-list');
    const note = byId('order-note');
    list.textContent = '';

    if (items.length === 0) {
      list.appendChild(createElement(
        'p',
        'empty',
        'Belum ada pesanan. Impor file CSV, tempel data, atau muat contoh.'
      ));
      note.hidden = true;
      return;
    }

    const visible = items.slice(0, MAX_RENDERED_ORDERS);
    visible.forEach(function (item, index) {
      list.appendChild(createOrderCard(item, index));
    });

    if (items.length > visible.length) {
      note.textContent = 'Menampilkan ' + visible.length + ' dari ' +
        items.length + ' pesanan. Ekspor CSV memuat semua pesanan.';
      note.hidden = false;
    } else {
      note.hidden = true;
    }
  }

  function renderVerdict(summary) {
    const verdict = byId('verdict');
    verdict.classList.remove('verdict--ok', 'verdict--ember', 'verdict--signal');

    let tone = 'signal';
    let title = 'Rp 0';
    let note = 'Impor ekspor pesanan atau muat contoh untuk mulai memeriksa.';

    if (summary.totalOrders > 0) {
      title = OrdersLib.formatRupiah(summary.mismatchAmount);

      if (summary.attentionCount > 0) {
        tone = 'ember';
        note = summary.attentionCount + ' pesanan punya selisih di luar toleransi ' +
          OrdersLib.formatRupiah(state.settings.tolerance) + '. ';
        if (summary.shortfallCount > 0) {
          note += summary.shortfallCount + ' pesanan kurang bayar ' +
            OrdersLib.formatRupiah(summary.shortfallAmount) + '. ';
        }
        if (summary.overpayCount > 0) {
          note += summary.overpayCount + ' pesanan lebih bayar ' +
            OrdersLib.formatRupiah(summary.overpayAmount) + '. ';
        }
        if (summary.missingPayoutCount > 0) {
          note += summary.missingPayoutCount + ' pesanan belum cair. ';
        }
      } else {
        tone = 'ok';
        note = 'Tidak ada selisih di luar toleransi. ';
      }

      note += 'Potongan efektif ' + OrdersLib.formatPercent(summary.effectiveFeeRate) +
        ' dari nilai pesanan.';
      if (summary.pendingCount > 0) {
        note += ' ' + summary.pendingCount + ' pesanan masih diproses.';
      }
    }

    if (summary.invalid > 0) {
      note += ' ' + summary.invalid + ' data rusak diabaikan.';
    }

    verdict.classList.add('verdict--' + tone);
    byId('verdict-title').textContent = title;
    byId('verdict-note').textContent = note;
  }

  function render() {
    const result = OrdersLib.evaluateOrders(state.orders, state.settings);
    const summary = result.summary;

    renderVerdict(summary);
    byId('stat-orders').textContent = OrdersLib.formatNumber(summary.totalOrders);
    byId('stat-gross').textContent = OrdersLib.formatRupiah(summary.grossTotal);
    byId('stat-payout').textContent = OrdersLib.formatRupiah(summary.payoutTotal);
    byId('order-count').textContent = summary.totalOrders + ' pesanan';

    const dataNote = byId('data-note');
    if (summary.invalid > 0) {
      dataNote.textContent = summary.invalid +
        ' data pesanan rusak diabaikan. Hapus semua lalu impor ulang bila perlu.';
      dataNote.hidden = false;
    } else {
      dataNote.hidden = true;
    }

    renderOrderList(result.orders);
  }

  async function handleFiles() {
    const input = byId('file-input');
    const note = byId('import-note');
    const files = Array.from(input.files || []);

    if (files.length === 0) {
      setNote(note, 'Pilih minimal satu file CSV.', true);
      return;
    }

    const channel = byId('channel-select').value;
    let added = 0;
    let duplicates = 0;
    let failed = 0;
    let mapped = 0;
    const details = [];

    for (const file of files) {
      let text;
      try {
        text = await readFileText(file);
      } catch (error) {
        failed += 1;
        details.push(file.name + ': ' + error.message);
        continue;
      }

      const inspection = OrdersLib.inspectCsv(text);
      if (inspection.error) {
        failed += 1;
        details.push(file.name + ': ' + inspection.error);
        continue;
      }

      if (inspection.problems.length > 0) {
        createPending(text, file.name, inspection, channel);
        mapped += 1;
        continue;
      }

      const outcome = await applyImport(
        text, channel, inspection.mapping, file.name
      );
      added += outcome.merged.added;
      duplicates += outcome.merged.duplicates.length;
      failed += outcome.result.errors.length;
      outcome.result.errors.slice(0, 2).forEach(function (item) {
        details.push(file.name + ' baris ' + item.line + ': ' + item.message);
      });
    }

    input.value = '';
    renderPendingMappings();
    render();

    const parts = [];
    if (added > 0) parts.push(added + ' pesanan ditambahkan');
    if (duplicates > 0) parts.push(duplicates + ' duplikat dilewati');
    if (mapped > 0) parts.push(mapped + ' file perlu pemetaan kolom');
    if (failed > 0) {
      parts.push(failed + ' masalah impor');
      if (details.length > 0) parts.push(details.slice(0, 3).join('; '));
    }
    if (parts.length === 0) parts.push('Tidak ada perubahan');

    setNote(note, parts.join('. ') + '.', failed > 0);
  }

  async function handlePaste() {
    const note = byId('paste-note');
    const text = byId('csv-input').value;

    if (!text.trim()) {
      setNote(note, 'Tempel isi CSV terlebih dahulu.', true);
      return;
    }

    const inspection = OrdersLib.inspectCsv(text);
    if (inspection.error) {
      setNote(note, inspection.error, true);
      return;
    }

    if (inspection.problems.length > 0) {
      createPending(text, 'Tempel CSV', inspection, byId('channel-select').value);
      renderPendingMappings();
      setNote(
        note,
        'Kolom belum lengkap. Lengkapi pemetaan di bagian Pemetaan kolom.',
        true
      );
      return;
    }

    const outcome = await applyImport(
      text, byId('channel-select').value, inspection.mapping, 'Tempel CSV'
    );
    byId('csv-input').value = '';
    render();
    setNote(
      note,
      formatImportOutcome(outcome),
      outcome.result.errors.length > 0
    );
  }

  async function handleMappingClick(event) {
    const submit = event.target.closest('button[data-map-submit]');
    const cancel = event.target.closest('button[data-map-cancel]');

    if (cancel) {
      state.pending = state.pending.filter(function (item) {
        return item.id !== cancel.dataset.mapCancel;
      });
      renderPendingMappings();
      if (state.pending.length === 0) {
        setNote(byId('mapping-note'), 'Pemetaan dibatalkan.', false);
      }
      return;
    }

    if (!submit) return;

    const card = submit.closest('[data-pending]');
    const pending = state.pending.find(function (item) {
      return item.id === submit.dataset.mapSubmit;
    });
    if (!card || !pending) return;

    const mapping = {};
    card.querySelectorAll('select[data-field]').forEach(function (select) {
      mapping[select.dataset.field] = Number(select.value);
    });

    const problems = OrdersLib.mappingProblems(mapping);
    if (problems.length > 0) {
      setNote(
        card.querySelector('[data-map-note]'),
        problems.join('. ') + '.',
        true
      );
      return;
    }

    const outcome = await applyImport(
      pending.text, pending.channel, mapping, pending.name
    );

    if (outcome.result.errors.length > 0 && outcome.result.orders.length === 0) {
      setNote(
        card.querySelector('[data-map-note]'),
        formatImportOutcome(outcome),
        true
      );
      return;
    }

    if (pending.name === 'Tempel CSV') {
      byId('csv-input').value = '';
    }

    state.pending = state.pending.filter(function (item) {
      return item.id !== pending.id;
    });
    renderPendingMappings();
    render();
    setNote(
      byId('import-note'),
      formatImportOutcome(outcome),
      outcome.result.errors.length > 0
    );
  }

  async function handleSettingsSubmit(event) {
    event.preventDefault();
    state.settings = OrdersLib.normalizeSettings({
      tolerance: Number(byId('tolerance').value)
    });
    await writeStorage({ [STORAGE_SETTINGS]: state.settings });
    renderSettings();
    render();
    setNote(byId('settings-note'), 'Pengaturan disimpan dan langsung dipakai.', false);
  }

  async function handleSample() {
    if (state.orders.length > 0) {
      const approved = window.confirm(
        'Ganti daftar pesanan saat ini dengan 7 contoh pesanan?'
      );
      if (!approved) return;
    }

    state.orders = OrdersLib.buildSampleOrders(Date.now());
    await writeStorage({ [STORAGE_ORDERS]: state.orders });
    render();
    setNote(byId('import-note'), '7 contoh pesanan dimuat.', false);
  }

  async function handleExport() {
    if (state.orders.length === 0) {
      setNote(byId('import-note'), 'Belum ada pesanan untuk diekspor.', true);
      return;
    }

    const csv = OrdersLib.toCsv(state.orders, state.settings);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pesanan-gabungan-' + todayKey() + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNote(byId('import-note'), 'File CSV hasil gabungan diunduh.', false);
  }

  async function handleClear() {
    if (state.orders.length === 0) return;
    const approved = window.confirm(
      'Hapus semua pesanan dari daftar? Tindakan ini tidak bisa dibatalkan.'
    );
    if (!approved) return;

    state.orders = [];
    await writeStorage({ [STORAGE_ORDERS]: state.orders });
    render();
    setNote(byId('import-note'), 'Semua pesanan dihapus.', false);
  }

  async function handleOrderListClick(event) {
    const remove = event.target.closest('button[data-remove]');
    if (!remove) return;

    state.orders = state.orders.filter(function (item) {
      return item.id !== remove.dataset.remove;
    });
    await writeStorage({ [STORAGE_ORDERS]: state.orders });
    render();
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
    byId('file-button').addEventListener('click', handleFiles);
    byId('paste-button').addEventListener('click', handlePaste);
    byId('settings-form').addEventListener('submit', handleSettingsSubmit);
    byId('sample-button').addEventListener('click', handleSample);
    byId('export-button').addEventListener('click', handleExport);
    byId('clear-button').addEventListener('click', handleClear);
    byId('order-list').addEventListener('click', handleOrderListClick);
    byId('mapping-list').addEventListener('click', handleMappingClick);
  }

  async function init() {
    await loadState();
    renderSettings();
    applyThemeLabel();
    bindEvents();
    renderPendingMappings();
    render();
  }

  init();
})();
