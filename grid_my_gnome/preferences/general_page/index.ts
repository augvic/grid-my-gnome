import Adw from 'gi://Adw';

import { _ } from '../../translator/index.js';

import type { ComboOption, RowFactory } from '../row_factory/index.js';
import type { DefaultsReset } from './defaults_reset/index.js';
import type { ShortcutsGroup } from './shortcuts_group/index.js';

/** GeneralPage — the whole preferences window: language, grid, indicator and shortcuts. */
export class GeneralPage {
    constructor(
        private readonly rows: RowFactory,
        private readonly defaultsReset: DefaultsReset,
        private readonly shortcuts: ShortcutsGroup,
    ) {}

    build(): Adw.PreferencesPage {
        const page = new Adw.PreferencesPage({ title: _('General'), icon_name: 'view-grid-symbolic' });
        const r = this.rows;

        page.add(r.group('', '', [this.defaultsReset.build()]));

        page.add(r.group(_('Language'), '', [
            r.comboRow('language', _('Interface language'), _('Applies right away'), this.languageOptions()),
        ]));

        page.add(r.group(_('Grid'), '', [
                r.switchRow('wrap-around', _('Wrap around at the ends'),
                    _('Past the last row or column you come back to the first one')),
            ]));

        page.add(r.group(_('Appearance'), '', [
            r.switchRow('show-switcher-popup', _('Show the grid indicator when switching')),
            r.comboRow('switcher-popup-position', _('Indicator position'), '', [
                { value: 'right', label: _('Right') },
                { value: 'left', label: _('Left') },
                { value: 'top', label: _('Top') },
                { value: 'bottom', label: _('Bottom') },
                { value: 'center', label: _('Center') },
            ]),
        ]));

        page.add(this.shortcuts.build());
        return page;
    }

    /** Language names are written in their own language, so everyone can find theirs. */
    private languageOptions(): ComboOption[] {
        return [
            { value: '', label: _('System default') },
            { value: 'en', label: 'English' },
            { value: 'pt_BR', label: 'Português (Brasil)' },
            { value: 'pt', label: 'Português (Portugal)' },
            { value: 'es', label: 'Español' },
            { value: 'fr', label: 'Français' },
            { value: 'it', label: 'Italiano' },
            { value: 'ru', label: 'Русский' },
        ];
    }
}

export { DefaultsReset } from './defaults_reset/index.js';
export { ShortcutCapture, ShortcutsGroup } from './shortcuts_group/index.js';
