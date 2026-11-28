// Indicator button shown in the top bar. Holds three fixed actors laid out
// left-to-right: the status line (CPU/RAM/SSD + separators), the network
// readout (independently locked to a fixed width so changing throughput
// never pushes its siblings), and the ASCII eye watermark (fixed-size,
// never ellipsized). Keeping the network readout a separate actor with the
// digits padded to a constant width means updates on each tick produce zero
// layout shift across the button.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';
import { Button } from 'resource:///org/gnome/shell/ui/panelMenu.js';

// Button (and its parent ButtonBox) are GObject.registerClass-produced types.
// A subclass must itself be registered via GObject.registerClass, otherwise
// constructing it fails with "Tried to construct an object without a GType".
export const StatusButton = GObject.registerClass(
class StatusButton extends Button {
    _init() {
        // (menuAlignment, nameText, dontCreateMenu): create a dummy menu since
        // this status area button does not have an attached popup.
        super._init('0', '', true);
        this.add_style_class_name('panel-status-button');

        // Bin keeps the label row laid out predictably inside the button.
        this._bin = new St.Bin({
            x_align: Clutter.ActorAlign.START,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'panel-status-button-box',
        });

        // Horizontal row of the three fixed actors. Each label keeps itself
        // to its own fixed box, so none of them can move, hide or clip the
        // others on any poll tick.
        this._row = new St.BoxLayout({
            x_expand: false,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'monitor-row',
        });

        // Status line (CPU / RAM / SSD labels plus separators). Width is
        // content-driven; because it is followed by a fixed-width network
        // box, its own changing digits are absorbed by the status actors and
        // never reach the network or art actors. EYE_MARKUP is appended here.
        this._status = new St.Label({
            text: '',
            style_class: 'monitor-status',
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: false,
        });

        // Network readout. Pinned to a fixed min/max width in stylesheet.css
        // and fed a constant character count from src/monitor.js, so its text
        // on every tick is rock-solid; it can neither shrink nor grow, which
        // means it cannot push or compress the eye art to its right.
        this._net = new St.Label({
            text: '',
            style_class: 'monitor-net',
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: false,
        });

        // ASCII eye watermark. Fixed width, never ellipsized: the network
        // readout width is locked and this actor refuses to expand or shrink,
        // so it is guaranteed to render whole on every tick.
        this._art = new St.Label({
            text: '',
            style_class: 'monitor-art',
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: false,
        });

        // St.Label has no markup API of its own (GNOME 46 StLabel exposes only
        // `text` and `clutter-text`). Pango markup is rendered by the internal
        // ClutterText actor, reached through the `clutter_text` property. That
        // same actor owns ellipsization: StLabel has no `ellipsize` property
        // (it errors "No property ellipsize on StLabel"), so set it here, on
        // the Clutter.Text, where Pango.EllipsizeMode is the valid value. None
        // of the three actors ellipsize, so the art and readouts render whole.
        this._status.clutter_text.set_ellipsize(Pango.EllipsizeMode.NONE);
        this._net.clutter_text.set_ellipsize(Pango.EllipsizeMode.NONE);
        this._art.clutter_text.set_ellipsize(Pango.EllipsizeMode.NONE);
        this._status.clutter_text.set_use_markup(true);
        this._net.clutter_text.set_use_markup(true);
        this._art.clutter_text.set_use_markup(true);

        this._row.add_child(this._art);
        this._row.add_child(this._status);
        this._row.add_child(this._net);

        this._bin.set_child(this._row);
        this.add_child(this._bin);
    }

    // Renders the status line into the status actor (CPU/RAM/SSD + eye art).
    setStatus(text) {
        this._status.clutter_text.set_markup(text);
    }

    // Renders the (already fixed-width-padded) network readout. Passing '' is
    // how the caller keeps the slot empty when the network segment is off.
    setNetwork(text) {
        this._net.clutter_text.set_markup(text);
    }

    // Renders the ASCII eye watermark into its fixed, non-ellipsized actor.
    setArt(text) {
        this._art.clutter_text.set_markup(text);
    }

    // Overrides the stylesheet's static border-radius with a segment-dependent
    // corner arc (see the BORDER_RADIUS map in src/monitor.js).
    setBorderRadius(px) {
        this._bin.set_style(`border-radius: ${px}px;`);
    }
});
