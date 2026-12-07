import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

/** Whatever can open the extension's preferences window (the Extension itself). */
export interface PreferencesOpener {
    openPreferences(): void;
}

/**
 * PanelIcon — the adapter in the top bar: a symbolic icon, drawn in the
 * top bar's own color like the other status icons, that opens the
 * extension's preferences when clicked.
 */
export class PanelIcon {
    private button: PanelMenu.Button | null = null;

    constructor(
        private readonly opener: PreferencesOpener,
        private readonly iconPath: string,
        private readonly role: string,
    ) {}

    show(): void {
        if (this.button)
            return;
        // No menu: the button's own click handling is off, so it gets one of its own.
        const button = new PanelMenu.Button(0.5, 'Grid My GNOME', true);
        button.add_child(new St.Icon({
            gicon: Gio.FileIcon.new(Gio.File.new_for_path(this.iconPath)),
            style_class: 'system-status-icon',
        }));
        const click = new Clutter.ClickGesture();
        click.connect('recognize', () => this.opener.openPreferences());
        button.add_action(click);
        Main.panel.addToStatusArea(this.role, button);
        this.button = button;
    }

    destroy(): void {
        this.button?.destroy();
        this.button = null;
    }
}
