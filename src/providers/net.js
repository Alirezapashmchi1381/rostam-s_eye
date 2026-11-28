// Network throughput sampler. Parses /proc/net/dev and tracks deltas
// between samples to derive per-second throughput.

import Gio from 'gi://Gio';

// Once an active interface is chosen it is cached so the displayed link
// does not flap between samples.
let _chosenInterface = null;

export class NetSampler {
    constructor() {
        this._prev = this._grabBytes();
    }

    // Returns { rx, tx } in bytes for the current sample.
    sample() {
        return this._grabBytes();
    }

    // Returns { rxKiBs, txKiBs } throughput relative to the previous
    // sample baseline. Caller is expected to pass the sample() result
    // captured on the prior tick (monitor ticks once per second).
    delta(prev) {
        const cur = this._grabBytes();
        const rxKiBs = Math.max(0, (cur.rx - prev.rx) / 1024);
        const txKiBs = Math.max(0, (cur.tx - prev.tx) / 1024);
        return { rxKiBs, txKiBs };
    }

    _grabBytes() {
        const ifaces = _readInterfaces();
        const chosen = _resolveInterface(ifaces);

        if (chosen === null)
            return { rx: 0, tx: 0 };

        const entry = ifaces.get(chosen) || { rx: 0, tx: 0 };
        return { rx: entry.rx, tx: entry.tx };
    }
}

// Aggregate bytes for the chosen interface. Caches the selection.
function _resolveInterface(ifaces) {
    if (_chosenInterface !== null && ifaces.has(_chosenInterface))
        return _chosenInterface;

    const active = _firstActive(ifaces);
    if (active !== null) {
        _chosenInterface = active;
        return active;
    }

    // Fall back deterministically to the first non-loopback interface.
    for (const name of ifaces.keys()) {
        if (name !== 'lo') {
            _chosenInterface = name;
            return name;
        }
    }

    _chosenInterface = null;
    return null;
}

function _firstActive(ifaces) {
    for (const [name, counts] of ifaces) {
        if (name === 'lo')
            continue;
        if (counts.rx > 0 || counts.tx > 0)
            return name;
    }
    return null;
}

// Parse rx/tx receive/transmit byte counters from /proc/net/dev. Returns
// a Map<string, {rx: number, tx: number}>.
function _readInterfaces() {
    const out = new Map();
    let text = '';
    try {
        const file = Gio.File.new_for_path('/proc/net/dev');
        const [ok, data] = file.load_contents(null);
        if (!ok)
            return out;
        text = new TextDecoder('utf-8').decode(data);
    } catch (e) {
        return out;
    }

    const lines = text.split('\n');
    // Skip the two header lines.
    for (let i = 2; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim() === '')
            continue;

        const colon = line.indexOf(':');
        if (colon === -1)
            continue;

        const name = line.substring(0, colon).trim();
        const fields = line.substring(colon + 1).trim().split(/\s+/);
        if (fields.length < 2)
            continue;

        const rx = Number(fields[0]);
        const tx = Number(fields[8]);
        out.set(name, {
            rx: Number.isNaN(rx) ? 0 : rx,
            tx: Number.isNaN(tx) ? 0 : tx,
        });
    }

    return out;
}
