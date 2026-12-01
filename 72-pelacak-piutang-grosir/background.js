'use strict';

importScripts('lib/receivables.js');

const ALARM_NAME = 'receivables-check';
const OVERDUE_COLOR = '#b8431c';
const DUE_SOON_COLOR = '#2231dd';

const ReceivablesLib = self.ReceivablesLib;

function ensureAlarm() {
  chrome.alarms.get(ALARM_NAME, function (alarm) {
    if (!alarm) {
      chrome.alarms.create(ALARM_NAME, { periodInMinutes: 60 });
    }
  });
}

function refreshBadge() {
  chrome.storage.local.get(['invoices', 'settings'], function (data) {
    const invoices = Array.isArray(data.invoices) ? data.invoices : [];
    const result = ReceivablesLib.evaluateInvoices(
      invoices, data.settings, Date.now()
    );
    const summary = result.summary;

    if (summary.overdueCount > 0) {
      chrome.action.setBadgeText({ text: String(summary.overdueCount) });
      chrome.action.setBadgeBackgroundColor({ color: OVERDUE_COLOR });
    } else if (summary.dueSoonCount > 0) {
      chrome.action.setBadgeText({ text: String(summary.dueSoonCount) });
      chrome.action.setBadgeBackgroundColor({ color: DUE_SOON_COLOR });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }

    let title = 'Pelacak Piutang Grosir';
    if (summary.totalInvoices === 0) {
      title += ': belum ada faktur';
    } else {
      title += ': ' + summary.overdueCount + ' terlambat, ' +
        summary.dueSoonCount + ' jatuh tempo, sisa ' +
        ReceivablesLib.formatRupiah(summary.totalOutstanding);
    }
    chrome.action.setTitle({ title: title });
  });
}

chrome.runtime.onInstalled.addListener(function () {
  ensureAlarm();
  refreshBadge();
});

chrome.runtime.onStartup.addListener(function () {
  ensureAlarm();
  refreshBadge();
});

chrome.alarms.onAlarm.addListener(function (alarm) {
  if (alarm.name === ALARM_NAME) refreshBadge();
});

chrome.storage.onChanged.addListener(function (changes, areaName) {
  if (areaName === 'local' && (changes.invoices || changes.settings)) {
    refreshBadge();
  }
});

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message && message.type === 'refresh-badge') {
    refreshBadge();
    sendResponse({ ok: true });
  }
});

ensureAlarm();
refreshBadge();
