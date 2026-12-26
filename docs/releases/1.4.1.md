# Grimarium 1.4.1 — Direct selection and explicit tag actions

- Remove the Select/Done selecting mode. Click images directly to add or remove them from the selection; Shift-click still selects a range. Check indicators are always visible.
- Apply tags uses an explicit button click handler and an explicit Enter key handler rather than depending on native form submission. The action reads the current input value, keeps existing tags, and synchronizes attached notes. Busy state prevents simultaneous duplicate submissions.
- Preserve the clicked card when deselecting the final image, so native double-click detection can still open zoom. Double-click keeps the opened reference selected.
- Update the guides and add a real-input browser regression: trusted mouse clicks in Mosaic/Grid/List, text insertion, Apply button, Enter, persisted catalog/Markdown assertions, and double-clicking an already-selected card. The test also blocks form submission at the document level to check that tag actions do not depend on it.

62 Node tests plus isolated Chromium browser scenarios passed. These are browser input events in a fictional host, not a native Obsidian test. No vault format changes or automatic image-note creation for bulk tags.
