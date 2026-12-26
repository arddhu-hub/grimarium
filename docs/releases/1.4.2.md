# Grimarium 1.4.2 — Conventional selection and drag rectangle

- Plain click selects only the clicked image. Ctrl/Cmd-click adds or removes an image; Shift-click extends a range in the visible order.
- Click and drag from an empty gallery area to select intersecting images with a rectangle. Hold Ctrl/Cmd or Shift to add the rectangle to the existing selection. Clicking empty space without dragging clears the selection.
- Starting a drag on an image retains the existing image-embed drag behavior. Marquee listeners and the overlay are removed on view teardown.
- Explicit Apply tags and Enter handlers are retained, along with single-step Undo, note synchronization, zoom double-click and right-click copying.

Validation: 64 Node tests, trusted Chromium input for plain/Ctrl/Shift selection and bulk tags across Grid/Mosaic/List, and rectangle replacement/additive selection in all three modes. These are fictional browser-host checks; native Obsidian appearance still needs user confirmation. No catalog or file format changes.
