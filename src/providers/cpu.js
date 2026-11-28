// CPU usage provider. Reads the aggregate line from /proc/stat and reports
// a busy percentage relative to the previous sample.

import Gio from 'gi://Gio';

let _last = null; // { total, idle } of the previous sample, null until first call

export function readCpu() {
    const line = _readAggregateLine();
    if (line === null)
        return 0;

    const parts = line.trim().split(/\s+/);
    // Expected layout (after the leading "cpu"):
    //  user nice system idle iowait irq softirq steal guest guest_nice
    let idle = 0;
    let total = 0;
    for (let i = 1; i < parts.length; i++) {
        const value = Number(parts[i]);
        if (Number.isNaN(value))
            continue;
        total += value;
        // Index 4 is `idle`, index 5 is `iowait`. Stat treats them both as
        // idle time; matching the common interpretation, include iowait.
        if (i === 4)
            idle += value;
        else if (i === 5)
            idle += value;
    }

    if (_last === null) {
        _last = { total, idle };
        return 0;
    }

    const totalDelta = total - _last.total;
    const idleDelta = idle - _last.idle;
    _last = { total, idle };

    if (totalDelta <= 0)
        return 0;

    const busyDelta = totalDelta - idleDelta;
    const percent = 100 * (busyDelta / totalDelta);
    return Math.max(0, Math.min(100, percent));
}

function _readAggregateLine() {
    try {
        const [ok, contents] = _readFile('/proc/stat');
        if (!ok)
            return null;
        const firstNewline = contents.indexOf('\n');
        const first = firstNewline === -1 ? contents : contents.substring(0, firstNewline);
        if (!first.startsWith('cpu'))
            return null;
        return first;
    } catch (e) {
        return null;
    }
}

// Read a small text file. Returns [bool, string].
function _readFile(path) {
    const file = Gio.File.new_for_path(path);
    const [ok, data] = file.load_contents(null);
    if (!ok)
        return [false, ''];
    return [true, new TextDecoder('utf-8').decode(data)];
}
