# Grimarium catalog format (schema 1)

This file describes the current format and the rules for writing it. For its history, see [CHANGELOG.md](CHANGELOG.md).

## File

Extension `.imagelib`, UTF-8 JSON. Top-level fields: `type`, `schema`, `display`, `items`.

- `type` is always `arddhu-image-library`. It is an internal identifier kept for compatibility, not the plugin ID.
- `schema` is `1`. Other values are rejected, and the file is left untouched.
- Unknown additional fields are preserved.
- A catalog that cannot be read is never written, including when its tab is closed.

All paths are relative to the vault root, use `/`, and may not contain `:`, `\`, empty, `.` or `..` segments.

## `display`

`viewMode` (`mosaic`, `grid`, `list`), `thumbnailSize` (120–360, default 180), booleans `name`, `tags`, `note`, optional `listColumns` (array of column keys) and `sort` (`{key, direction}`). Display changes are saved in the catalog but are not part of Undo.

## `items`

| Field | Content |
|---|---|
| `id` | Stable unique identifier |
| `name`, `note` | Text |
| `tags`, `links` | String arrays. Links are note paths; they do not edit the target note |
| `file`, `thumbnail` | Original image and its derived PNG |
| `hash`, `hashAlgorithm` | SHA-256 of the original |
| `width`, `height`, `size` | Pixels and bytes |
| `source` | `{pageUrl, imageUrl}`. Unknown values stay empty |
| `importedAt`, `modifiedAt` | ISO dates |
| `stars`, `palette` | Optional: 0–5, and hexadecimal colors |
| `trashed`, `trashedAt` | Optional: hidden from the gallery. No file is deleted |
| `versions`, `activeVersion` | Optional: see below |
| `attachedNote` | Optional: see below |
| `crops` | Optional: marked details |
| `grimorio` | Optional: complete original metadata of migrated records. Its hash is not the SHA-256 |

Originals are stored as `<catalog>.assets/<uuid>.<extension>` and thumbnails as `<uuid>.thumb.png`. The extension follows the image signature. These are ordinary vault files, usable in notes and Canvas without the plugin.

### `versions`

Image states with `id`, `label`, `createdAt` and the image fields `file`, `thumbnail`, `hash`, `hashAlgorithm`, `width`, `height`, `size`, `palette`. The first one preserves the original. `activeVersion` names the selected state, which is mirrored in the record. Rotation writes a new PNG version; animated images become static. Embeds already inserted keep pointing to the file they used.

### `crops`

`{id, file, sourceFile, rect: {x, y, width, height}, comment, notePath, createdAt}`. The rectangle is in source pixels. Each detail is a separate PNG, embedded with its comment at the end of the image note. Later edits to that text do not change the stored comment.

### `attachedNote`

`{path, sync: {note, tags}, conflict?, recoveredFrom?}`. `sync` is the last state shared by both sides. `conflict` holds both snapshots and the conflicting fields. `recoveredFrom` keeps the previous attachment when a missing note was created again.

## Image notes

A note has frontmatter `tags`, `grimarium.imageId` and `grimarium.annotationHeading`, plus one level-two heading with that name. The text between it and the next level-two heading is the annotation. Everything else is free text. Marker pairs from 1.3.0 are still read, and standard layouts are converted after a successful synchronization.

Rules:

- Annotation text uses a three-way comparison with `sync`. If both sides changed it differently, both are kept until the user chooses.
- Tags are a set. Additions and removals from both sides combine and never conflict.
- An annotation may not contain a level-two heading or an unclosed code block. Such text stays where it was written and the problem is shown on the image.
- Before a note is written, the result is read back: the annotation must be identical and all other sections unchanged, otherwise nothing is written.
- Invalid YAML, a missing heading or a different `imageId` stops synchronization of that note only.
- YAML values are preserved when tags change. Comments and formatting may not be.

New notes default to `<catalog>.notes/<title>.md`. Existing notes are never overwritten.

## Writing a catalog

Every write goes through one queue (`src/operations.js`): read, edit, validate, then replace the file only if it still has the text that was read. If another program changed it meanwhile, the edit is applied again to the new content, up to three times. Moves write the destination first, so an interruption duplicates records instead of losing them. This is not a distributed merge system: avoid editing the same library on two computers at once.

Undo keeps up to 20 operations of the session in memory, follows renamed files and refuses to overwrite later content changes. Files created by imports, versions, notes and details stay on disk.

## Renames

Renames made inside Obsidian update `file`, `thumbnail`, `versions`, `links`, `attachedNote.path` and `crops` in every catalog of the vault. Files moved by other programs are seen as deleted and created; use **Check integrity** to locate them. Renaming a catalog does not move its image folder, which may be shared with other catalogs.

## Explorer presentation

Attached notes are grouped under their library and hidden from their folder. An image or note folder is hidden only when everything in it belongs to a library; an empty companion folder note is tolerated. Files are never moved. This adapts the explorer's page structure, because Obsidian has no public API for it, and is removed when the plugin is disabled.

## Export and boards

Exports contain the selected active images and an optional `catalog.json` with metadata and `exportedFile` names. Notes, details and inactive versions are not copied. ZIP files are uncompressed, limited to 4 GiB and 65,535 entries.

Boards are independent `.canvas` files. Their text cards are copies made at creation time.

## Preferences

The interface language is stored with the plugin (`language`: `en` or `pt-BR`). It affects labels, default names and headings of new notes, never existing data.
