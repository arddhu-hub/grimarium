# Grimarium user guide

[Português — guia completo](GUIDE.pt-BR.md) · [README](../README.md) · [Data format](../FORMAT.md)

Grimarium stores visual references as real image files and a JSON `.imagelib` catalog, without creating a note for every image. Markdown image notes are optional.

All screenshots are **fictional demonstrations**, captured in Chromium on Ubuntu with the compiled plugin running in an Obsidian-shaped test host. They are not captures of installed Obsidian, and contain no private vault data. See [reproduction instructions](DEMO.md).

![Fictional image library and inspector](images/gallery.png)

## Start

The interface defaults to English. Choose **Settings → Grimarium → Interface language → Português** for Portuguese. Language changes do not translate or rename your images, notes, tags or annotations.

Enable Grimarium (Obsidian desktop 1.15.1+), run **Create Grimarium library**, then import PNG/JPEG/WebP/GIF/BMP by file picker, drop or paste. Select an image to edit metadata. Fields autosave when editing ends; tags also accept Enter or commas. Mosaic, Grid and List share a thumbnail slider. List supports column selection and sortable headers. Gallery labels are hidden in List.

## Optional image notes

**Create note** asks for a vault-relative `.md` path, proposes `<catalog>.notes/Name.md` and adds a numeric suffix if necessary. It creates a note with an image embed, YAML tags, an Annotation section, free Development text and source information when present. The action then becomes **Open note**. **Connect** remains an ordinary link to an existing note; those notes are not automatically converted to synchronized image notes.

![Fictional image note with free writing and detail](images/note.png)

Text in the **Annotation** section (up to the next level-two heading) and the YAML `tags` property sync in both directions. Other note text stays free. Keep the Annotation heading, the YAML block and `grimarium.imageId`. New notes need no visible technical markers; standard 1.3.0 notes are converted after a successful synchronization. YAML formatting may be normalized when tags change; other property values are preserved, but YAML comments may not be. Native-valid tags become visible to Obsidian's native tag index through the note; catalog tags containing spaces do not become valid native tags automatically.

Synchronization uses saved file changes, including when the catalog is closed. Edits to different fields merge, and tags always combine: additions and removals from both sides apply. If the annotation changed on both sides, both texts are kept and the inspector shows **Resolve conflict**. Choose catalog or Markdown; the rest of the note is not changed.

Inside the annotation, use `###` or smaller headings and close code blocks. A `##` heading would start another section, so the text stays where it was written and the inspector explains why. Invalid YAML, a missing annotation heading, a different identifier or a missing note pauses that note only, shown as **Not synchronized** with the reason.

Rename or move libraries, images, notes and folders **inside Obsidian**: paths are updated in every library, open or closed. Use **Check integrity** for files moved by other programs. Avoid editing the same library on two computers at once.

## Marked reference details

Choose **Mark detail**, drag a rectangle, enter a comment and select **Add to note**. If no live attachment exists, Grimarium creates and links the image note automatically, retaining the selected detail and comment. A missing old attachment is replaced with a fresh note using the annotation and tags still stored in the catalog; free Markdown from a missing file cannot be reconstructed. It writes a separate PNG and appends an embed and comment to that note; it does not replace the original or add a gallery record. Coordinates/source are stored for provenance. Edit the comment freely in Markdown; the historical comment in the catalog crop record is not reverse-synchronized. Animated inputs yield static crops.

![Fictional crop selection](images/crop.png)

## Native Canvas boards

Use Ctrl/Cmd-click, Shift-click or a rectangle drag from empty space to select images, then **Board**. The generated native `.canvas` uses up to three references per row: image, text card with annotation/tags/source and a file node for the attached note, if any. **Create Canvas** does the same for one image.

![Fictional Canvas board](images/canvas.png)

Edit/rearrange the Canvas freely. Text cards are snapshots at creation time, not live synchronized fields. File nodes reference actual vault files.

## Existing workflows

- Click the inspector preview or double-click a card to zoom; wheel zooms, drag pans, arrows/previous/next navigate the visible order, Escape closes. Create/Open note and Mark detail are available in zoom. Right-click the zoomed image and choose **Copy image** to copy its pixels, including after navigating.
- Right-click offers image and selection actions. Batch tags/removal, record transfer, export and trash are supported.
- Insert copies a native image embed; Copy Image copies visual content; Copy Source prefers the page/pin URL; Reveal opens the system explorer at the image.
- Versions and rotations retain originals. Existing embeds keep the particular image path originally inserted.
- Cross-catalog moves preserve record IDs, metadata and actual file paths, so existing embeds remain valid.

## Library tools and data ownership

The **Library** menu provides restoreable trash, 20-operation session undo, exact-byte duplicate checks, missing-file relocalization and release news. Undo retains created files; undoing a crop record does not delete the free Markdown block. Trash never physically deletes images. Duplicate detection is not visual similarity detection. Relocalization does not rewrite arbitrary Markdown/Canvas text.

Export selected active images as ZIP or into a fresh vault subfolder, optionally with JSON. Attached notes, crops and inactive version files are not copied; their recorded paths remain in metadata. ZIP limits are 4 GiB/65,535 entries.

Back up catalogs, notes and image folders together, preserving vault-relative paths. Uninstalling does not delete them. No paid/AI service is required. URL imports make explicit user-requested network requests; public sources can block downloads or omit origin data. Clipboard/reveal actions are explicit. The distributed plugin does not import Node's filesystem module. See [FORMAT.md](../FORMAT.md) for detailed persistence, limits and recovery behavior.

Attached image notes appear as expandable children of their library in the File Explorer. Markdown files remain real and retain their links. Use **Mark detail** to select a commented area while preserving the original.

## Select images and apply tags together

1. Click an image to select only that image.
2. Hold Ctrl/Cmd while clicking to add or remove images, or Shift to select a range. Drag from empty space for rectangle selection. Check indicators show the selection in Mosaic, Grid and List. The rectangle follows scrolling; Escape cancels it.
3. Type a tag in the selection bar. Existing tags are suggested; commas separate multiple tags.
4. Press **Apply tags** or Enter. Tags are added to all selected references without replacing their existing tags, and any attached Markdown notes synchronize.

**Select results** selects only the current search results. **Clear selection** removes the selection. Double-click opens zoom and retains the opened image in the selection. One **Undo** reverses the batch tag operation. A tag does not create a Markdown note for an image that has no attached note.
