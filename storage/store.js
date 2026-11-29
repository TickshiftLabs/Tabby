// STORAGE LAYER — the one place that reads and writes saved tabs on disk
// Depends on: chrome.storage.local, Web Crypto (crypto.subtle)
//
// Saved snapshots, Trash and folders are encrypted before they are written,
// so they are not readable text in the browser's files. The key is created
// by Tabby and kept in the same storage, with no passphrase. That hides the
// data from tools that scan files for web addresses; it does not protect
// against a program written to find this key. Exports stay plain JSON.

// The stored items that hold saved tabs or their names. Everything else
// (the theme, for example) is stored as it is.
const SEALED_KEYS = ["tabby_snapshots", "tabby_trash", "tabby_folders"];
const STORE_KEY_NAME = "tabby_key";

let storeKeyPromise = null; // the key, once loaded in this page or worker

function bytesToBase64(bytes) {
  let binary = "";
  // In pieces, so a large library does not exceed the argument limit.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function isSealed(value) {
  return Boolean(value) && typeof value === "object" && value.tabbySealed === 1;
}

/**
 * Run fn while no other Tabby page or worker is inside the same section.
 * Without this, the popup and the background worker could each create a
 * different key on first use, and one of them would be lost.
 */
function withStoreLock(fn) {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request("tabby-store", fn);
  }
  return fn();
}

async function loadOrCreateStoreKey() {
  return withStoreLock(async () => {
    const stored = await chrome.storage.local.get([STORE_KEY_NAME, ...SEALED_KEYS]);
    let record = stored[STORE_KEY_NAME];

    if (!record) {
      // Never make a new key over data that an older key encrypted: that
      // would let later writes replace data that might still be recoverable.
      if (SEALED_KEYS.some((name) => isSealed(stored[name]))) {
        throw new Error("Tabby's saved data is encrypted, but its key is missing.");
      }
      record = { v: 1, k: bytesToBase64(crypto.getRandomValues(new Uint8Array(32))) };
      await chrome.storage.local.set({ [STORE_KEY_NAME]: record });
    }

    return crypto.subtle.importKey("raw", base64ToBytes(record.k), "AES-GCM", false, ["encrypt", "decrypt"]);
  });
}

function getStoreKey() {
  if (!storeKeyPromise) {
    storeKeyPromise = loadOrCreateStoreKey().catch((err) => {
      storeKeyPromise = null;
      throw err;
    });
  }
  return storeKeyPromise;
}

async function sealValue(value) {
  const key = await getStoreKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  return { tabbySealed: 1, iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(cipher)) };
}

async function openValue(envelope) {
  const key = await getStoreKey();
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(envelope.iv) },
      key,
      base64ToBytes(envelope.data)
    );
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    // Callers must see this as a failure, never as "nothing saved": treating
    // it as empty would let the next save overwrite everything.
    throw new Error("Tabby could not read its saved data.");
  }
}

/**
 * Used exactly like chrome.storage.local.get / set, for saved tabs.
 * Data that was stored before encryption existed is still read as it is.
 */
const tabbyStore = {
  async get(keys) {
    const stored = await chrome.storage.local.get(keys);
    for (const name of SEALED_KEYS) {
      if (isSealed(stored[name])) stored[name] = await openValue(stored[name]);
    }
    return stored;
  },

  async set(items) {
    const toWrite = { ...items };
    for (const name of SEALED_KEYS) {
      if (name in toWrite) toWrite[name] = await sealValue(toWrite[name]);
    }
    // One write, so several items change together or not at all. It waits
    // its turn behind sealStoredData, so that step can never put an older
    // copy back over this one.
    await withStoreLock(() => chrome.storage.local.set(toWrite));
  },
};

/**
 * Encrypt anything that was stored plain by an earlier version.
 * Safe to call at every start: it does nothing once the data is encrypted.
 * @returns {Promise<string[]>} the stored items it encrypted
 */
async function sealStoredData() {
  await getStoreKey();
  return withStoreLock(async () => {
    const stored = await chrome.storage.local.get(SEALED_KEYS);
    const toWrite = {};
    for (const name of SEALED_KEYS) {
      if (name in stored && !isSealed(stored[name])) toWrite[name] = await sealValue(stored[name]);
    }
    const names = Object.keys(toWrite);
    if (names.length > 0) await chrome.storage.local.set(toWrite);
    return names;
  });
}
