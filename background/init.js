// BACKGROUND INITIALIZATION — service worker entry point
// Depends on: background/contextMenu.js, storage/store.js

// Encrypt anything an earlier version stored as plain text. Does nothing
// once that is done.
function sealInBackground() {
  sealStoredData().catch((err) => console.warn("[Tabby] Could not encrypt stored data:", err));
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenus();
  sealInBackground();
});

chrome.runtime.onStartup.addListener(sealInBackground);

// Setup click handlers immediately (they need to be registered for the menu to work)
setupContextMenuHandlers();
