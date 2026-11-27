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

## Install

Requires Obsidian **1.15.1+**, desktop. Windows is the tested platform; other desktop platforms are not yet verified. This repository release is not an Obsidian Community Plugins listing.

Download `grimarium-1.0.0.zip` from [Releases](https://github.com/arddhu-hub/grimarium/releases), extract its contents into `<vault>/.obsidian/plugins/grimarium/`, reload Obsidian, then enable **Grimarium** in Community plugins. Run **Grimarium: Criar biblioteca Grimarium**. The initial interface is Portuguese.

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
- Crop, image editing, trash management and a generic Grimorio import wizard are not part of 1.0.

## Build and verification

Node 20+; no npm runtime dependencies. `npm run build` produces `dist/`. `npm test` runs the core and simulated-host tests after building. Tests cover import persistence, deduplication, metadata, tags, ratings, view modes, sidebar lifecycle, multiple-window routing, clipboard embeds and encoding. They do not replace real Obsidian/clipboard/site validation. See [VALIDATION.md](VALIDATION.md).

## Credits and license

Project and public maintenance: **Arddhu**. All custom coding and adaptations were produced by **OpenAI Codex under Arddhu's direction**.

Grimorio's original code is by **Frederick Andrade Pérez (Dohkku)**. Grimarium adapts portions of Grimorio and is distributed under **GNU AGPL version 3 only**, without warranty. Source, build scripts, provenance and license notices accompany this release. See [ATTRIBUTION.md](ATTRIBUTION.md), [LICENSE.md](LICENSE.md) and [ICON-LICENSE.txt](ICON-LICENSE.txt). Not an official Grimorio or Obsidian product.
