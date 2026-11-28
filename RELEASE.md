# Grimarium 1.3.2

**Mark detail** now creates the image note automatically if needed, without interrupting the selected area or comment. A stale attachment pointing at a missing note is also handled: a fresh note is created and linked using the annotation and tags still stored in the catalog. Missing free-form Markdown content cannot be recovered from the catalog.

New notes use the readable image name. For raw hash names, the fallback combines “Image reference” with up to two image tags; duplicate names receive numeric suffixes. Existing notes are reused and never overwritten. Existing note filenames are not renamed by this patch.

Validated with 57 Node tests including missing-note recreation, attachment reuse and tag-based filenames, plus the isolated Linux browser detail-selection flow.
