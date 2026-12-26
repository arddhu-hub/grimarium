# Grimarium 1.4.0 — Select, tag and copy

- **Easier multi-selection:** click Select, then click images without holding Ctrl. Check indicators show the selection in Mosaic, Grid and List; Ctrl/Cmd-click and Shift-click still work. Clear selection and filtered Select results are available.
- **Tags in one place:** type in the selection bar and use Apply tags or Enter. Existing tags are suggested, commas support several tags, and current tags are preserved. Attached Markdown notes synchronize; one Undo reverses the batch.
- **Copy from zoom:** right-click the displayed image and choose Copy image. Navigation updates the target; the existing native image-copy action supplies full image pixels, not an embed string.
- **Documentation and feedback:** current release links, corrected automatic note-creation instructions, English/Portuguese guides, and bug/suggestion templates. A dated reception check records public sources without treating directory entries as verified user reviews.

Catalog schema and existing file paths are unchanged. English remains the default interface with Portuguese translation. No telemetry or automatic issue submission was added.

Validation: 62 Node tests plus isolated Linux browser scenarios for selection in all three modes, tag preservation/deduplication, note synchronization, filtered selection, single-step Undo and zoom context-menu routing. The fictional browser host does not validate the native operating-system clipboard or replace installed-Obsidian appearance testing.
