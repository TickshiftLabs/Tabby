// BACKGROUND INITIALIZATION — service worker entry point
// Depends on: background/contextMenu.js

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenus();
});

// Setup click handlers immediately (they need to be registered for the menu to work)
setupContextMenuHandlers();
