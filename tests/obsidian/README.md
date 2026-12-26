# Installed-Obsidian tests

Runs `dist/` inside a real Obsidian for Linux, on a private X display, with a vault that is created and deleted for each scenario. The builder refuses any destination whose path does not contain `grimarium-test`.

Requirements: `xvfb`, `openbox`, `xdotool`, `xclip`, Python 3 with `websocket-client`, and Obsidian extracted from its official `.deb`:

```sh
curl -LO https://github.com/obsidianmd/obsidian-releases/releases/download/v1.15.1/obsidian_1.15.1_amd64.deb
dpkg-deb -x obsidian_1.15.1_amd64.deb /tmp/obsidian
npm run build
OBSIDIAN=/tmp/obsidian/opt/Obsidian/obsidian python3 tests/obsidian/run.py            # everything
OBSIDIAN=/tmp/obsidian/opt/Obsidian/obsidian python3 tests/obsidian/run.py renames    # one scenario
```

Scenarios: `unreadable`, `renames`, `typing`, `pointer`, `dragging`, `panes`, `explorer`, `imports`, `load`. The working folder defaults to `/tmp/grimarium-test`; set `GRIMARIUM_WORK` to change it.
