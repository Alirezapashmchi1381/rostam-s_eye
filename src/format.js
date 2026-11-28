// Formatting helpers for display strings.

// Formats a KiB/s throughput value, e.g. "1.2 GiB/s" or "<1 KiB/s".
// `digits` sets the decimal precision (default 2).
// Throughput uses the natural binary unit tiers (Ki/Mi/GiB/s, 1024-based),
// mirroring formatSize() so a large readout like "5.00 GiB/s" lands on the
// GiB scale instead of a huge MiB number.
export function formatKiBPS(k, digits = 2) {
    if (k < 1)
        return '<1 KiB/s';

    if (k < 1024)
        return `${_round(k, digits)} KiB/s`;

    const mib = k / 1024;
    if (mib < 1024)
        return `${_round(mib, digits)} MiB/s`;

    const gib = mib / 1024;
    return `${_round(gib, digits)} GiB/s`;
}

// Formats a KiB/s throughput value as SI decimal bit units (Kb/Mb/Gb/s, 1000-base),
// e.g. "1.23 Mb/s" or "<1 Kb/s". The network readout self-scales across tiers.
// `k` is the binary KiB/s quantity (delta() returns rxKiBs/txKiBs); it is converted
// to SI bits first (KiB/s x 8.192 = Kb/s, since 1024 bytes * 8 bits / 1000), then the
// converted Kb quantity is scaled on 1000-tier boundaries. `digits` sets precision.
export function formatKbpS(k, digits = 2) {
    if (k < 1)
        return '<1 Kb/s';

    const kbps = k * 8.192; // KiB/s -> Kb/s
    if (kbps < 1000)
        return `${_round(kbps, digits)} Kb/s`;

    if (kbps < 1e6)
        return `${_round(kbps / 1000, digits)} Mb/s`;

    return `${_round(kbps / 1e6, digits)} Gb/s`;
}

// Formats a kibibyte quantity as a human size, e.g. 32768 -> "32 MiB".
// `digits` sets the decimal precision (default 2).
export function formatSize(kb, digits = 2) {
    if (kb < 1024)
        return `${_round(kb, digits)} KiB`;

    const mib = kb / 1024;
    if (mib < 1024)
        return `${_round(mib, digits)} MiB`;

    const gib = mib / 1024;
    if (gib < 1024)
        return `${_round(gib, digits)} GiB`;

    const tib = gib / 1024;
    return `${_round(tib, digits)} TiB`;
}

// Formats a percentage, e.g. 42.3 -> "42%".
export function formatPercent(p, digits = 2) {
    const clamped = Math.max(0, Math.min(100, p));
    return `${_round(clamped, digits)}%`;
}

function _round(value, digits) {
    const factor = 10 ** digits;
    const s = (Math.round(value * factor) / factor).toFixed(digits);
    // Strip trailing fractional zeros ("42.30%" -> "42.3%"), and once the
    // fraction fully empties drop the dot too ("16.00 KiB" -> "16 KiB").
    // Guard on '.' so integer (digits=0) call sites are never mangled.
    if (s.includes('.'))
        return s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
}
