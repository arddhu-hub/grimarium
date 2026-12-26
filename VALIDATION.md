# Validation

## 1.4.3

Two independent layers check the built `dist/main.js`:

- **108 Node tests.** Modules, plus the whole plugin on a real DOM implementation with a host that copies the behavior behind past defects: saving on close, rename bursts, creation events while loading and tabs that are not loaded.
- **`tests/obsidian`: installed Obsidian 1.15.1 for Linux** with a fictional vault and real pointer and keyboard events. It covers unreadable catalogs, renames, typing during synchronization, selection, rectangle, double-click, dragging into notes and Canvas, copying from zoom to the system clipboard, side panes across restart and unload, the explorer, imports and a vault with 8,662 files.

The 13 fictional browser scenes also pass on this build; `docs/demo/capture-results.json` records its version and hash.

**Not covered:** Windows and macOS, third-party themes and folder-note plugins, dragging from external browsers, revealing files in the system explorer, and two computers editing the same library.

# Earlier releases

These notes were written for each release and describe only that version.

## 1.0 validation

1.0.1: thirteen local tests pass, including full license/credit notices embedded in main.js, consistent manifest/lockfile versions and absence of important CSS overrides. CI installs from lockfile and verifies main.js/styles.css provenance attestations before creating a release. Community behavior detections for vault enumeration and clipboard writes are disclosed rather than hidden.

The development build was exercised by its author on Windows/Obsidian 1.15.1, including actual browser-image imports, annotations/tags, gallery/list layout, inspector/actions panes and visual refinements. These observations do not establish support for all sites, themes or platforms.

Automated tests run under Node with a simulated Obsidian host. They cover schema round trips and rejection, queries, thumbnail proportions, palette extraction, binary import/deduplication, save/reopen, annotations/tags/ratings, mode rendering, clipboard embeds, new-tab routing, window-scoped inspector behavior, actions/Properties restoration, interrupted view lifetime and ASCII-safe Unicode UI strings.

Remaining limits: no fully automated installed-Obsidian end-to-end test; no concurrent-edit conflict resolution; no closed-catalog link repair; no generic Grimorio migration wizard; no large-collection benchmark; Linux/macOS unverified. A public version 1.0 marks the supported feature set, not a claim that all possible workflows are tested.

## 1.2.0 validation

Automated coverage adds batch tags/trash/restore, cross-catalog move and undo, rollback on destination write failure, conflicting external edits, display preference preservation during undo, concurrent queued edits, stable IDs/originals across version activation, safe version paths, Ctrl/Shift selection, gallery double-click without replacing nodes, clickable inspector preview, zoom arrow navigation/reset, image/selection context menus, migrated-record duplicate detection, missing-file relocalization and undo, and real temporary-directory exports with UTF-8 metadata and no overwrites.

Native Electron clipboard, OS file reveal/directory picker, actual installed-Obsidian window layout and real browser image decoding/rotation still require interactive user validation; the simulated host does not prove those integrations. No private catalog or images are included in the repository.

## 1.2.1 validation

30 local tests pass. ZIP archives are checked by Python zipfile, including CRC and Unicode metadata. Vault export tests exercise only mocked Vault APIs, unique destinations and traversal rejection. A release-bundle regression test rejects Node filesystem imports. Download dispatch/Blob cleanup is simulated; actual OS download behavior still requires user validation in Obsidian. The community scanner must run against 1.2.1 to confirm its review result.

## 1.3.0 validation

Node tests add optional note creation, a real development-only YAML parser, both sync directions, free-text/custom YAML preservation, independent-field merge, conflicts/stale resolution, invalid markup/ownership, concurrent Markdown edits, closed-catalog notes, note rename, synchronized undo, crop geometry and native Canvas node/edge/layout validity. The production bundle continues using Obsidian's YAML parser, with no runtime npm dependency or Node filesystem import.

The separate Ubuntu/Chromium demonstration executes the compiled plugin in a fictional in-memory vault. It verifies panel-to-note and note-to-panel edits, List label visibility, actual pointer-selected crop output dimensions, note insertion and original preservation. Captures are labeled fictional; the shell/Markdown/Canvas adapters are not native Obsidian. See docs/DEMO.md and docs/demo/capture-results.json. Installed-Obsidian theme/layout, native clipboard and OS integrations still need real-user validation; Linux browser coverage is not a claim of full native Linux Obsidian support.

Final 1.3.0 check: 47 Node tests pass. All six Ubuntu browser scenes pass, including language switching/persistence without modifying user content; documentation captures and fictional data are entirely English. English is the default UI and Portuguese is selectable in plugin settings.

## 1.3.1 follow-up

53 Node tests pass, including note heading persistence, legacy migration, malformed-note protection, readable default names and catalog child indexing. Seven Linux Chromium scenarios cover collapse/expand and duplicate entry hiding. The detail-drag scenario uses trusted CDP mouse press/move/release, saves a PNG and appends it to the attached note. This fictional host is not a native Obsidian appearance test. Native 1.15.1 Modal lifecycle source was read to check compatibility; no application code was copied.

## 1.3.2 follow-up

57 Node tests pass. The `detail-missing` Linux Chromium scenario deletes the synthetic attached note, performs an actual mouse selection, and verifies a fresh note, PNG detail and persisted attachment path. Existing Markdown reuse and tag-derived hash fallback titles have regression coverage. No native app UI was controlled.
## 1.3.3 follow-up

58 Node tests pass. Zoom actions are tested after image navigation. The isolated Linux `folder-index` scenario reproduces a catalog notes folder with an empty same-named folder note, verifies that the redundant folder is hidden, then writes text in that note and verifies that the folder remains accessible. No native Windows UI was controlled; no user files were deleted.


## 1.3.4 follow-up

59 Node tests pass. A new regression checks the distributed CSS and runtime for the removed CSS constructs. Linux Chromium gallery and folder-index scenarios pass, including hiding duplicate entries and restoring visibility for written folder notes. External review results are not inferred from these local checks.

## 1.3.5 follow-up

60 Node tests pass. A stylesheet-wide check found a single duplicate padding in the note button block. The overridden zero-padding declaration was removed; the effective 5px 8px value is retained. No additional browser run was needed for removal of this overridden declaration. External review remains separate.

## 1.4.0 follow-up

62 Node tests pass, adding coverage for preservation/undo of selected-only bulk tags and attached Markdown. The simulated plugin host verifies modifier-free selection and zoom right-click routing after navigation. Linux Chromium `batch-tags` exercises all three modes, visible indicators, suggestions, merging, deduplication, note sync, single Undo and filtered selection. `zoom-copy` verifies context-menu routing using a clipboard-action spy, without accessing the system clipboard. All demonstration files are fictional and English.

## 1.4.1 follow-up

62 Node tests pass. `batch-native` uses trusted CDP mouse input, text insertion and Enter across Grid, Mosaic and List; checks persisted selected-only tags and attached Markdown; verifies last-card deselection does not replace the DOM node; and double-clicks an already-selected image to open zoom. Document-level form submission is blocked during this scenario. Earlier direct-handler browser checks are retained but no longer constitute the only validation of the Apply action. This does not establish native Obsidian compatibility or identify a specific native-host failure cause.

## 1.4.2 follow-up

64 Node tests cover rectangle intersection/reverse drags, additive versus replacement sets and zero-area cards. The simulated plugin host verifies plain/Ctrl/Shift semantics. Trusted CDP input checks these modifiers plus persisted bulk tags in Grid, Mosaic and List. The `marquee` scenario performs actual blank-area drags, checks exactly the first two intersecting records, checks Ctrl-additive preservation of another selected record, and verifies overlay removal in all three modes. Native Obsidian and external drag destinations are not controlled by these tests.
