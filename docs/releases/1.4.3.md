# Grimarium 1.4.3 — Data safety and fixes

- **An unreadable catalog is never overwritten.** Closing a damaged, half-synchronized or newer-schema `.imagelib` used to replace the whole file with `null`. It now stays byte for byte as it was.
- **Renamed and moved folders keep their images.** Images, thumbnails, versions, links, notes and details follow vault renames in every library, whether open, closed or in a tab that has not loaded yet. Undo still works afterwards.
- **Dragging an image inserts the original**, not its thumbnail, into notes and Canvas. Existing notes are not changed: search them for `.thumb.png`.
- **Imports stay in the library that received them**, even if the tab moves on to another file. The stored extension follows the actual image type, and `.jfif` files are accepted.
- **The inspector no longer loses typing.** Fields keep focus while a note synchronizes, and closing the library saves the field in use.
- **Note synchronization is safer.** Tags changed on both sides combine. An annotation with a `##` heading or an open code block is kept and reported instead of being cut or absorbing other sections. A synchronization problem is shown on the image.
- **Double-click opens the clicked image** in List, even when the selection bar appears between the two clicks.
- **Rectangle selection** follows scrolling, scrolls at the edges and can be cancelled with Escape. Sorting keeps the selection.
- **Explorer:** long note groups scroll, and `.assets` folders containing your own files stay visible.
- **Sidebar:** Properties returns after closing the library, restarting or disabling the plugin. The actions pane no longer hides the inspector, and a closed sidebar stays closed.
- **Performance:** bulk tags on images with notes write the catalog twice at most in the usual case instead of once per image, only changed cards are redrawn, and opening a large vault no longer triggers one scan per file.

Validation: 110 Node tests and an end-to-end suite inside installed Obsidian 1.15.1 for Linux, with real pointer and keyboard input on a fictional vault. Windows and macOS were not tested automatically. The catalog format is unchanged (schema 1).

Credits: this version was coded by Claude (Anthropic), on the code written by OpenAI Codex up to 1.4.2. Both under direction of Arddhu. Based in part on Grimorio by Frederick Andrade Pérez (Dohkku).
