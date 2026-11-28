// Branding art for the Rostam Eye extension.
//
// BANNER is the compact project emblem: 5 lines, each exactly 45 columns, so
// it renders without wrapping in an 80-column terminal. Symmetry is enforced
// around the `◉` pupil on the center line. It is not drawn onto the status
// line (which must stay single-line); it is the extension's identity mark for
// logs, docs, and diagnostics.
//
// EYE_ART is the single-line monospace eye watermark that actually appears at
// the end of the top-bar status line in `src/monitor.js`.

export const BANNER = [
    '╔═══════════════════════════════════════════╗',
    '║     ╱▄▓▓◉▓▓▄ ◉ ROSTAM EYE ◉ ▄▓▓◉▓▓▄╲      ║',
    '║    ── CPU │ RAM │ SSD │ NET ─────────     ║',
    '║     four live signals · every second      ║',
    '╚═══════════════════════════════════════════╝',
];

// Single-line monospace eye watermark shown at the end of the top-bar status
// line. Shrunk so it takes less room on the status line: it now matches the
// compact eye drawn in the BANNER emblem (─8 chars vs the old 15), reading as
// a closure of an eye (white ▄ sclera, ▓ iris, ◉ pupil) framed by lid strokes
// (╱ ╲) and symmetric around the pupil. It is tinted blue (#0657d1) at the
// render site in src/monitor.js; the digits it carries are the 3-digit numeric
// readouts supplied per tick (see monitor.js pad3).
export const EYE_ART = '╱▄▓▓◉▓▓▄╲';
