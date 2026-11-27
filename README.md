# Grimarium

[Português](README.pt-BR.md)

A local image library for Obsidian desktop, based on and paying tribute to [Grimorio](https://github.com/Dohkku/grimorio) by Frederick Andrade Pérez (Dohkku).

Create an `.imagelib` catalog, import images, organize tags and annotations, and connect visual references to your notes. Images are real files in your vault: no Markdown note is created for each image, and no separate application is required.

## Features

- Drag/drop, paste and file import for JPEG, PNG, WebP, GIF and BMP.
- Public image URL and HTML drag capture; when a page URL is supplied, Grimarium can try its public Open Graph image. Some sites require login or block downloads. Page and image URLs are stored separately when available; missing origins are never invented.
- Proportional mosaic, grid and list modes; document-specific thumbnail size and metadata visibility.
- Tags with existing-tag suggestions, annotations, star ratings and local color palettes.
- Image inspector and separate action pane; pop-out windows get their own panels.
- Copy a ready-to-paste image embed, connect notes, create native Canvas files, open images in separate tabs, or use a lightbox with scroll zoom and pan.
- Search names, annotations, tags, origins and note paths; `tag:example`, `-tag:example`, and quoted phrases.

## New in 1.2

Ctrl/Cmd-click and Shift-click select multiple images for batch tags, transfer, export and trash. Right-click opens image and selection actions. Click the inspector preview or double-click a gallery image for lightbox zoom, with arrow-key/previous/next navigation. Fields autosave when editing ends; the Save button is removed. Copy source, copy image and reveal in system file explorer are explicit user actions.

The Library menu includes restoreable trash, undo, integrity checking/relocalization and exact-content duplicate detection. Versions and non-destructive 90-degree rotations retain original files. Cross-catalog transfer keeps UUIDs, metadata and actual file paths intact. Export offers a ZIP download or a fresh folder inside the vault, with selected active images and optional JSON metadata. The distributed plugin does not import the Node filesystem module. Inactive version files are not exported. See [FORMAT.md](FORMAT.md) for persistence and undo limits.

## Install

Requires Obsidian **1.15.1+**, desktop. Windows is the tested platform; other desktop platforms are not yet verified. This repository release is not an Obsidian Community Plugins listing.

Download `main.js`, `manifest.json` and `styles.css` from [Releases](https://github.com/arddhu-hub/grimarium/releases), place the three files into `<vault>/.obsidian/plugins/grimarium/`, reload Obsidian, then enable **Grimarium** in Community plugins. Run **Grimarium: Criar biblioteca Grimarium**. The initial interface is Portuguese.

The public plugin ID is `grimarium`. When replacing the earlier development installation (`arddhu-image-library`), disable that old plugin before enabling Grimarium: both register the same `.imagelib` document extension. Existing catalogs and images need no changes.

## Data ownership

Catalogs are readable JSON files in the vault. Originals and PNG thumbnails live in an adjacent `<catalog>.assets` folder. Uninstalling Grimarium leaves them intact. Grimarium hides these folders in the file explorer while active; its “Mostrar/ocultar pastas de imagens no explorador” command reveals them again.

Back up the catalog and its image folders together. Image paths are relative to the vault root, so moving a catalog does not automatically move its assets. To transfer to a different vault, preserve the relative paths. See [FORMAT.md](FORMAT.md).

Grimarium uses no AI service, paid service, account or background sync. Network requests happen only for user-requested URL imports. Existing Obsidian sync/backup tools may sync ordinary vault files independently.

## Grimorio Catalog is discontinued

[Grimorio Catalog](https://github.com/arddhu-hub/grimorio-catalog) was the earlier integration with the external Grimorio application. **Grimarium is its successor**, with independent local editing. Keep backups of the original Grimorio library and the old plugin's data before migrating. Grimarium does not automatically open `.grimorio` documents. See [MIGRATION.md](MIGRATION.md).

## Current limits

- Use one writable tab/window per catalog; simultaneous catalog editing has no conflict resolution.
- Rename events update catalogs currently open in Grimarium. Closed catalogs are not automatically repaired if their image files are moved elsewhere.
- JSON tags and note connections do not automatically appear in native Tags/Backlinks panels. Pasted image embeds use Obsidian's native file links.
- Galleries lazy-load real thumbnails but create all matching cards; very large collections are not benchmarked.
- Interrupted imports can leave unreferenced image files. There is no automatic destructive cleanup.
- No crop/full image editor or generic Grimorio import wizard. Rotating animated input creates a static PNG version; originals remain intact. Undo is session-local (20 operations), and detects conflicting content changes. Relocalization changes catalog references; it does not rewrite arbitrary note or Canvas content.

## Build and verification

Node 20+; no npm runtime dependencies. `npm run build` produces `dist/`. `npm test` runs the core and simulated-host tests after building. Tests cover import persistence, deduplication, metadata, tags, ratings, view modes, sidebar lifecycle, multiple-window routing, clipboard embeds and encoding. They do not replace real Obsidian/clipboard/site validation. See [VALIDATION.md](VALIDATION.md).

## Credits and license

Project and public maintenance: **Arddhu**. All custom coding and adaptations were produced by **OpenAI Codex under Arddhu's direction**.

Grimorio's original code is by **Frederick Andrade Pérez (Dohkku)**. Grimarium adapts portions of Grimorio and is distributed under **GNU AGPL version 3 only**, without warranty. Source and build scripts remain in the tagged repository; provenance and full license notices are also embedded in main.js. See [ATTRIBUTION.md](ATTRIBUTION.md), [LICENSE.md](LICENSE.md) and [ICON-LICENSE.txt](ICON-LICENSE.txt). Not an official Grimorio or Obsidian product.

## Review disclosures

- **Vault enumeration:** `vault.getFiles()` supplies paths to find catalog/asset folders for explorer visibility; `getMarkdownFiles()` supplies note choices for Connect. These APIs enumerate file paths; this is not a background scan of every note's contents. Paths are not sent to a service.
- **Clipboard:** explicit Insert, source-copy, image-copy and color-copy actions write an embed, source URL, native image or color to the clipboard. Grimarium does not call clipboard read APIs. Paste reads only the paste event data delivered by the user's action.
- **Releases:** Obsidian downloads only main.js, manifest.json and styles.css. License/attribution notices are embedded in main.js. Corresponding source and build scripts are in the repository tag and GitHub-generated source archives.
