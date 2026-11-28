# Grimarium 1.3.0 — Image notes and creation boards

November 28, 2026 · Requires Obsidian desktop 1.15.1+ · Existing catalogs remain compatible.

Develop visual references into RPG characters, places, objects and worlds using optional Markdown image notes, commented detail crops and native Canvas boards.

## New workflows

- **Languages:** English is now the default interface, with Portuguese selectable in plugin settings. All public demonstration images use English labels and fictional English content. Your own image names, tags and notes remain untouched.

- **Create image note:** choose a Markdown path, retain existing files, and start with an image embed, YAML tags, Annotation, free Development text and known source. Notes are optional; no bulk note creation occurs on upgrade.
- **Two-way annotation/tags:** edit in the inspector or note. Independent changes merge per field. Incompatible changes retain both sides for explicit resolution; stale choices are rejected. Invalid YAML, missing markers/ownership or absent notes pause sync rather than overwrite text. Unrelated prose is preserved.
- **Commented reference crops:** drag a rectangle, explain the detail and append a new PNG/embed/comment to the image note. Originals remain unchanged. Missing image notes can be created during the workflow.
- **Creation boards:** multi-select references and choose **Board**. Generates native Canvas file nodes, annotation/tag/source text snapshots and attached-note nodes, in up to three columns. Rearrange freely. Text cards are not live-synchronized later.
- **Release communication:** What's New in Library, Settings and command palette, with one non-modal notice after an update. Visual README and guides in English/Portuguese, backed by reproducible fictional Linux screenshots.

![Fictional Grimarium library demo](https://raw.githubusercontent.com/arddhu-hub/grimarium/1.3.0/docs/images/gallery.png)

![Fictional Canvas creation board](https://raw.githubusercontent.com/arddhu-hub/grimarium/1.3.0/docs/images/canvas.png)

## Upgrade and practical limits

Catalog schema remains 1. Existing catalogs/images need no migration; no image notes are created until requested. Keep the annotation HTML markers and `grimarium.imageId`. YAML values are preserved, but formatting/comments may be normalized when updating tags. Only native-valid tags participate in Obsidian's native tag index. Back up catalogs, notes and images together, preserving paths.

Crops and comments in notes are ordinary Markdown; later comment edits do not rewrite the catalog's historical crop comment. Animated crops are static. Undo retains created files and free Markdown blocks. Selection export still copies active images, not attached note/crop/inactive-version files. Keep one writable tab per catalog.

## Verification and provenance

Node tests cover bidirectional sync, actual YAML parsing, independent edits, conflicts/stale decisions, invalid metadata, note rename, synchronized undo, crop geometry and native Canvas layout. Linux Chromium tests run the compiled plugin in a fictional in-memory vault, including real pointer-selected crop creation and pixel-dimension checks. These are **not screenshots of installed Obsidian** and contain no personal reference material. Native app/theme and OS integrations still require user validation. [Reproduce the demo](https://github.com/arddhu-hub/grimarium/blob/1.3.0/docs/DEMO.md).

[User guide](https://github.com/arddhu-hub/grimarium/blob/1.3.0/docs/GUIDE.md) · [Portuguese release notes](https://github.com/arddhu-hub/grimarium/blob/1.3.0/docs/releases/1.3.0.pt-BR.md) · [Catalog format](https://github.com/arddhu-hub/grimarium/blob/1.3.0/FORMAT.md)

Project/maintenance: Arddhu. Original coding/adaptations by OpenAI Codex under direction of Arddhu. Based in part on Grimorio by Frederick Andrade Pérez (Dohkku); upstream/dependency credits retained. AGPL-3.0-only.
