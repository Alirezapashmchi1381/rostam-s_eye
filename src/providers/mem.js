// Memory usage provider. Reads MemTotal / MemAvailable from /proc/meminfo
// (values are in kibibytes).

import Gio from 'gi://Gio';

export function readMem() {
    const info = _readMemInfo();
    const total = info.get('memtotal');
    const available = info.get('memavailable');

    if (total <= 0)
        return { used: 0, total: 0, percent: 0 };

    const used = Math.max(0, total - available);
    const percent = 100 * (used / total);
    return { used, total, percent };
}

function _readMemInfo() {
    const out = new Map();
    try {
        const [ok, data] = _read('/proc/meminfo');
        if (ok) {
            const text = new TextDecoder('utf-8').decode(data);
            for (const line of text.split('\n')) {
                const colon = line.indexOf(':');
                if (colon === -1)
                    continue;
                const key = line.substring(0, colon).trim().toLowerCase();
                const value = Number(line.substring(colon + 1).trim().split(/\s+/)[0]);
                out.set(key, Number.isNaN(value) ? 0 : value);
            }
        }
    } catch (e) {
        // fall through with whatever we parsed
    }
    return out;
}

function _read(path) {
    const file = Gio.File.new_for_path(path);
    const [ok, data] = file.load_contents(null);
    return [ok, data];
}
