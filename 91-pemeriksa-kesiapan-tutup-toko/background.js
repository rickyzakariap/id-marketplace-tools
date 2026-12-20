'use strict';

importScripts('lib/store-closure.js');

const ClosureLib = self.StoreClosureLib;
const EMBER_COLOR = '#b8431c';
const OK_COLOR = '#15803d';
const SIGNAL_COLOR = '#2231dd';

function buildReport(state) {
  if (!state || typeof state !== 'object') return null;
  const normalized = ClosureLib.normalizeState(state);
  if (ClosureLib.validateInput(normalized.input).length > 0) return null;

  try {
    return ClosureLib.analyzeClosure(normalized.input, normalized.checklist);
  } catch (error) {
    return null;
  }
}

function refreshBadge() {
  chrome.storage.local.get([ClosureLib.STORAGE_KEY], function (data) {
    const report = buildReport(data[ClosureLib.STORAGE_KEY]);

    if (!report) {
      chrome.action.setBadgeText({ text: '' });
      chrome.action.setTitle({ title: 'Pemeriksa Kesiapan Tutup Toko: belum ada rencana' });
      return;
    }

    if (report.criticalMissing > 0) {
      chrome.action.setBadgeText({ text: String(report.criticalMissing) });
      chrome.action.setBadgeBackgroundColor({ color: EMBER_COLOR });
    } else if (report.status === 'siap') {
      chrome.action.setBadgeText({ text: 'OK' });
      chrome.action.setBadgeBackgroundColor({ color: OK_COLOR });
    } else {
      chrome.action.setBadgeText({ text: String(report.score) });
      chrome.action.setBadgeBackgroundColor({ color: SIGNAL_COLOR });
    }

    chrome.action.setTitle({
      title: 'Pemeriksa Kesiapan Tutup Toko: skor ' + report.score + '/100, ' +
        report.statusLabel + ', ' + report.criticalMissing + ' item kritis belum selesai'
    });
  });
}

chrome.runtime.onInstalled.addListener(function () {
  refreshBadge();
});

chrome.runtime.onStartup.addListener(function () {
  refreshBadge();
});

chrome.storage.onChanged.addListener(function (changes, areaName) {
  if (areaName === 'local' && changes[ClosureLib.STORAGE_KEY]) {
    refreshBadge();
  }
});

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message && message.type === 'refresh-badge') {
    refreshBadge();
    sendResponse({ ok: true });
  }
});

refreshBadge();
