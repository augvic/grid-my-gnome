import type Gio from 'gi://Gio';

import type { Logger } from '../logger/index.js';

/** Extension setting → GNOME's own shortcut (org.gnome.desktop.wm.keybindings) it is written into. */
export const SHORTCUTS: Readonly<Record<string, string>> = {
    'focus-workspace-up': 'switch-to-workspace-up',
    'focus-workspace-down': 'switch-to-workspace-down',
    'focus-workspace-left': 'switch-to-workspace-left',
    'focus-workspace-right': 'switch-to-workspace-right',
    'move-window-to-workspace-up': 'move-to-workspace-up',
    'move-window-to-workspace-down': 'move-to-workspace-down',
    'move-window-to-workspace-left': 'move-to-workspace-left',
    'move-window-to-workspace-right': 'move-to-workspace-right',
};

const SAVED_KEY = 'saved-gnome-shortcuts';

type SavedShortcuts = Record<string, string[]>;

/**
 * GnomeShortcuts — the grid is driven by GNOME's own workspace shortcuts
 * (BuiltinKeybindings gives them their grid behavior). While the extension
 * runs, their key combinations are the ones chosen in its preferences —
 * Ctrl+Alt+arrows to move between workspaces, Ctrl+Super+Alt+arrows to carry
 * the window along by default — and nothing else, so no other combination
 * (Super+Page Up/Down, Super+Alt+arrows…) stays taken. GNOME's previous
 * combinations are kept in the extension's settings, so they come back on
 * stop even after a crash.
 */
export class GnomeShortcuts {
    private readonly changedIds: number[] = [];

    constructor(
        private readonly settings: Gio.Settings,
        private readonly gnome: Gio.Settings,
        private readonly logger: Logger,
    ) {}

    start(): void {
        this.saveGnomeShortcuts();
        for (const [own, gnome] of Object.entries(SHORTCUTS)) {
            this.write(own, gnome);
            this.changedIds.push(this.settings.connect(`changed::${own}`, () => this.write(own, gnome)));
        }
    }

    stop(): void {
        for (const id of this.changedIds)
            this.settings.disconnect(id);
        this.changedIds.length = 0;
        const saved = this.saved();
        if (!saved)
            return;
        for (const [gnome, accelerators] of Object.entries(saved))
            this.gnome.set_strv(gnome, accelerators);
        this.settings.set_string(SAVED_KEY, '');
    }

    /** Only when nothing is saved yet: after a crash, the saved ones are still GNOME's real ones. */
    private saveGnomeShortcuts(): void {
        if (this.saved())
            return;
        const saved: SavedShortcuts = {};
        for (const gnome of Object.values(SHORTCUTS))
            saved[gnome] = this.gnome.get_strv(gnome);
        this.settings.set_string(SAVED_KEY, JSON.stringify(saved));
    }

    private write(own: string, gnome: string): void {
        this.gnome.set_strv(gnome, this.settings.get_strv(own));
    }

    /** The saved shortcuts, checked to be what this component wrote: a map of name → list of strings. */
    private saved(): SavedShortcuts | null {
        const text = this.settings.get_string(SAVED_KEY);
        if (text === '')
            return null;
        try {
            const parsed: unknown = JSON.parse(text);
            if (typeof parsed !== 'object' || parsed === null)
                return null;
            const saved: SavedShortcuts = {};
            for (const gnome of Object.values(SHORTCUTS)) {
                const value: unknown = (parsed as Record<string, unknown>)[gnome];
                if (!Array.isArray(value) || !value.every(item => typeof item === 'string'))
                    return null;
                saved[gnome] = value;
            }
            return saved;
        } catch (error) {
            this.logger.error('Saved GNOME shortcuts are unreadable', error);
            return null;
        }
    }
}
