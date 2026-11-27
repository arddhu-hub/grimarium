# Migrating from Grimorio Catalog

Grimarium replaces the Obsidian integration plugin **Grimorio Catalog**, not the upstream Grimorio application. The upstream project remains independent.

Back up the Grimorio library, the old `.grimorio` documents, and `.obsidian/plugins/grimorio-catalog/data.json` before changing an installation. Do not rename a `.grimorio` document to `.imagelib`: the formats are different.

Grimarium 1.0 has no generic migration wizard. A migration must copy image originals into the vault, produce a schema-1 Grimarium catalog and thumbnails, map notes/tags/stars/dates/palette, and preserve page and image URLs separately when known. For `origin.mode=ref`, copy the actual external file; report missing references. Preserve the original metadata separately and verify the copied content hashes. Copy first; keep the source library intact.

The earlier plugin's `data.json` may contain note links and unsaved drafts. Reconcile these explicitly by upstream image ID; do not assume a draft was approved or saved to Grimorio. Grimarium UUIDs and SHA-256 hashes differ from upstream ULIDs and BLAKE3.

Existing `.imagelib` catalogs created during Grimarium development remain supported unchanged. Disable the old `arddhu-image-library` installation and install Grimarium in `grimarium`. Never enable both at once. Catalogs and image files require no rename or migration for the 1.0 release.
