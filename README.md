# Grimarium

**Visual references for RPGs, books and fictional worlds, inside Obsidian.**

[Português](README.pt-BR.md) · [User guide](docs/GUIDE.md) · [Latest release](https://github.com/arddhu-hub/grimarium/releases/latest) · [What's new](CHANGELOG.md)

Keep images as real vault files. Organize references in a visual catalog, develop selected images into Markdown notes, add comments to selected image details and assemble native Canvas creation boards. No note is created for every image; image notes are optional. No external application, AI subscription or paid service is required.

![Grimarium fictional reference library](docs/images/gallery.png)

*Fictional Linux browser demonstration of the compiled plugin in a test shell, not a screenshot of installed Obsidian. All illustrations, notes and names were created for this demo; no personal vault data was used. [Screenshot provenance and reproduction](docs/DEMO.md).*

## New in 1.4.3

A safety release: unreadable catalogs are never overwritten, renamed folders keep their images, dragged images insert the original instead of the thumbnail, and the inspector no longer loses typing. [Full notes](docs/releases/1.4.3.md).

## New in 1.4

Click selects one image; Ctrl/Cmd-click adds or removes, and Shift-click selects a range. Drag from empty space to select by rectangle. Type a tag in the selection bar and press **Apply tags** or Enter. Existing tags stay in place, attached notes synchronize, and a single Undo reverses the operation. Existing tags appear as suggestions; commas allow several tags at once.

![Bulk tagging in a fictional demo](docs/images/batch-tags.png)

In zoom, right-click and choose **Copy image** to copy the displayed image pixels. The menu follows the current image when you navigate.

## From reference to creation

| Workflow | What Grimarium provides |
|---|---|
| Gather | File import, drop/paste and public image URL capture; page/pin and file origins remain distinct |
| Organize | Mosaic, Grid and sortable/customizable List; tags, annotations, stars, palettes and search |
| Develop | Optional Markdown image notes with two-way annotation and YAML-tag sync |
| Study details | Marked details with comments appended to the image note, preserving originals |
| Build a brief | Native Canvas boards with selected images, comment cards, origins and image-note nodes |
| Maintain | Multi-selection, batch actions, restoreable trash, versions, rotation, session undo, exact duplicate checks and missing-file relocalization |
| Use elsewhere | Copy embeds, image pixels and origins; connect existing notes; export ZIP or to a vault folder |

## New in 1.3

Create an image note only when a reference needs more writing. Edit its Annotation section or YAML tags in Markdown, or edit them in the inspector. Compatible changes merge; conflicts retain both sides for an explicit choice. Free Development text and crop comments stay ordinary Markdown.

![Fictional image note with annotation and a commented detail](docs/images/note.png)

Select a detail with **Mark detail**, explain why it matters and append it to the note. Select several references and use **Board** to create an editable `.canvas` composition.

![Fictional reference crop](docs/images/crop.png)

![Fictional native Canvas board preview](docs/images/canvas.png)

See the [English guide](docs/GUIDE.md), [complete Portuguese guide](docs/GUIDE.pt-BR.md) and [release history](CHANGELOG.md) for instructions and limits.

## Install and start

Requires **Obsidian desktop 1.15.1+**. Windows is the primary native test platform. Ubuntu browser-test coverage does not establish full native Linux/macOS Obsidian support. English is the default UI; Portuguese is available in **Settings → Grimarium → Interface language**. User content is never automatically translated.

Install through the Obsidian listing if available, or download `main.js`, `manifest.json` and `styles.css` from [Releases](https://github.com/arddhu-hub/grimarium/releases), place them in `<vault>/.obsidian/plugins/grimarium/`, reload and enable Grimarium. Run **Grimarium: Create Grimarium library** from the command palette, then import images.

The public plugin ID is `grimarium`. Disable the earlier development plugin `arddhu-image-library` before enabling it: both register `.imagelib`. Existing catalogs remain compatible. The [Grimorio Catalog integration](https://github.com/arddhu-hub/grimorio-catalog) is discontinued in favor of Grimarium; see [MIGRATION.md](MIGRATION.md).

## Your data remains yours

Catalogs are UTF-8 JSON `.imagelib` documents; image files and thumbnails are ordinary vault files; optional notes are Markdown and boards are native Canvas. Uninstalling does not delete any of them. Back up catalogs, notes and asset folders together, preserving vault-relative paths. Old asset folders may still be shared after catalog moves.

- Image-note sync manages only the Annotation section and YAML tags. Invalid metadata or conflicts pause rather than silently replacing text. Use one writable tab per catalog. Saved note changes are observed; unsaved editor buffers are not.
- Canvas text cards are snapshots; they do not synchronize later. Image/note nodes reference real files.
- JSON catalog tags/connections alone do not populate native Tags/Backlinks. Native-valid tags on an attached Markdown note can be indexed by Obsidian.
- Trash and undo preserve physical files. Undo is session-local, up to 20 operations. Undoing a crop record does not remove free Markdown blocks.
- Export copies selected active image files, with optional JSON; attached notes, crops and inactive versions are not copied as files. ZIP limits are 4 GiB/65,535 entries.
- Web sources may block downloads, require login or omit origins. Missing origin information is never invented. Exact duplicate detection is not visual similarity detection. Very large collections remain unbenchmarked.

Details: [data format](FORMAT.md), [guide](docs/GUIDE.md) and [validation](VALIDATION.md).

## Build, tests and documentation demo

Node 22+ and Python are used by the tests. `yaml` and `happy-dom` are development-only dependencies; the distributed plugin uses Obsidian's own parser and has no npm runtime dependency.

```sh
npm ci --ignore-scripts
npm run build
npm test
```

Build output is in `dist/`. Tests cover persistence, sync conflicts, note rename, original preservation, crops, Canvas validity, export, sidebar lifecycle, imports and encoding. [Demo instructions](docs/DEMO.md) reproduce the separate Linux browser captures using fictional files. [tests/obsidian](tests/obsidian/README.md) runs the plugin inside an installed Obsidian for Linux. Windows and macOS still need manual testing.

## Permissions and network

The plugin enumerates vault paths to locate catalogs, images and notes. File reads/writes use the Obsidian Vault API; the distributed plugin does not import Node's filesystem module. Network requests occur for user-requested URL imports. Copy actions explicitly write embeds, native images, source URLs or colors to the clipboard; the plugin does not call clipboard read APIs. Paste uses only event data provided by the user action. Reveal opens the system explorer at a selected local image. Existing Obsidian sync tools may sync ordinary files independently.

## Credits and license

Project and maintenance: **Arddhu**. Original coding and adaptations: **OpenAI Codex** and, from 1.4.3, also **Claude (Anthropic)**, under direction of Arddhu.

Based in part on, and paying tribute to, [Grimorio](https://github.com/Dohkku/grimorio), originally by **Frederick Andrade Pérez (Dohkku)**. Original authorship and dependency notices are retained. **GNU AGPL version 3 only**, without warranty. Not an official Grimorio or Obsidian product.

See [ATTRIBUTION.md](ATTRIBUTION.md), [LICENSE.md](LICENSE.md) and [ICON-LICENSE.txt](ICON-LICENSE.txt). Release bundles embed the full notices; corresponding source is available in the repository and release tag.

Attached image notes appear as expandable children of their library in the File Explorer. Markdown files remain real and retain their links. Use **Mark detail** to select a commented area while preserving the original.

## Bugs and suggestions

[Report a problem](https://github.com/arddhu-hub/grimarium/issues/new?template=bug_report.md) or [suggest an improvement](https://github.com/arddhu-hub/grimarium/issues/new?template=feature_request.md). English and Portuguese reports are welcome. See the [dated public reception check](docs/RECEPTION-2026-12-26.md) for the sources reviewed; directory entries are distinguished from user feedback.
