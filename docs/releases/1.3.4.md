# Grimarium 1.3.4

Fix the CSS review findings without disabling note grouping:

- Replace blanket button resets with explicit CSS properties.
- Replace relational explorer selectors with plugin-managed classes, including runtime-generated rules for image asset folders.
- Remove these classes on unload so ordinary vault files and folders remain accessible.
- Add a regression check covering both distributed CSS and the compiled runtime.

59 Node tests pass. Linux Chromium regression scenarios verify library child grouping, collapse/expand, duplicate hiding, and preservation of written folder notes. Installable assets remain reproducible and attested. Confirmation by the external Obsidian review requires its next scan.
