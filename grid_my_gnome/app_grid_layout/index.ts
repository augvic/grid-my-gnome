import Clutter from 'gi://Clutter';

import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { ControlsState } from 'resource:///org/gnome/shell/ui/overviewControls.js';

import type { Logger } from '../logger/index.js';
import type { ControlsLayoutInternals, ShellInternals } from '../shell_internals/index.js';

/**
 * AppGridLayout — centers the app grid in the overview. GNOME keeps a
 * strip at the top of the app grid for the workspaces; here they fade
 * out as the app grid opens (OverviewGrid), so that strip would only be
 * an empty gap. The app grid is given the space as if the strip had no
 * height: it fills everything between the search entry and the dash.
 */
export class AppGridLayout {
    private layout: ControlsLayoutInternals | null = null;

    constructor(
        private readonly internals: ShellInternals,
        private readonly injections: InjectionManager,
        private readonly logger: Logger,
    ) {}

    apply(): void {
        const layout = this.internals.controlsLayout();
        if (!layout) {
            this.logger.warn('Overview layout not found: the app grid keeps its place under the workspaces');
            return;
        }
        this.injections.overrideMethod(layout, '_computeWorkspacesBoxForState', original => function (
            this: ControlsLayoutInternals, state: number, box: Clutter.ActorBox, searchHeight: number, dashHeight: number,
            thumbnailsHeight: number, spacing: number,
        ): Clutter.ActorBox {
            const workspacesBox = original.call(this, state, box, searchHeight, dashHeight, thumbnailsHeight, spacing);
            if (state === ControlsState.APP_GRID)
                workspacesBox.set_size(workspacesBox.get_width(), 0);
            return workspacesBox;
        });
        this.injections.overrideMethod(layout, '_getAppDisplayBoxForState', original => function (
            this: ControlsLayoutInternals, state: number, box: Clutter.ActorBox, searchHeight: number, dashHeight: number,
            workspacesBox: Clutter.ActorBox, spacing: number,
        ): Clutter.ActorBox {
            const noStrip = new Clutter.ActorBox({
                x1: workspacesBox.x1, y1: workspacesBox.y1, x2: workspacesBox.x2, y2: workspacesBox.y1,
            });
            return original.call(this, state, box, searchHeight, dashHeight, noStrip, spacing);
        });
        this.layout = layout;
        layout.layout_changed();
    }

    restore(): void {
        if (!this.layout)
            return;
        this.injections.clear();
        this.layout.layout_changed();
        this.layout = null;
    }
}
