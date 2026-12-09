'use strict';

importScripts('lib/orders.js');

const OrdersLib = self.OrdersLib;
const ATTENTION_COLOR = '#b8431c';

function refreshBadge() {
  chrome.storage.local.get(['orders', 'settings'], function (data) {
    const result = OrdersLib.evaluateOrders(
      Array.isArray(data.orders) ? data.orders : [],
      data.settings
    );
    const summary = result.summary;

    if (summary.attentionCount > 0) {
      chrome.action.setBadgeText({ text: String(summary.attentionCount) });
      chrome.action.setBadgeBackgroundColor({ color: ATTENTION_COLOR });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }

    let title = 'Penggabung Ekspor Pesanan';
    if (summary.totalOrders === 0) {
      title += ': belum ada pesanan';
    } else {
      title += ': ' + summary.attentionCount + ' perlu dicek dari ' +
        summary.totalOrders + ' pesanan, selisih ' +
        OrdersLib.formatRupiah(summary.mismatchAmount);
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
  if (areaName === 'local' && (changes.orders || changes.settings)) {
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
