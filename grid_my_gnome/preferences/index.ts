import type Adw from 'gi://Adw';
import GLib from 'gi://GLib';

import type { GeneralPage } from './general_page/index.js';

/** Preferences — fills the preferences window with its one page. */
export class Preferences {
    private page: Adw.PreferencesPage | null = null;

    constructor(private readonly general: GeneralPage) {}

    fill(window: Adw.PreferencesWindow): void {
        window.set_default_size(680, 720);
        window.set_search_enabled(true);
        this.page = this.general.build();
        window.add(this.page);
        window.connect('map', () => this.showFromTop(window));
    }

    /** Builds the page again, e.g. after the interface language changed. */
    rebuild(window: Adw.PreferencesWindow): void {
        if (this.page)
            window.remove(this.page);
        this.page = this.general.build();
        window.add(this.page);
        this.showFromTop(window);
    }

    /** The page opens at its very top with nothing focused: GTK would otherwise focus its first field. */
    private showFromTop(window: Adw.PreferencesWindow): void {
        window.get_visible_page()?.scroll_to_top();
        window.set_focus(null);
        // GTK moves the focus into the new page after this signal: drop it again.
        GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            window.get_visible_page()?.scroll_to_top();
            window.set_focus(null);
            return GLib.SOURCE_REMOVE;
        });
    }
}

export { DefaultsReset, GeneralPage, ShortcutCapture, ShortcutsGroup } from './general_page/index.js';
export { RowFactory } from './row_factory/index.js';
