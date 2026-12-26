# Changelog

## 1.4.3 — 2026-12-26

- **An unreadable catalog is never overwritten.** Closing a damaged, half-synchronized or newer-schema `.imagelib` used to replace the whole file with `null`. It now stays byte for byte as it was.
- **Renamed and moved folders keep their images.** Images, thumbnails, versions, links, notes and details follow vault renames in every library, whether open, closed or in a tab that has not loaded yet. Undo still works afterwards.
- **Dragging an image inserts the original**, not its thumbnail, into notes and Canvas. Existing notes are not changed: search them for `.thumb.png`.
- **Imports stay in the library that received them**, even if the tab moves on to another file. The stored extension follows the actual image type, and `.jfif` files are accepted.
- **The inspector no longer loses typing.** Fields keep focus while a note synchronizes, and closing the library saves the field in use.
- **Note synchronization is safer.** Tags changed on both sides combine. An annotation with a `##` heading or an open code block is kept and reported instead of being cut or absorbing other sections. A synchronization problem is shown on the image.
- **Double-click opens the clicked image** in List, even when the selection bar appears between the two clicks.
- **Rectangle selection** follows scrolling, scrolls at the edges and can be cancelled with Escape. Sorting keeps the selection.
- **Explorer:** long note groups scroll, and `.assets` folders containing your own files stay visible.
- **Sidebar:** Properties returns after closing the library, restarting or disabling the plugin. The actions pane no longer hides the inspector, and a closed sidebar stays closed.
- **Performance:** bulk tags on images with notes write the catalog twice at most in the usual case instead of once per image, only changed cards are redrawn, and opening a large vault no longer triggers one scan per file.
- Internal: `main.js` split into modules, one queue for every catalog write, dependency-ordered bundler, tests on a host that models saving on close and rename bursts, and an installed-Obsidian suite in `tests/obsidian`.

## 1.4.2 — 2026-12-26

- Restore ordinary single-image click selection, Ctrl/Cmd toggles and Shift ranges.
- Add replacement/additive marquee selection from empty gallery space.
- Preserve native image dragging, bulk tags and zoom interactions.


## 1.4.1 — 2026-12-26

- Remove the separate selection mode; plain clicks toggle selection directly.
- Use explicit Apply/Enter handlers for bulk tags, without form submission.
- Preserve card identity on deselection and retain double-click zoom.
- Add trusted browser-input persistence coverage across all three views.


## 1.4.0 — 2026-12-26

- Add modifier-free selection mode and visual check indicators across all three views.
- Add inline bulk tags with existing-tag suggestions, merge semantics, note sync and one-step Undo.
- Add right-click Copy image to zoom, targeting the currently displayed reference.
- Update guides and release links, add feedback templates and a dated public reception check.


## 1.3.5 — 2026-11-28

- Remove duplicate padding without changing effective explorer button spacing.
- Check every flat stylesheet block for duplicate properties.


## 1.3.4 — 2026-11-28

- Replace blanket CSS resets with explicit properties.
- Use explorer classes instead of relational selectors in static and runtime styles.
- Add distributed-style regression coverage and retain grouping/unload behavior.


## 1.3.3 — 2026-11-28

- Add create/open-note and mark-detail tools to zoom, following the displayed image.
- Hide redundant note folders despite empty companion folder-note files; preserve written notes.


## 1.3.2 — 2026-11-28

- Automatically create a note when saving a marked detail, including recovery from a missing attached note.
- Reuse existing notes without overwriting their text.
- Replace hash-based default note names with a readable reference title and up to two tags.


## 1.3.1 — 2026-11-28

- Expand attached Markdown notes beneath their library in the File Explorer; retain all real file paths.
- Use readable names for new hash-named image notes and compact source links.
- Remove visible annotation markers from new notes; safely migrate standard older layouts after synchronization.
- Rename Crop to Mark detail, improve pointer handling and remove stage letterboxing.
- Test trusted mouse drags and note grouping in the isolated Linux demo.


## 1.3.0 — 2026-11-28

English-default UI with a persisted Portuguese translation; all public demo images use English. Optional Markdown image notes with two-way annotation/YAML-tag synchronization, per-field three-way merging and explicit conflict resolution. Commented reference crops append real PNG embeds to image notes without replacing originals. Multi-image creation boards generate native Canvas files with images, text snapshots and attached-note nodes. Add in-plugin release news, English/Portuguese guides, feature-specific release notes and reproducible fictional Linux browser captures. Schema 1 and existing catalogs remain compatible. See docs/releases/1.3.0.md for usage and limits.

## 1.2.1 — 2026-11-27

Remove direct Node filesystem access from the distributed plugin. Export now offers a local ZIP download (images plus optional UTF-8 metadata) or copies into a new folder inside the vault using only Vault APIs. Native image copy and reveal-in-folder remain explicit user actions. Add independent ZIP/CRC validation, vault export traversal/no-overwrite tests and a regression check rejecting filesystem imports in the release bundle.

## 1.2.0 — 2026-11-27

Add multi-selection, batch tags/removal, cross-catalog record transfer, restoreable trash, session undo with conflict checks and write-failure rollback, version management, non-destructive rotations, exact duplicate discovery/import prevention, integrity checking/relocalization, and selection export with optional JSON. Add context menus, clickable inspector preview, gallery double-click zoom and previous/next zoom navigation. Replace Save with Copy source, add native image copy and reveal-in-folder, retain two-column action layout, and hide gallery metadata toggles in List mode. Schema 1 remains compatible; original files and existing embeds are preserved.

## 1.1.1 — 2026-11-27

Mosaic rows now fit the available width with proportional thumbnails and recalculate when the pane or slider changes. A sparse final row keeps a sensible thumbnail height. Names, Tags and Description remain visible in the toolbar in every mode; Display appears only in List mode to configure columns. Catalog format unchanged.

## 1.1.0 — 2026-11-27

Mosaic width now tracks the thumbnail slider without reloading images. List thumbnails and row height scale with the slider. Display options are grouped in a compact menu. List columns are configurable per catalog, and clickable headers sort fields ascending/descending with persisted preferences.

## 1.0.2 — 2026-11-27

Remove the optional authorUrl field flagged as unreachable by the community manifest validator. Author credit and project links remain documented. No data or feature changes.

## 1.0.1 — 2026-11-27

Community-review cleanup: scoped CSS without important overrides, npm lockfile and npm ci, GitHub build-provenance attestations, three-file release assets with embedded license notices, and explicit vault/clipboard disclosures. Catalog format unchanged.

## 1.0.0 — 2026-11-27

First public release as **Grimarium**, successor to Grimorio Catalog. Local image catalogs, file/clipboard/URL imports, three gallery modes, tags/annotations/stars/palettes, per-window inspector and action panes, Markdown embed copying, note connections, Canvas creation and lightbox zoom. Public plugin ID is `grimarium`; preserves the document format from development builds. AGPL-3.0-only, based in part on Grimorio; see ATTRIBUTION.md.
