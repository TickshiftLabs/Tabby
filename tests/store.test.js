const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadScripts } = require("./helpers/load");

const STORAGE = ["lib/urls.js", "lib/domains.js", "storage/store.js", "storage/dedup.js", "storage/snapshots.js", "storage/trash.js", "storage/folders.js"];
const load = () => loadScripts(...STORAGE);

const SECRET = "https://private.example/letters?to=someone";
const snapshot = { id: "a", createdAt: 1, customName: "Secret plans", tabs: [{ url: SECRET, title: "Dear someone", domain: "private.example" }] };
const onDisk = (ctx) => JSON.stringify(ctx.raw);

test("saved data is not readable on disk", async () => {
  const ctx = load();
  await ctx.evaluate(`tabbyStore.set({ tabby_snapshots: [${JSON.stringify(snapshot)}], tabby_folders: [{ id: "f", name: "Secret folder" }], tabby_trash: [] })`);

  for (const text of ["private.example", "Dear someone", "Secret plans", "Secret folder"]) {
    assert.equal(onDisk(ctx).includes(text), false, `"${text}" is readable on disk`);
  }
  assert.equal(ctx.raw.tabby_snapshots.tabbySealed, 1);
});

test("what is written can be read back unchanged", async () => {
  const ctx = load();
  await ctx.evaluate(`tabbyStore.set({ tabby_snapshots: [${JSON.stringify(snapshot)}] })`);
  const back = JSON.parse(await ctx.evaluate('tabbyStore.get("tabby_snapshots").then(JSON.stringify)'));
  assert.deepEqual(back, { tabby_snapshots: [snapshot] });
});

test("data stored before encryption existed is still read", async () => {
  const ctx = load();
  ctx.raw.tabby_snapshots = [snapshot];
  const back = JSON.parse(await ctx.evaluate('getAllSnapshots().then(JSON.stringify)'));
  assert.deepEqual(back, [snapshot]);
});

test("sealStoredData encrypts data that was stored plain, without changing it", async () => {
  const ctx = load();
  ctx.raw.tabby_snapshots = [snapshot];
  ctx.raw.tabby_trash = [];
  ctx.raw.tabby_theme = "dark";

  const sealed = JSON.parse(await ctx.evaluate("sealStoredData().then(JSON.stringify)"));

  assert.deepEqual(sealed.sort(), ["tabby_snapshots", "tabby_trash"]);
  assert.equal(onDisk(ctx).includes("private.example"), false);
  assert.deepEqual(ctx.store.tabby_snapshots, [snapshot]);
  assert.equal(ctx.raw.tabby_theme, "dark");
});

test("sealStoredData does nothing the second time", async () => {
  const ctx = load();
  ctx.raw.tabby_snapshots = [snapshot];
  await ctx.evaluate("sealStoredData()");
  const before = onDisk(ctx);
  const sealed = JSON.parse(await ctx.evaluate("sealStoredData().then(JSON.stringify)"));
  assert.deepEqual(sealed, []);
  assert.equal(onDisk(ctx), before);
});

test("settings that are not saved tabs stay as they are", async () => {
  const ctx = load();
  await ctx.evaluate('tabbyStore.set({ tabby_theme: "dark" })');
  assert.equal(ctx.raw.tabby_theme, "dark");
});

test("the same data is scrambled differently each time it is written", async () => {
  const ctx = load();
  await ctx.evaluate(`tabbyStore.set({ tabby_snapshots: [${JSON.stringify(snapshot)}] })`);
  const first = ctx.raw.tabby_snapshots.data;
  await ctx.evaluate(`tabbyStore.set({ tabby_snapshots: [${JSON.stringify(snapshot)}] })`);
  assert.notEqual(ctx.raw.tabby_snapshots.data, first);
});

test("the key is created once and then kept", async () => {
  const ctx = load();
  await ctx.evaluate("tabbyStore.set({ tabby_trash: [] })");
  const key = ctx.raw.tabby_key.k;
  await ctx.evaluate("tabbyStore.set({ tabby_trash: [] })");
  const again = load();
  Object.assign(again.raw, structuredClone(ctx.raw));
  await again.evaluate("tabbyStore.set({ tabby_folders: [] })");
  assert.equal(ctx.raw.tabby_key.k, key);
  assert.equal(again.raw.tabby_key.k, key);
  assert.equal(Buffer.from(key, "base64").length, 32);
});

test("damaged data is reported, never treated as empty and overwritten", async () => {
  const ctx = load();
  await ctx.evaluate(`tabbyStore.set({ tabby_snapshots: [${JSON.stringify(snapshot)}] })`);
  const damaged = { ...ctx.raw.tabby_snapshots, data: ctx.raw.tabby_snapshots.data.slice(0, -8) + "AAAAAAA=" };
  ctx.raw.tabby_snapshots = damaged;

  await assert.rejects(ctx.evaluate("getAllSnapshots()"), /could not read/i);
  await assert.rejects(ctx.evaluate('saveSnapshot([{ url: "https://new.test/", title: "New" }], "test")'), /could not read/i);
  assert.deepEqual(ctx.raw.tabby_snapshots, damaged);
});

test("a missing key is reported, and no new key is made over encrypted data", async () => {
  const ctx = load();
  await ctx.evaluate(`tabbyStore.set({ tabby_snapshots: [${JSON.stringify(snapshot)}] })`);
  const fresh = load();
  fresh.raw.tabby_snapshots = structuredClone(ctx.raw.tabby_snapshots);

  await assert.rejects(fresh.evaluate("getAllSnapshots()"), /key is missing/i);
  await assert.rejects(fresh.evaluate("tabbyStore.set({ tabby_trash: [] })"), /key is missing/i);
  assert.equal("tabby_key" in fresh.raw, false);
});

test("a tab saved through the normal path is encrypted and found again", async () => {
  const ctx = load();
  await ctx.evaluate(`saveSnapshot([{ url: "${SECRET}", title: "Dear someone" }], "test")`);
  assert.equal(onDisk(ctx).includes("private.example"), false);
  const again = await ctx.evaluate(`saveSnapshot([{ url: "${SECRET}", title: "Dear someone" }], "test")`);
  assert.equal(again.isDuplicate, true);
});

test("only the storage layer talks to browser storage about saved tabs", () => {
  const root = path.join(__dirname, "..");
  const files = ["background.js", "popup.js"];
  for (const dir of ["background", "library", "storage", "lib"]) {
    for (const name of fs.readdirSync(path.join(root, dir))) files.push(`${dir}/${name}`);
  }
  const offenders = [];
  for (const file of files.filter((f) => f.endsWith(".js") && f !== "storage/store.js")) {
    fs.readFileSync(path.join(root, file), "utf8").split("\n").forEach((line, i) => {
      if (line.includes("chrome.storage.local") && !line.includes("tabby_theme")) offenders.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(offenders, []);
});
