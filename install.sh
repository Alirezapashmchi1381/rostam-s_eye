#!/usr/bin/env bash
set -euo pipefail

# Topbar System Monitor - GNOME Shell extension installer.

EXTENSION_ID='topbar-system-monitor@local'
DEST="$HOME/.local/share/gnome-shell/extensions/$EXTENSION_ID"
# Resolve the deploy files relative to this script, so the script works from
# any cwd and with paths containing spaces.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Print a session-appropriate reload hint.
session_hint() {
  if [ -n "${WAYLAND_DISPLAY:-}" ]; then
    echo "   Log out and back in to (re)load the extension (Wayland)."
  else
    echo "   Reload GNOME Shell: press Alt+F2, type 'r', press Enter (X11)."
  fi
}

usage() {
  cat <<EOF
Topbar System Monitor - install script

Usage:
  $0                 Install (or refresh) the extension and enable it
  $0 --disable|-d    Disable and remove the extension files
  $0 --help|-h       Show this help

Install path: $DEST
EOF
}

if [ "${#}" -gt 0 ]; then
  case "${1}" in
    --disable | -d)
      echo "==> Disabling Topbar System Monitor extension..."
      if command -v gnome-extensions >/dev/null 2>&1; then
        gnome-extensions disable "$EXTENSION_ID" || true
      else
        echo "   (gnome-extensions not found; skipping disable)"
      fi
      if [ -d "$DEST" ]; then
        rm -rf "$DEST"
        echo "==> Removed $DEST"
      else
        echo "   No installed extension directory found; nothing to remove."
      fi
      echo "==> Done. To fully unload the extension, you must reload the shell."
      session_hint
      exit 0
      ;;
    --help | -h)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: ${1}" >&2
      echo >&2
      usage >&2
      exit 1
      ;;
  esac
fi

# --- Install (default) ---

echo "==> Installing Topbar System Monitor ($EXTENSION_ID)..."
mkdir -p "$DEST"

# --- Resource selection ---
# Ask which resources to monitor; write the selection to config.json in $DEST
# (the same directory extension.js lands in). Comma/space-separated multi-select
# is accepted, plus `all` or an empty answer selects everything.

select_resources() {
  local input sel_cpu sel_mem sel_disk sel_net
  input="$(printf '%s' "${1}" | tr '[:upper:]' '[:lower:]')"
  sel_cpu="false"
  sel_mem="false"
  sel_disk="false"
  sel_net="false"
  if [ -z "$input" ] || [ "$input" = "all" ]; then
    sel_cpu="true"
    sel_mem="true"
    sel_disk="true"
    sel_net="true"
  else
    # Accept both comma and space separated tokens; explode to newlines then test.
    input="$(printf '%s' "$input" | tr ',' ' ')"
    for res in $input; do
      case "$res" in
        cpu) sel_cpu="true" ;;
        mem|ram) sel_mem="true" ;;
        disk|ssd) sel_disk="true" ;;
        net|network) sel_net="true" ;;
      esac
    done
  fi
  if [ "$sel_cpu" = "false" ] && [ "$sel_mem" = "false" ] &&
     [ "$sel_disk" = "false" ] && [ "$sel_net" = "false" ]; then
    return 1
  fi
  CCPU="$sel_cpu"
  CMEM="$sel_mem"
  CDISK="$sel_disk"
  CNET="$sel_net"
  return 0
}

echo "==> Select resources to monitor (CPU / RAM / SSD / Network)"
echo "   Use comma or space separated list, e.g.:  cpu,ram  or  cpu net"
echo "   Enter 'all' (or nothing) to select everything."
answer=""
attempt=1
while [ $attempt -le 2 ]; do
  printf 'Resources: '
  read -r answer || true
  if select_resources "${answer}"; then
    break
  fi
  if [ $attempt -eq 2 ]; then
    echo "   Invalid input; installing all resources."
    CCPU="true"
    CMEM="true"
    CDISK="true"
    CNET="true"
  else
    echo "   Invalid selection; try again (cpu, ram, ssd, net)."
  fi
  attempt=$((attempt + 1))
done

echo "   Monitoring: CPU=${CCPU} RAM=${CMEM} SSD=${CDISK} Network=${CNET}"

if ! rm -rf "$DEST"/*; then
  echo "ERROR: failed to clear existing extension files in $DEST" >&2
  exit 1
fi

# Deploy set: extension entry point, metadata, stylesheet, and the whole src tree.
cp -r "$SCRIPT_DIR/extension.js" "$SCRIPT_DIR/metadata.json" \
      "$SCRIPT_DIR/stylesheet.css" "$SCRIPT_DIR/src" "$DEST/"

# Write the resource selection into the deployed tree (after cleanup/copy so it
# is not cleared by the rm above). Same directory extension.js is read from.
printf '%s' "{\"cpu\":${CCPU},\"mem\":${CMEM},\"disk\":${CDISK},\"net\":${CNET}}" > "$DEST/config.json"

echo "==> Installed to $DEST"

# Compile GSettings schemas if the extension ships any (none currently).
if [ -d "$DEST/schemas" ] && command -v glib-compile-schemas >/dev/null 2>&1; then
  glib-compile-schemas --strict "$DEST/schemas" || echo "   (schema compilation failed; ignoring)"
fi

if ! command -v gnome-extensions >/dev/null 2>&1; then
  echo "   (gnome-extensions not found; skipping enable)"
  echo "==> Done. To finish loading the extension, reload the shell."
  session_hint
  exit 0
fi

# --- Registry-aware enable ---
# A freshly created extension directory is not registered by the running GNOME
# Shell until it rescans, so an immediate `gnome-extensions enable` can race and
# fail with `Extension "<uuid>" does not exist` even though the files are valid.
# Poll the shell's registry for the UUID (it rescans on a short periodic cycle);
# if it appears, enable right away. Otherwise give up gracefully and tell the
# user to reload the shell so the next run succeeds, instead of crashing.
echo "==> Enabling extension..."
ENABLE="$EXTENSION_ID"
registered=0
for _ in $(seq 1 20); do
  if gnome-extensions list 2>/dev/null | grep -qFx "$ENABLE"; then
    registered=1
    break
  fi
  sleep 0.5
done

if [ "$registered" -eq 1 ]; then
  # Also retry enable: it can still fail transiently on a busy shell.
  for _ in $(seq 1 3); do
    if gnome-extensions enable "$ENABLE" >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
  if gnome-extensions info "$ENABLE" 2>/dev/null | grep -q 'Enabled: Yes'; then
    echo "==> Extension enabled and active."
  else
    echo "==> Extension installed (enable pending). Reload the shell to load it."
    session_hint
  fi
else
  echo "==> Note: GNOME Shell has not registered the new extension yet."
  echo "   Reload the shell now; install.sh already placed every file, so"
  echo "   running it again after reload will enable the extension."
  session_hint
fi

echo "==> Done."
exit 0
