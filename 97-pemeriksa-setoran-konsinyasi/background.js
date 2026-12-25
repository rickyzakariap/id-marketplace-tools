'use strict';

importScripts('lib/consignment.js');

const ConsignmentLib = self.ConsignmentLib;
const EMBER_COLOR = '#b8431c';
const OK_COLOR = '#15803d';
const SIGNAL_COLOR = '#2231dd';

function buildReport(state) {
  if (!state || typeof state !== 'object') return null;
  const normalized = ConsignmentLib.normalizeState(state);
  if (ConsignmentLib.validateInput(normalized.input).length > 0) return null;

  try {
    return ConsignmentLib.analyzeConsignment(normalized.input, new Date());
  } catch (error) {
    return null;
  }
}

function refreshBadge() {
  chrome.storage.local.get([ConsignmentLib.STORAGE_KEY], function (data) {
    const report = buildReport(data[ConsignmentLib.STORAGE_KEY]);

    if (!report) {
      chrome.action.setBadgeText({ text: '' });
      chrome.action.setTitle({ title: 'Pemeriksa Setoran Konsinyasi: belum ada catatan' });
      return;
    }

    if (report.status === 'cocok') {
      chrome.action.setBadgeText({ text: 'OK' });
      chrome.action.setBadgeBackgroundColor({ color: OK_COLOR });
    } else if (report.highCount > 0) {
      chrome.action.setBadgeText({ text: String(report.highCount) });
      chrome.action.setBadgeBackgroundColor({ color: EMBER_COLOR });
    } else {
      chrome.action.setBadgeText({ text: String(report.findingCount) });
      chrome.action.setBadgeBackgroundColor({ color: SIGNAL_COLOR });
    }

    chrome.action.setTitle({
      title: 'Pemeriksa Setoran Konsinyasi: ' + report.statusLabel +
        ', selisih ' + ConsignmentLib.formatRupiah(report.shortfall) +
        ', ' + report.findingCount + ' temuan'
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
  if (areaName === 'local' && changes[ConsignmentLib.STORAGE_KEY]) {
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
