# Grimarium catalog format (schema 1)

Extension: `.imagelib`. UTF-8 JSON. `type` remains `arddhu-image-library` as an internal format identifier for compatibility; it is not the plugin ID. `schema` is `1`; unknown schemas are rejected rather than overwritten. Top-level fields: `type`, `schema`, `display`, `items`. Unknown additional metadata is preserved.

`display`: `viewMode` (`mosaic`, `grid`, `list`), `thumbnailSize` (120–360, default 180), `name`, `tags`, `note` (booleans).

An image record contains a stable UUID `id`, `name`, vault-root-relative `file` and optional `thumbnail`, `hash` with `hashAlgorithm: sha256`, `size` in bytes, `width`, `height`, `note`, string arrays `tags` and `links`, `source: {pageUrl, imageUrl}`, `importedAt`/`modifiedAt` ISO dates. Optional `stars` ranges from 0 to 5 and `palette` is an array of hexadecimal RGB colors. Migrated records may include the complete original `grimorio` metadata for provenance; its hash is not the Grimarium SHA-256.

Originals are `<catalog>.assets/<uuid>.<extension>` and derived thumbnails `<uuid>.thumb.png`. The vault file paths are also usable in Markdown image embeds and native Canvas file nodes. An image is not dependent on private blob URLs or the plugin being installed.

Catalog records and images are independent of Markdown notes. A connection stores a note path; it does not edit the target note. An inserted embed is a native Obsidian link.

Never remove a shared image folder just because a catalog was renamed or moved. Catalog paths remain relative to the vault root, and an old asset folder can still be referenced. Uninstalling the plugin does not delete anything.

## Additions in 1.2 (schema remains 1)

`trashed` and `trashedAt` mark a record as hidden from the main gallery. Restore clears the flag; no physical files are deleted. The library menu opens the trash view. There is no permanent-purge action.

`versions` is an optional array of image states: stable version `id`, `label`, `createdAt`, `file`, `thumbnail`, `hash`, `hashAlgorithm`, `width`, `height`, `size` and optional `palette`. The first version preserves the original. `activeVersion` identifies the selected state, which is also mirrored in the record's normal image fields. Record UUID, tags, note, sources and note links remain independent of version. Rotation writes a new PNG version; it never modifies the original. Animated inputs produce a static rotated version.

Moving between catalogs transfers complete records and retains real file paths, preserving existing Markdown/Canvas embeds. Source asset folders may remain in use by other catalogs. Catalogs involved in a move must remain in the same vault.

Undo keeps up to 20 metadata/catalog operations in memory for the current plugin session. It handles batch operations and both catalogs of a move, allows subsequent display-preference changes, and refuses to overwrite unrelated content changes. Files created by imports/versions remain on disk after undo. Normal write failures roll back catalog writes; this is not a filesystem transaction guaranteeing recovery from power loss mid-move.

As of 1.2.1, exports create a ZIP download or a new `Grimarium-*` directory inside the vault, with copies of the selected active image files. All file reads/writes use Vault APIs. ZIPs use STORE (no redundant image recompression), UTF-8 names and CRC32; split selections above the 4 GiB/65535-entry ZIP limits. Optional `catalog.json` stores their metadata plus `exportedFile` relative to that directory; existing vault paths and version metadata are retained for provenance. Inactive version files are not copied. Exact duplicate checks hash actual bytes (including migrated records); they do not detect visually similar but recompressed pictures. Integrity checks cover active files, thumbnails and versions; relocalization updates matching catalog references, not arbitrary Markdown text or Canvas files.

## Additions in 1.3 (schema remains 1)

`attachedNote` is optional: `{path, sync: {note, tags}, conflict?}`. `path` is vault-relative Markdown. `sync` stores the last common managed-field state; a conflict records catalog/note snapshots and conflicting field names. The note contains frontmatter `tags` and `grimarium.imageId`, plus a managed level-two annotation heading (saved in `grimarium.annotationHeading`). Version 1.3.0 marker pairs remain readable and standard generated layouts are migrated safely on successful sync, preserving the rest of the body. Those two fields synchronize; other Markdown remains free. YAML property values are preserved when updating tags, while YAML formatting/comments may change. The image embed in the note is a path snapshot and is not automatically switched when selecting another version.

The service indexes catalogs at layout-ready and listens for saved vault changes. It supports notes of closed indexed catalogs. A three-way merge handles each field independently. Conflicting edits are preserved for an explicit user choice, and stale resolutions are rejected. Invalid/missing frontmatter, annotation sections, note files or image IDs prevent synchronization rather than replacing text. Native note/folder renames update indexed attachment paths. Unknown schemas are still rejected by catalog parsing. Concurrent writable catalog tabs remain unsupported; checks reduce overwrites but are not a distributed merge system.

`crops` is an optional array of `{id,file,sourceFile,rect:{x,y,width,height},comment,notePath,createdAt}`. Coordinates are integer pixels of the source image at crop creation. Each crop is a separate PNG, embedded with its comment at the end of the image note. The original image and gallery record remain unchanged. The catalog comment is provenance; subsequent free-text changes in the note do not rewrite it. Source paths can point to a particular version. Undoing a crop record preserves the generated PNG and the free Markdown block.

Native Canvas boards are independent `.canvas` files: image file nodes, annotation/tag/source text snapshots and optional note file nodes, linked by edges. Layout uses up to three references per row. Text snapshots do not synchronize later; file nodes use real vault-relative paths. Export selection still copies only active image files; attachment/crop metadata may reference files not included in the export. Back up catalogs, Markdown notes and asset folders together.

Interface language is a plugin preference (`language: en` or `pt-BR`, default `en`) saved separately from catalog data. It affects labels, notices, generated default filenames and new-note section headings, never existing user data or synchronization marker identifiers.

## Explorer presentation in 1.3.1

An `.imagelib` document with existing attached notes gets an expandable group in the native File Explorer. Child entries open real Markdown files. Existing notes keep their original paths; new defaults use `<catalog>.notes/<title>.md`. Raw image hashes fall back to a readable “Image reference” filename. Duplicate native note entries are hidden while their parent library is represented; folders are hidden only if all their files are grouped notes. Mixed folders remain visible. Disabling the plugin restores ordinary files and folders.

This is a scoped DOM adapter because the File Explorer has no public child-provider API. Unexpected explorer markup falls back to ordinary files. The grouping adds no physical folder in place of the catalog and does not rename existing user notes. Standard 1.3.0 annotation marker layouts migrate after successful synchronization; custom marker layouts are preserved. Keep the managed annotation heading unique. Level-two headings start other sections, while lower-level headings and fenced code can be used within the annotation.

The interface calls reference selection **Mark detail** / **Marcar detalhe**. Existing `crops` keys and generated PNG paths remain compatible. Pointer capture has a document-level fallback, and the stage keeps its actual displayed pixel mapping without object-fit letterboxing.

## Missing-note recovery in 1.3.2

Saving a marked detail creates its note automatically when no live attachment exists. A stale attachment is relinked to a newly created, uniquely named note; catalog annotation/tags form its new synchronization baseline. Existing notes are reused, and unrelated files are never overwritten. Free Markdown from a deleted note is not reconstructed. New hash-named image references use up to two tags in the fallback filename. Existing Markdown filenames are preserved.

Recovered attachments retain their previous path, synchronization baseline and conflict snapshots under `attachedNote.recoveredFrom`; these are historical metadata, not an active sync conflict.

## Explorer and zoom in 1.3.3

An empty same-named folder note inside a catalog notes directory is treated as a folder-note companion when deciding whether that physical folder is redundant in the explorer. Nothing is deleted. Any written folder note or unrelated file prevents hiding its containing folder. Zoom tools act on the currently displayed image and close the zoom before opening a note or marking a detail.

## Selection and bulk tags in 1.4

Selection mode and the tag draft are view-local transient state. No new catalog fields or note files are created for them. Applying tags merges into the selected records in one existing Operations transaction and synchronizes attached notes through the same three-way merge service. Existing tags and unselected records are preserved; an existing note conflict is not silently resolved. The current search limits Select results. Zoom copying uses the same explicit native image-copy path as the inspector and snapshots the right-clicked image target.

## Direct selection in 1.4.1

Plain clicks toggle selection directly; there is no selection-mode state. The tag draft and busy flag remain transient view state. The batch tag container is not an HTML form: a button click and Enter call the same action, reading the current input. Deselecting the last card preserves its DOM identity until double-click detection completes. A double-click ensures the zoomed image is selected.

## Conventional selection in 1.4.2

Plain clicks replace the selection; Ctrl/Cmd toggles and Shift extends a visible-order range. Marquee starts only on empty grid space and passes selected IDs to the same transient view state. Its fixed overlay uses pointer capture plus document move/up listeners; no catalog writes occur during the gesture. The selection bar and inspector update on completion to avoid shifting card geometry during the drag. Modifiers add to the starting set. Image drag-start behavior is not intercepted. Listeners, timers and overlay are cleaned up when the view is rendered again or unloaded.
