// Extension entry point. Creates the top-bar indicator and starts the
// system monitor.

import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { StatusButton } from './src/indicator.js';
import { SystemMonitor } from './src/monitor.js';
import { BANNER } from './src/art.js';

export default class TopbarSystemMonitorExtension {
    enable() {
        // Print the project emblem to the shell log once on startup; each line
        // is 45 columns so it stays intact in an 80-column journal.
        for (const line of BANNER) log(line);
        try {
            this._btn = new StatusButton();
            // 'left' box, positioned at the far-left of the top bar (index 0).
            Main.panel.addToStatusArea('topbar-system-monitor', this._btn, 0, 'left');

            // Read the resource selection written by install.sh. On any error
            // (missing/unreadable/unparseable config) fall back to all resources.
            let sel = { cpu: true, mem: true, disk: true, net: true };
            try {
                // GJS does not expose the `URL` global, so resolve config.json
                // from import.meta.url via plain string ops.
                const meta = import.meta.url.replace(/^file:\/\//, '');
                const cfg = meta.substring(0, meta.lastIndexOf('/')) + '/config.json';
                const [ok, bytes] = GLib.file_get_contents(cfg);
                if (ok) {
                    const cfg = JSON.parse(new TextDecoder().decode(bytes));
                    sel = {
                        cpu: Boolean(cfg.cpu),
                        mem: Boolean(cfg.mem),
                        disk: Boolean(cfg.disk),
                        net: Boolean(cfg.net),
                    };
                }
            } catch (e) {
                log(`[topbar-system-monitor] config read failed (falling back to all): ${e}`);
            }

            this._mon = new SystemMonitor(sel);
            this._mon.start(this._btn);
        } catch (e) {
            log(`[topbar-system-monitor] enable failed: ${e}`);
            this._teardown();
            throw e;
        }
    }

    disable() {
        this._teardown();
    }

    _teardown() {
        if (this._mon) {
            try {
                this._mon.stop();
            } catch (e) {
                log(`[topbar-system-monitor] stop failed: ${e}`);
            }
            this._mon = null;
        }

        if (this._btn) {
            try {
                this._btn.destroy();
            } catch (e) {
                log(`[topbar-system-monitor] destroy failed: ${e}`);
            }
            this._btn = null;
        }
    }
}
