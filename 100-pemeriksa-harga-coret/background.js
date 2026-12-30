'use strict';

importScripts('lib/harga-coret.js');

const StrikethroughLib = self.StrikethroughLib;
const EMBER_COLOR = '#b8431c';
const OK_COLOR = '#15803d';
const SIGNAL_COLOR = '#2231dd';

function buildReport(state) {
  if (!state || typeof state !== 'object') return null;
  const normalized = StrikethroughLib.normalizeState(state);
  if (StrikethroughLib.validateInput(normalized.input).length > 0) return null;

  try {
    return StrikethroughLib.analyzeStrikethrough(normalized.input);
  } catch (error) {
    return null;
  }
}

function refreshBadge() {
  chrome.storage.local.get([StrikethroughLib.STORAGE_KEY], function (data) {
    const report = buildReport(data[StrikethroughLib.STORAGE_KEY]);

    if (!report) {
      chrome.action.setBadgeText({ text: '' });
      chrome.action.setTitle({ title: 'Pemeriksa Harga Coret: belum ada data' });
      return;
    }

    if (report.status === 'sehat') {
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
      title: 'Pemeriksa Harga Coret: ' + report.statusLabel +
        ', diskon jujur ' + StrikethroughLib.formatPercent(report.honestDiscountPct) +
        ', margin ' + StrikethroughLib.formatPercent(report.marginPct)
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
  if (areaName === 'local' && changes[StrikethroughLib.STORAGE_KEY]) {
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
