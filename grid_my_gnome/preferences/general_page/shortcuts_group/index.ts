import Adw from 'gi://Adw';
import type Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import { _ } from '../../../translator/index.js';

import type { ShortcutCapture } from './shortcut_capture/index.js';

interface ShortcutEntry {
    readonly key: string;
    readonly title: string;
}

/** Built on demand, so the titles are translated in the user's language. */
function entries(): ShortcutEntry[] {
    return [
        { key: 'focus-workspace-up', title: _('Focus the workspace above') },
        { key: 'focus-workspace-down', title: _('Focus the workspace below') },
        { key: 'focus-workspace-left', title: _('Focus the workspace on the left') },
        { key: 'focus-workspace-right', title: _('Focus the workspace on the right') },
        { key: 'move-window-to-workspace-up', title: _('Move the window to the workspace above') },
        { key: 'move-window-to-workspace-down', title: _('Move the window to the workspace below') },
        { key: 'move-window-to-workspace-left', title: _('Move the window to the workspace on the left') },
        { key: 'move-window-to-workspace-right', title: _('Move the window to the workspace on the right') },
    ];
}

/** ShortcutsGroup — one row per shortcut: click to record, button to reset. */
export class ShortcutsGroup {
    constructor(
        private readonly settings: Gio.Settings,
        private readonly capture: ShortcutCapture,
    ) {}

    build(): Adw.PreferencesGroup {
        const group = new Adw.PreferencesGroup({ title: _('Shortcuts') });
        for (const entry of entries())
            group.add(this.row(entry));
        return group;
    }

    private row(entry: ShortcutEntry): Adw.ActionRow {
        const row = new Adw.ActionRow({ title: entry.title, activatable: true });
        const label = new Gtk.ShortcutLabel({ disabled_text: _('Disabled'), valign: Gtk.Align.CENTER });
        const sync = (): void => label.set_accelerator(this.settings.get_strv(entry.key)[0] ?? '');
        sync();

        const reset = new Gtk.Button({ icon_name: 'edit-undo-symbolic', valign: Gtk.Align.CENTER, tooltip_text: _('Restore default') });
        reset.add_css_class('flat');
        reset.connect('clicked', () => this.settings.reset(entry.key));

        row.add_suffix(label);
        row.add_suffix(reset);
        row.connect('activated', () => this.capture.open(row, entry.key, entry.title));

        const id = this.settings.connect(`changed::${entry.key}`, sync);
        row.connect('destroy', () => this.settings.disconnect(id));
        return row;
    }
}

export { ShortcutCapture } from './shortcut_capture/index.js';
