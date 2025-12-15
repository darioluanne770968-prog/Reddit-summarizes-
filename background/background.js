// Reddit AI Assistant - Background Service Worker

// Listen for extension installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('Reddit AI Assistant installed');

    // Set default settings
    chrome.storage.local.set({
      settings: {
        autoAnalyze: false,
        language: 'zh-CN',
        theme: 'auto'
      }
    });
  }
});

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'openSettings') {
    chrome.runtime.openOptionsPage();
    sendResponse({ success: true });
  }

  if (request.action === 'getSettings') {
    chrome.storage.local.get(['settings'], (result) => {
      sendResponse({ success: true, settings: result.settings });
    });
    return true; // Keep message channel open
  }

  if (request.action === 'saveSettings') {
    chrome.storage.local.set({ settings: request.settings }, () => {
      sendResponse({ success: true });
    });
    return true;
  }

  return true;
});

// Context menu for quick analysis (optional feature)
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'reddit-ai-analyze',
    title: '使用 Reddit AI 分析',
    contexts: ['page'],
    documentUrlPatterns: ['https://www.reddit.com/*', 'https://old.reddit.com/*']
  });

  chrome.contextMenus.create({
    id: 'reddit-ai-translate',
    title: '翻译选中文本',
    contexts: ['selection'],
    documentUrlPatterns: ['https://www.reddit.com/*', 'https://old.reddit.com/*']
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'reddit-ai-analyze') {
    // Open popup or trigger analysis
    chrome.action.openPopup();
  }

  if (info.menuItemId === 'reddit-ai-translate') {
    // Send selected text to content script for translation
    chrome.tabs.sendMessage(tab.id, {
      action: 'translateSelection',
      text: info.selectionText
    });
  }
});

// Badge to show extension status
function updateBadge(tabId, isReddit) {
  if (isReddit) {
    chrome.action.setBadgeText({ text: 'ON', tabId });
    chrome.action.setBadgeBackgroundColor({ color: '#10b981', tabId });
  } else {
    chrome.action.setBadgeText({ text: '', tabId });
  }
}

// Check if current tab is Reddit
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    const isReddit = tab.url.includes('reddit.com');
    updateBadge(tabId, isReddit);
  }
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (tab.url) {
      const isReddit = tab.url.includes('reddit.com');
      updateBadge(activeInfo.tabId, isReddit);
    }
  });
});

console.log('Reddit AI Assistant: Background service worker loaded');
