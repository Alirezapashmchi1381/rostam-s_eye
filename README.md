# Rostam Eye

```
╔═══════════════════════════════════════════════════════════════════════╗
║                         ╱╲                 ╱╲                         ║
║                     ▄▓▓▓▒▒░░░▒▒▓▓▓◉▓▓▓▒▒░░░▒▒▓▓▓▄                     ║
║                     ▄▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▄                     ║
║                                                                       ║
║      █████ █████ █████ █████  ███  █   █       █████ █   █ █████      ║
║      █   █ █   █ █       █   ██ ██ ██ ██       █     █   █ █          ║
║      ████  █   █ █████   █   █████ █ █ █       █████  █ █  █████      ║
║      █  █  █   █     █   █   █   █ █   █       █       █   █          ║
║      █   █ █████ █████   █   █   █ █   █       █████   █   █████      ║
║─────────────────────────────●─────────────────────────────────────────║
║           sharp watcher over four live signals every second           ║
║        CPU 42% │ RAM 3.2/16 GiB │ SSD 61% │ ▲ 0.4 ▼ 1.1 MiB/s         ║
╚═══════════════════════════════════════════════════════════════════════╝
```

A GNOME Shell extension that shows a system status widget (CPU, RAM, SSD and
network throughput) in the top bar, just left of the clock, updating once per
second.

Targets GNOME Shell 46 (ESM extension). Reads live metrics from `/proc`
via `Gio`; no `libgtop` required.

```
CPU 42% │ RAM 3.2/16 GiB │ SSD 61% │ ▲ 0.4 ▾ 1.1 MiB/s
```

## Layout

```
monitor/
  metadata.json
  extension.js      # extension entry point
  src/
    indicator.js    # top-bar StatusButton
    monitor.js      # 1s tick loop, renders the status line
    providers/
      cpu.js        # /proc/stat delta
      mem.js        # /proc/meminfo
      disk.js       # Gio filesystem info on /
      net.js        # /proc/net/dev deltas
    format.js       # human-readable number formatting
    art.js          # branding: BANNER emblem, single-line eye watermark
  test/
    smoke.mjs       # runs against the live /proc via real gjs
```

## Install

Run from the repo root:

```bash
./install.sh
```

This copies the extension files into
`~/.local/share/gnome-shell/extensions/topbar-system-monitor@local` and enables
it. On an X11 session, reload the shell with `Alt+F2`, type `r`, press Enter;
on Wayland, log out and back in.

To uninstall:

```bash
./install.sh --disable
```

To verify it loaded: `gnome-extensions show topbar-system-monitor@local`.

## Verify

Syntax-check every source file (Node parses ESM module syntax):

```bash
node --check extension.js
node --check src/*.js src/providers/*.js
```

Run the smoke test against the live system (real gjs, real `/proc`):

```bash
gjs -m test/smoke.mjs
```

## Configuration

The refresh cadence and label layout live in `src/monitor.js` under the
`UPDATE_SECONDS` constant.
