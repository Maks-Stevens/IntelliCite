// popup/popup.js — Chrome MV3 + Firefox compatible popup controller
if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  self.browser = chrome;
}

(function () {
  'use strict';

  const $sidebarStatus = document.getElementById('sidebarStatus');
  const $byokStatus = document.getElementById('byokStatus');
  const $openDocs = document.getElementById('openDocs');
  const $byokBtn = document.getElementById('byokSettings');

  async function checkSidebarStatus() {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (!tab?.url) {
        $sidebarStatus.textContent = 'unknown';
        $sidebarStatus.className = 'value muted';
        return;
      }
      if (/https:\/\/docs\.google\.com\/document\/(d|u)\//.test(tab.url)) {
        $sidebarStatus.textContent = 'Active on this tab';
        $sidebarStatus.className = 'value ok';
      } else {
        $sidebarStatus.textContent = 'Open a Google Doc';
        $sidebarStatus.className = 'value warn';
      }
    } catch {
      $sidebarStatus.textContent = 'Unavailable';
      $sidebarStatus.className = 'value warn';
    }
  }

  async function checkByokStatus() {
    try {
      const data = await browser.storage.local.get('byok');
      const byok = data.byok;
      if (byok?.enabled && byok.apiKey) {
        $byokStatus.textContent = byok.model || 'Custom BYOK';
        $byokStatus.className = 'value ok';
      } else {
        $byokStatus.textContent = 'Alignment Engine (no key)';
        $byokStatus.className = 'value muted';
      }
    } catch {}
  }

  $openDocs.addEventListener('click', () => {
    browser.tabs.create({ url: 'https://docs.google.com/document/u/0/' });
    window.close();
  });

  $byokBtn.addEventListener('click', async () => {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab?.id && tab.url && /docs\.google\.com\/document\//.test(tab.url)) {
        await browser.tabs.sendMessage(tab.id, { type: 'OPEN_BYOK_MODAL' });
        window.close();
        return;
      }
    } catch {}
    browser.tabs.create({ url: 'https://docs.google.com/document/u/0/' });
    window.close();
  });

  checkSidebarStatus();
  checkByokStatus();
})();
