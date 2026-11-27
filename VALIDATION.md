# 1.0 validation

1.0.1: thirteen local tests pass, including full license/credit notices embedded in main.js, consistent manifest/lockfile versions and absence of important CSS overrides. CI installs from lockfile and verifies main.js/styles.css provenance attestations before creating a release. Community behavior detections for vault enumeration and clipboard writes are disclosed rather than hidden.

The development build was exercised by its author on Windows/Obsidian 1.15.1, including actual browser-image imports, annotations/tags, gallery/list layout, inspector/actions panes and visual refinements. These observations do not establish support for all sites, themes or platforms.

Automated tests run under Node with a simulated Obsidian host. They cover schema round trips and rejection, queries, thumbnail proportions, palette extraction, binary import/deduplication, save/reopen, annotations/tags/ratings, mode rendering, clipboard embeds, new-tab routing, window-scoped inspector behavior, actions/Properties restoration, interrupted view lifetime and ASCII-safe Unicode UI strings.

Remaining limits: no fully automated installed-Obsidian end-to-end test; no concurrent-edit conflict resolution; no closed-catalog link repair; no generic Grimorio migration wizard; no large-collection benchmark; Linux/macOS unverified. A public version 1.0 marks the supported feature set, not a claim that all possible workflows are tested.
