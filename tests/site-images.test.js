// The landing page (site/) and the README offer every screenshot and the demo animation as AVIF first, keeping the
// JPEG or GIF as the fallback: browsers that read AVIF (all current ones) get the much smaller file.
// The share picture (og.png) and the icon are left alone: link previews and icons need their formats.
// Each AVIF is made from its original and committed beside it.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, existsSync } = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const avifFor = (src) => src.replace(/\.(jpg|png|gif)$/, '.avif');

function pictures(html, pattern) {
  return [...html.matchAll(new RegExp(`<img[^>]*src="(${pattern})"`, 'g'))].map((m) => ({ src: m[1], at: m.index }));
}

function offeredFirst(html, at, avif) {
  const before = html.slice(Math.max(0, at - 200), at);
  return before.endsWith(`<source type="image/avif" srcset="${avif}">`);
}

test('the landing page offers every screenshot as AVIF first', () => {
  const html = read('site/index.html');
  const shots = pictures(html, '[a-z-]+\\.jpg');
  assert.ok(shots.length >= 6);
  for (const { src, at } of shots) {
    assert.ok(offeredFirst(html, at, avifFor(src)), `${src} has no AVIF offered first`);
    assert.ok(existsSync(path.join(root, 'site', avifFor(src))), `site/${avifFor(src)} is missing`);
  }
});

test('the README offers every screenshot and the demo animation as AVIF first', () => {
  const md = read('README.md');
  assert.doesNotMatch(md, /!\[[^\]]*\]\((site|docs)\/[^)]+\.(jpg|gif)\)/, 'a markdown image cannot offer AVIF; use <picture>');
  const shots = pictures(md, '(?:site|docs)/[a-z-]+\\.(?:jpg|gif)');
  assert.ok(shots.length >= 7);
  for (const { src, at } of shots) {
    assert.ok(offeredFirst(md, at, avifFor(src)), `${src} has no AVIF offered first`);
    assert.ok(existsSync(path.join(root, avifFor(src))), `${avifFor(src)} is missing`);
  }
});
