'use strict';

importScripts('lib/listing-copy.js');

const ListingsLib = self.ListingsLib;
const HIGH_COLOR = '#b8431c';

function buildReport(draft, settings) {
  if (!draft || typeof draft !== 'object') return null;
  const title = typeof draft.title === 'string' ? draft.title : '';
  const description = typeof draft.description === 'string' ? draft.description : '';
  if (!title.trim() && !description.trim()) return null;

  const input = { title: title, description: description };
  if (ListingsLib.validateDraft(input).length > 0) return null;

  try {
    return ListingsLib.analyzeCopy(input, settings);
  } catch (error) {
    return null;
  }
}

function refreshBadge() {
  chrome.storage.local.get(['draft', 'settings'], function (data) {
    const report = buildReport(data.draft, data.settings);
    const highCount = report ? report.counts.high : 0;

    if (highCount > 0) {
      chrome.action.setBadgeText({ text: String(highCount) });
      chrome.action.setBadgeBackgroundColor({ color: HIGH_COLOR });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }

    let title = 'Pemeriksa Kata Terlarang';
    if (!report) {
      title += ': belum ada teks diperiksa';
    } else {
      title += ': skor ' + report.riskScore + '/100, ' + highCount +
        ' temuan tinggi dari ' + report.findings.length + ' temuan';
    }
    chrome.action.setTitle({ title: title });
  });
}

chrome.runtime.onInstalled.addListener(function () {
  refreshBadge();
});

chrome.runtime.onStartup.addListener(function () {
  refreshBadge();
});

chrome.storage.onChanged.addListener(function (changes, areaName) {
  if (areaName === 'local' && (changes.draft || changes.settings)) {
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
