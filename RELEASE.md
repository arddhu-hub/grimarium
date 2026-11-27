Grimarium 1.0.1 addresses community review recommendations:

- CSS uses scoped selectors instead of !important.
- Build uses a committed npm lockfile and npm ci.
- Release assets carry GitHub build-provenance attestations.
- Only the three Obsidian-supported assets are attached; full license/credit notices remain embedded in main.js and corresponding source remains in the tagged repository.
- Vault enumeration and user-initiated clipboard writes are documented explicitly.

No catalog migration is needed. Install main.js, manifest.json and styles.css in .obsidian/plugins/grimarium/ or use the Obsidian update flow when available.
