// Smoke test. Runs under the real gjs against the live /proc filesystem.
// Providers import only gi://Gio, which gjs provides natively, so no stubs
// are required.
//
//   gjs -m test/smoke.mjs

import { readCpu } from '../src/providers/cpu.js';
import { readMem } from '../src/providers/mem.js';
import { readDisk } from '../src/providers/disk.js';
import { NetSampler } from '../src/providers/net.js';
import { formatKbpS, formatKiBPS, formatSize, formatPercent } from '../src/format.js';

let failures = 0;

function check(name, cond, detail = '') {
    const status = cond ? 'PASS' : 'FAIL';
    if (!cond)
        failures++;
    console.log(`[${status}] ${name}${detail ? ` (${detail})` : ''}`);
}

// --- CPU ---
const cpu1 = readCpu();
const cpu2 = readCpu(); // second call produces a real delta
check('cpu in [0,100]', cpu1 >= 0 && cpu1 <= 100, `first=${cpu1.toFixed(2)}`);
check('cpu delta valid', cpu2 >= 0 && cpu2 <= 100, `second=${cpu2.toFixed(2)}`);

// --- Memory ---
const mem = readMem();
check('mem.total > 0', mem.total > 0, `total=${mem.total} kB`);
check('mem.used in [0,total]', mem.used >= 0 && mem.used <= mem.total, `used=${mem.used}`);
check('mem.percent clamped', mem.percent >= 0 && mem.percent <= 100, `percent=${mem.percent.toFixed(1)}`);

// --- Disk ---
const disk = readDisk();
check('disk.total > 0', disk.total > 0, `total=${disk.total} bytes`);
check('disk percent in [0,100]', disk.percent >= 0 && disk.percent <= 100, `percent=${disk.percent.toFixed(1)}`);

// --- Network (delta >= 0) ---
const net = new NetSampler();
const base = net.sample();
const d = net.delta(base);
check('net.delta rx >= 0', d.rxKiBs >= 0, `rx=${d.rxKiBs.toFixed(2)} KiB/s`);
check('net.delta tx >= 0', d.txKiBs >= 0, `tx=${d.txKiBs.toFixed(2)} KiB/s`);

// --- Formatting ---
check('formatKiBPS(<1)', formatKiBPS(0.3) === '<1 KiB/s', formatKiBPS(0.3));
check('formatKiBPS(512)', formatKiBPS(512) === '512 KiB/s', formatKiBPS(512));
check('formatKiBPS(miB)', formatKiBPS(2048) === '2 MiB/s', formatKiBPS(2048));
check('formatSize(16)', formatSize(16) === '16 KiB', formatSize(16));
check('formatSize(giB)', formatSize(4 * 1024 * 1024) === '4 GiB', formatSize(4 * 1024 * 1024));
check('formatPercent(42.3)', formatPercent(42.3) === '42.3%', formatPercent(42.3));

// --- Precision (network 2dp / RAM 1dp / CPU integer) ---
check('formatKiBPS(16) 2dp', formatKiBPS(16) === '16 KiB/s', formatKiBPS(16));
check('formatKiBPS(16) 1dp', formatKiBPS(16, 1) === '16 KiB/s', formatKiBPS(16, 1));
check('formatKiBPS(0.3) 1dp sentinel', formatKiBPS(0.3, 1) === '<1 KiB/s', formatKiBPS(0.3, 1));
check('formatKiBPS(2048) 1dp', formatKiBPS(2048, 1) === '2 MiB/s', formatKiBPS(2048, 1));
check('formatKiBPS(16) 0dp int', formatKiBPS(16, 0) === '16 KiB/s', formatKiBPS(16, 0));
check('formatKiBPS(2048) 0dp int', formatKiBPS(2048, 0) === '2 MiB/s', formatKiBPS(2048, 0));
// Throughput uses binary tiers up to GiB/s (no MiB cap); 5242880 KiB = 5 GiB.
check('formatKiBPS(5242880) 0dp giB', formatKiBPS(5242880, 0) === '5 GiB/s', formatKiBPS(5242880, 0));
check('formatKiBPS(5GiB) giB', formatKiBPS(5 * 1024 * 1024) === '5 GiB/s', formatKiBPS(5 * 1024 * 1024));
check('formatKiBPS(10GiB) giB', formatKiBPS(10 * 1024 * 1024) === '10 GiB/s', formatKiBPS(10 * 1024 * 1024));
check('formatKiBPS(1GiB) boundary', formatKiBPS(1048576, 0) === '1 GiB/s', formatKiBPS(1048576, 0));
check('formatKiBPS(1MiB) boundary', formatKiBPS(1024) === '1 MiB/s', formatKiBPS(1024));
check('formatKiBPS(1MiB) 0dp boundary', formatKiBPS(1024, 0) === '1 MiB/s', formatKiBPS(1024, 0));
check('formatSize(16, 1) 1dp', formatSize(16, 1) === '16 KiB', formatSize(16, 1));
check('formatSize(giB, 1) 1dp', formatSize(4 * 1024 * 1024, 1) === '4 GiB', formatSize(4 * 1024 * 1024, 1));
// Size formatting keeps GiB/TiB (independent of throughput units).
check('formatSize(giB) keeps GiB', formatSize(4 * 1024 * 1024) === '4 GiB', formatSize(4 * 1024 * 1024));
check('formatPercent(42.3, 0) integer', formatPercent(42.3, 0) === '42%', formatPercent(42.3, 0));
check('formatPercent(42.6, 0) round', formatPercent(42.6, 0) === '43%', formatPercent(42.6, 0));
// SSD/disk precision regression: monitor.js renders disk percent at 1dp.
check('formatPercent(42.3, 1) ssd 1dp', formatPercent(42.3, 1) === '42.3%', formatPercent(42.3, 1));

// --- formatKbpS (SI decimal bit units, 1000-base) ---
check('formatKbpS(<1) sentinel', formatKbpS(0.3) === '<1 Kb/s', formatKbpS(0.3));
check('formatKbpS(0) zero', formatKbpS(0) === '<1 Kb/s', formatKbpS(0));
check('formatKbpS(16) Kb tier', formatKbpS(16) === '131.07 Kb/s', formatKbpS(16));
check('formatKbpS(16) 0dp Kb tier', formatKbpS(16, 0) === '131 Kb/s', formatKbpS(16, 0));
check('formatKbpS(2048) Mb tier', formatKbpS(2048) === '16.78 Mb/s', formatKbpS(2048));
check('formatKbpS(2048) 0dp Mb tier', formatKbpS(2048, 0) === '17 Mb/s', formatKbpS(2048, 0));
// Exact 1000 Kb boundary rescales to Mb (no >=1000 Kb / no double-scaling).
check('formatKbpS(1000Kb) cross to Mb', formatKbpS(122.0703125, 0) === '1 Mb/s', formatKbpS(122.0703125, 0));
check('formatKbpS(1Gb) Gb tier', formatKbpS(122070.3125) === '1 Gb/s', formatKbpS(122070.3125));
check('formatKbpS(5Gb) 0dp Gb tier', formatKbpS(610351.5625, 0) === '5 Gb/s', formatKbpS(610351.5625, 0));
// Unit is lowercase SI 'b' (bits), and non-sentinel readouts carry no raw '<'.
check('formatKbpS unit lowercase b', formatKbpS(16).includes('Kb/s') && !formatKbpS(16).includes('KiB'), formatKbpS(16));
check('formatKbpS no stray <', !formatKbpS(2048).includes('<') && !formatKbpS(122070.3125).includes('<'), formatKbpS(2048));

// --- Trailing-zero stripping edge cases ---
check('edge "1.00" -> "1"', formatPercent(1) === '1%', formatPercent(1));
check('edge "16.04" kept', formatSize(16.04) === '16.04 KiB', formatSize(16.04));
check('edge "1.30" -> "1.3"', formatPercent(1.3) === '1.3%', formatPercent(1.3));
check('edge "0.00" -> "0"', formatPercent(0) === '0%', formatPercent(0));
check('edge 100 no dot', formatPercent(100) === '100%', formatPercent(100));

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
if (failures > 0)
    import('system').then(({ exit }) => exit(1));
