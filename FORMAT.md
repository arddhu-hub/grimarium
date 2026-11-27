# Grimarium catalog format (schema 1)

Extension: `.imagelib`. UTF-8 JSON. `type` remains `arddhu-image-library` as an internal format identifier for compatibility; it is not the plugin ID. `schema` is `1`; unknown schemas are rejected rather than overwritten. Top-level fields: `type`, `schema`, `display`, `items`. Unknown additional metadata is preserved.

`display`: `viewMode` (`mosaic`, `grid`, `list`), `thumbnailSize` (120–360, default 180), `name`, `tags`, `note` (booleans).

An image record contains a stable UUID `id`, `name`, vault-root-relative `file` and optional `thumbnail`, `hash` with `hashAlgorithm: sha256`, `size` in bytes, `width`, `height`, `note`, string arrays `tags` and `links`, `source: {pageUrl, imageUrl}`, `importedAt`/`modifiedAt` ISO dates. Optional `stars` ranges from 0 to 5 and `palette` is an array of hexadecimal RGB colors. Migrated records may include the complete original `grimorio` metadata for provenance; its hash is not the Grimarium SHA-256.

Originals are `<catalog>.assets/<uuid>.<extension>` and derived thumbnails `<uuid>.thumb.png`. The vault file paths are also usable in Markdown image embeds and native Canvas file nodes. An image is not dependent on private blob URLs or the plugin being installed.

Catalog records and images are independent of Markdown notes. A connection stores a note path; it does not edit the target note. An inserted embed is a native Obsidian link.

Never remove a shared image folder just because a catalog was renamed or moved. Catalog paths remain relative to the vault root, and an old asset folder can still be referenced. Uninstalling the plugin does not delete anything.
