// Orchestrates the periodic sampling of every provider and renders a single
// status line into the indicator.

import GLib from 'gi://GLib';

import { readCpu } from './providers/cpu.js';
import { readMem } from './providers/mem.js';
import { readDisk } from './providers/disk.js';
import { NetSampler } from './providers/net.js';
import { formatKbpS, formatSize, formatPercent } from './format.js';
import { EYE_ART } from './art.js';

// Read cadence (seconds) and label layout. Tweak here only.
const UPDATE_SECONDS = 1;

// Single-line monospace eye watermark shown on the status line (blue). The
// glyph mirrors the iris of the BANNER emblem in src/art.js.
const EYE_MARKUP = `<span font_family="monospace" font_weight="900" foreground="#0657d1">${EYE_ART}</span>`;

// Box border-radius (px) by number of rendered segments. Fewer segments make
// the box shorter, so the corner arc grows to keep it pill-shaped.
const BORDER_RADIUS = { 4: 10, 3: 10, 2: 14, 1: 18 };

// Numeric font size (pt) by number of rendered segments. More segments shrink
// the digits so the line stays compact in the top bar. Slightly bumped over
// the label size so the readouts pop. Lowered for a slimmer cap in the bar.
const FONT_SIZES = { 4: '11pt', 3: '11pt', 2: '12pt', 1: '13pt' };

export class SystemMonitor {
    constructor(opts = {}) {
        this._sel = opts.sel ?? { cpu: true, mem: true, disk: true, net: true };
        // Validate each key is a boolean; force invalid entries to `true`.
        for (const key of ['cpu', 'mem', 'disk', 'net']) {
            if (typeof this._sel[key] !== 'boolean')
                this._sel[key] = true;
        }
        // Never render an empty line: if nothing is selected, enable all.
        if (Object.values(this._sel).filter(Boolean).length === 0) {
            this._sel = { cpu: true, mem: true, disk: true, net: true };
        }

        this._net = new NetSampler();
        this._previousNet = this._net.sample();
        this._timer = null;
        this._indicator = null;
    }

    start(indicator) {
        if (this._timer !== null)
            return;
        this._indicator = indicator;
        // Run once immediately, then keep polling on the set interval.
        this._tick();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,
            UPDATE_SECONDS, () => this._tick());
    }

    stop() {
        if (this._timer !== null) {
            GLib.source_remove(this._timer);
            this._timer = null;
        }
        this._indicator = null;
    }

    _tick() {
        const cpu = _safe(readCpu, 0);
        const mem = _safe(readMem, { used: 0, total: 0, percent: 0 });
        const disk = _safe(readDisk, { used: 0, total: 0, percent: 0 });

        let rxKiBs = 0;
        let txKiBs = 0;
        try {
            const d = this._net.delta(this._previousNet);
            rxKiBs = d.rxKiBs;
            txKiBs = d.txKiBs;
            this._previousNet = this._net.sample();
        } catch (e) {
            log(`[topbar-system-monitor] net sampling failed: ${e}`);
        }

        // The │ separator must carry font_family="monospace": without it it
        // inherits the box's UI font (Cantarell, italic+bold), which has no
        // U+2502 glyph and renders as a tofu square. Monospace backs it.
        const sep = '<span font_family="monospace" foreground="#ffffff">│</span>';
        // Pango markup has no `class` attribute, so the ".monitor-value" CSS
        // selector in stylesheet.css can never match these spans. Use the Pango
        // attributes that actually exist (font_family, foreground) to style the
        // numeric values: monospace (digit-style) in off-white #F9F9F9, while
        // the surrounding CPU/RAM/SSD labels stay green via the box CSS `color`.
        const font_size = FONT_SIZES[Object.values(this._sel).filter(Boolean).length] ?? '11pt';
        // DSEG7 Classic is a real 7-segment / LED-display family (installed into
        // ~/.local/share/fonts and visible to Pango via fontconfig). Its digits
        // are equal-width, so changing values cause no horizontal jitter (the
        // role tabular-nums would play in CSS). No font_weight is set: the
        // installed face is Regular-only, and a synthesized bold would smear
        // the thin segment strokes.
        // Escape dynamic values for Pango markup: PNG-throughput reads like
        // "<1 KiB/s" and the "/" in "MiB/s" would otherwise be parsed as tags.
        const esc = s =>
            String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
                .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        // Numeric readout: pure-white DSEG7 digits at the segment font size.
        // DSEG7 Classic is fixed-width, so equal-width digits keep the readout
        // from jittering horizontally as values change (the role tabular-nums
        // would play in CSS). No font_weight is set: the installed face is
        // Regular-only and a synthesized bold would smear its segment strokes.
        const val = s =>
            `<span font_family="DSEG7 Classic" font_size="${font_size}" foreground="#ffffff">${esc(s)}</span>`;
        // Trailing unit (% / KiB/s / MiB/s ...) behind a value: smaller,
        // dimmed, non-bold so the primary number dominates. SI-unit-plus-order
        // strings like "MiB/s" are one token, so no inner word-break issue.
        const unit = s =>
            `<span font_family="monospace" font_size="6.5pt" foreground="#c7c7c7">${esc(s)}</span>`;

        // Status segments (CPU / RAM / SSD) only. The network readout and the
        // ASCII eye watermark are rendered into their own fixed-width actors
        // (see the setStatus / setNetwork / setArt calls below) so their size
        // can never shift, compress or hide one another on any tick.
        const seg = [];
        if (this._sel.cpu)
            seg.push(`CPU ${val(formatPercent(cpu, 0).replace('%', ''))}${unit('%')}`);
        if (this._sel.mem) {
            const used = formatSize(mem.used, 1);
            const total = formatSize(mem.total, 1);
            seg.push(`RAM ${val(used.replace(/ (K|M|G|T)iB$/, ''))}${unit(used.match(/ (K|M|G|T)iB$/)?.[0] ?? '')}/${val(total.replace(/ (K|M|G|T)iB$/, ''))}${unit(total.match(/ (K|M|G|T)iB$/)?.[0] ?? '')}`);
        }
        if (this._sel.disk)
            seg.push(`SSD ${val(formatPercent(disk.percent, 1).replace('%', ''))}${unit('%')}`);

        const line = seg.join(` ${sep} `);

        if (this._indicator) {
            const n = Object.values(this._sel).filter(Boolean).length;
            this._indicator.setBorderRadius(BORDER_RADIUS[n] ?? 12);

            // Append the ASCII eye watermark: it lives in its own
            // non-ellipsized, x_expand:false actor, so updates anywhere to the
            // left (including the network readout) can never move or clip it.
            this._indicator.setArt(' ' + EYE_MARKUP);

            // Rendering the network readout into its own fixed-width actor.
            // Each raw throughput string is split into a numeric run and its
            // unit. The .monitor-net CSS min/max-width lock is the hard
            // guarantee the box keeps one footprint tick-to-tick; the numeric
            // run is intentionally not zero-padded because that lock -- not
            // digit count -- is what pins the width, and unpadded numbers read
            // naturally ("9", "42", "999").
            const netCell = this._sel.net ? netCells(rxKiBs, txKiBs, val, unit, font_size) : '';
            this._indicator.setNetwork(netCell);

            this._indicator.setStatus(line);
        }

        return GLib.SOURCE_CONTINUE;
    }
}

// Builds the network readout markup for the fixed-width network actor.
//
// Each throughput string ("4.2 Kb/s", "120.5 Mb/s", "<1 Kb/s" ...) is split
// into a numeric run and its trailing unit. The numeric run is not zero-padded:
// the .monitor-net min/max-width CSS lock guarantees the box one stationary
// footprint on every tick regardless of magnitude, so values keep their natural
// width ("9", "42", "120.5"). The unit keeps its own width (Kb/s vs Mb/s
// differ).
function netCells(rxKiBs, txKiBs, val, unit, font_size) {
    // Round a raw KiB/s value to one decimal place (always showing the .0, e.g.
    // "16.0"), then render it under a leading "net" tag as the request asked.
    // The unit run (Kb/s / Mb/s / Gb/s ...) is appended from the formatted string
    // so the decimal magnitude stays intact.
    const cell = (v, dir) => {
        const fmt = formatKbpS(v, 0); // "16 Kb/s", "<1 Kb/s", "2 Mb/s" (integer, no decimals)
        const raw = String(fmt);
        const lt = raw.startsWith('<');
        const body = raw.replace(/^</, '').trim();
        const num = body.match(/^[0-9.]+/)?.[0] ?? '0';
        const unitPart = body.slice(num.length).trim();
        // Render the raw numeral ("<1" keeps its leading '<'). No zero-padding:
        // the .monitor-net CSS min/max-width lock is what pins the box size.
        const label = `<span font_family="DSEG7 Classic" font_size="${font_size}" foreground="#7ee07e">Net</span>`;
        // ▲ / ▼ / < have no DSEG7 glyph (DSEG7 covers digits and punctuation
        // only), so they must NOT carry the DSEG7 family or they render as tofu
        // boxes. Route those glyphs through monospace, which backs them with a
        // real glyph.
        const navigancy = `<span font_family="monospace" font_size="${font_size}" foreground="#7ee07e">`;
        const lead = lt ? `${navigancy}<</span>` : '';
        const isDig = c => /[0-9.]/.test(c);
        const dirSpan = `<span font_family="monospace" font_size="${font_size}" foreground="#7ee07e">${dir}</span>`;
        return `${label} ${dirSpan} ${lead}${num.split('').map(c => isDig(c) ? val(c) : c).join('')}${unit(' ' + unitPart)}`;
    };
    return `${cell(rxKiBs, '▲')} ${cell(txKiBs, '▼')}`;
}

// Run a provider, returning `fallback` if it throws. Logs the first error
// so a persistent failure is diagnosable without spamming the log each tick.
const _loggedErrors = new Set();
function _safe(fn, fallback) {
    try {
        return fn();
    } catch (e) {
        const msg = String(e);
        if (!_loggedErrors.has(msg)) {
            _loggedErrors.add(msg);
            log(`[topbar-system-monitor] provider error: ${msg}`);
        }
        return fallback;
    }
}
