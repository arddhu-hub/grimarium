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
