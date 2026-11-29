# Grimarium 1.3.3

- The zoom viewer now offers **Create/Open note** and **Mark detail**. Both act on the currently displayed image, including after navigating between images. Creating a note uses the automatic note workflow.
- Hide the redundant physical note folder when its only extra file is an empty, same-named folder note. This handles folder-note plugins without deleting any files. Written folder notes and unrelated content keep their folder visible.
- 58 Node tests cover empty versus written folder notes and zoom action targets after navigation. Existing catalog paths, image files and Markdown are preserved.
