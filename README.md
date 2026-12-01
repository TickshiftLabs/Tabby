<h1><img src="icons/icon.svg" alt="" width="40" height="40" align="absmiddle">&nbsp;Tabby</h1>

**[tabby.tickshift.dev →](https://tabby.tickshift.dev)** &nbsp;·&nbsp; [Watch the 1-minute film ▶](https://www.youtube.com/watch?v=8vyfMGe5Blo)

<picture><source type="image/avif" srcset="docs/demo.avif"><img src="docs/demo.gif" alt="Saving a window of tabs with Tabby, opening it in the Library and searching it"></picture>

Tabby is a local-first browser extension that turns open tabs into a calm,
searchable memory system. It treats tabs as unfinished thinking, not clutter.

If you keep dozens (or hundreds) of tabs open because they represent research,
ideas, or tasks in-progress, Tabby helps you capture that context without guilt
and retrieve it later.

## Why Tabby

Most tab managers are good at emergency storage but weak at retrieval. They
store flat lists of links with little context, which makes it hard to find what
you saved. Tabby focuses on:

- Context preservation (snapshots of mental state)
- Domain-aware organization
- Fast search and retrieval
- ADHD-friendly defaults
- Local-only storage, no accounts

## Features

- Save the current tab or window as a snapshot, from the popup or the right-click menu
- Library page with three panes: places, snapshots, and the selected snapshot's tabs
- Search by title, domain, or URL
- Folders and stars
- Open a saved tab with one click; it moves to Trash, with Undo
- Restore a whole snapshot, including its Chrome tab groups
- Tidy up: close open tabs that are already saved or open more than once
- Trash with restore and empty controls
- Export and import (JSON)

## Screenshots

The Library: places on the left, snapshots in the middle, the selected
snapshot's tabs on the right.

<picture><source type="image/avif" srcset="site/library-light.avif"><picture><source type="image/avif" srcset="site/library-light.avif"><img src="site/library-light.jpg" alt="The Library in the light theme"></picture></picture>

<picture><source type="image/avif" srcset="site/library-dark.avif"><picture><source type="image/avif" srcset="site/library-dark.avif"><img src="site/library-dark.jpg" alt="The Library in the dark theme"></picture></picture>

The popup: save the current window or tab, and see which sites your open
tabs belong to.

<p>
  <picture><source type="image/avif" srcset="site/popup-light.avif"><img src="site/popup-light.jpg" alt="The popup in the light theme" width="320"></picture>
  <picture><source type="image/avif" srcset="site/popup-dark.avif"><img src="site/popup-dark.jpg" alt="The popup in the dark theme" width="320"></picture>
</p>

Search across every saved tab by title, site or address.

<picture><source type="image/avif" srcset="site/search.avif"><picture><source type="image/avif" srcset="site/search.avif"><img src="site/search.jpg" alt="Searching saved tabs"></picture></picture>

Tidy up: close open tabs that are already saved, or open more than once.

<picture><source type="image/avif" srcset="site/tidy-up.avif"><picture><source type="image/avif" srcset="site/tidy-up.avif"><img src="site/tidy-up.jpg" alt="Tidy up"></picture></picture>

The screenshots use made-up sample data.

## Install (Unpacked)

1. Open `chrome://extensions` (or `brave://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder.
4. Pin Tabby to the toolbar for quick access.

## Usage

1. Click the Tabby icon and choose **Save this window** or **Save just this tab**.
   The same actions are in the page's right-click menu.
2. Choose **Open Tabby** to browse, search, and restore what you saved.
3. Use **Tidy up** to close open tabs that are already saved.

## Privacy & Security

- No backend, no accounts, no cloud sync.
- All data is stored locally using `chrome.storage.local`.
- Saved tabs, Trash and folder names are encrypted before they are written, so
  they are not readable text in the browser's files. Tabby creates the key itself
  and keeps it in the same storage, with no passphrase. This hides your saved
  tabs from tools that scan files for web addresses; it is not protection against
  a program written to find that key.
- Exports are plain JSON, so you can always read and back up your own data. Keep
  export files somewhere you trust.
- The extension requests no host permissions and sends your data nowhere.
- Site icons shown next to saved tabs are loaded from the addresses your
  browser recorded for them, so displaying a saved tab's icon contacts
  that site.

## Architecture

High-level flow:

Browser Tabs → Snapshot Engine → Local Storage → Library UI

Key decisions:

- Local-only storage for transparency and user control
- Encrypted at rest, with plain JSON exports for inspection and backups
- No network access: the extension requests no host permissions

## Project Structure

```
.
├─ background/        # Service worker modules (save actions, context menus)
├─ icons/             # Extension icons
├─ lib/               # Pure helper utilities (urls, domains, dates)
├─ library/           # Library page modules (model, render, actions, tidy, settings)
├─ site/              # The landing page at tabby.tickshift.dev and its pictures (not part of the extension)
├─ storage/           # Local storage layer (encryption, snapshots, folders, trash)
├─ tests/             # Node tests for the pure logic and storage layer
├─ background.js      # MV3 service worker entry
├─ manifest.json      # Extension manifest
├─ popup.html         # Popup UI
├─ popup.js           # Popup logic
├─ library.html       # Library page
├─ wrangler.jsonc     # Publishes site/ as the landing page
└─ README.md
```

## Roadmap

- Search and filtering improvements
- Parked for now, to return later: tags, notes and topics

## Development Notes

- Manifest V3 extension (Chrome/Chromium-based browsers).
- No build step required.
- UI assets live in `popup.*`, `library.*` and `library/`.
- Run the tests with `node --test tests/` (no dependencies to install).
- `site/` and `wrangler.jsonc` are the landing page, not the extension. Leave them and
  `tests/` out of any zip you upload to an extension store.

## Contributing

Issues and PRs are welcome. Please keep changes in the spirit of the project:
local-only, nothing removed without a way back, and no surprises.

## License

MIT. See `LICENSE`.
