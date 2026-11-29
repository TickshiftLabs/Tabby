// TEST HELPER — loads Tabby's plain-global scripts into one Node vm context
// with an in-memory chrome.storage.local, so pure and storage code can be
// tested without a browser.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

const ROOT = path.join(__dirname, "..", "..");

function loadScripts(...relativePaths) {
  // What is really on "disk": exactly what the code under test wrote.
  const raw = {};
  // Readable copies of anything stored encrypted, so tests can assert on the
  // data itself. Opened here with Node's own crypto, independently of the
  // code under test, which also checks the stored format.
  const opened = {};

  const isSealed = (value) => Boolean(value) && typeof value === "object" && value.tabbySealed === 1;

  async function openSealed(envelope) {
    const key = await webcrypto.subtle.importKey("raw", Buffer.from(raw.tabby_key.k, "base64"), "AES-GCM", false, ["decrypt"]);
    const plain = await webcrypto.subtle.decrypt(
      { name: "AES-GCM", iv: Buffer.from(envelope.iv, "base64") },
      key,
      Buffer.from(envelope.data, "base64")
    );
    return JSON.parse(Buffer.from(plain).toString("utf8"));
  }

  // `store.tabby_snapshots` reads the data whether it is stored plain or encrypted.
  const store = new Proxy(raw, {
    get: (target, key) => (isSealed(target[key]) && key in opened ? opened[key] : target[key]),
    set: (target, key, value) => {
      target[key] = value;
      delete opened[key];
      return true;
    },
    deleteProperty: (target, key) => {
      delete target[key];
      delete opened[key];
      return true;
    },
  });

  const pick = (keys) => {
    if (keys === undefined || keys === null) return structuredClone(raw);
    const list = Array.isArray(keys) ? keys : [keys];
    const out = {};
    for (const key of list) {
      if (key in raw) out[key] = structuredClone(raw[key]);
    }
    return out;
  };

  const chrome = {
    runtime: { id: "tabbyid" },
    storage: {
      local: {
        get: async (keys) => pick(keys),
        set: async (obj) => {
          for (const [key, value] of Object.entries(obj)) {
            raw[key] = structuredClone(value);
            delete opened[key];
          }
          for (const key of Object.keys(obj)) {
            if (isSealed(raw[key])) {
              try {
                opened[key] = await openSealed(raw[key]);
              } catch {
                delete opened[key];
              }
            }
          }
        },
        remove: async (keys) => {
          const list = Array.isArray(keys) ? keys : [keys];
          for (const key of list) {
            delete raw[key];
            delete opened[key];
          }
        },
      },
    },
  };

  const context = vm.createContext({
    chrome, URL, URLSearchParams, console, structuredClone, setTimeout, clearTimeout,
    crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob,
  });

  // One combined script, so top-level const/function declarations share scope.
  const source = relativePaths
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), "utf8"))
    .join("\n;\n");
  vm.runInContext(source, context, { filename: relativePaths.join("+") });

  return {
    store,
    raw, // exactly what was written, encrypted or not
    chrome, // tests may attach further fakes, e.g. chrome.tabs
    evaluate: (expr) => vm.runInContext(expr, context),
  };
}

module.exports = { loadScripts };
