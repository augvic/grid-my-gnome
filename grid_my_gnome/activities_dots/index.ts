import type Meta from 'gi://Meta';

import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';

import type { Logger } from '../logger/index.js';
import type { ActivitiesIndicatorsInternals, ShellInternals } from '../shell_internals/index.js';

/** Which workspaces hold windows. */
export interface Occupancy {
    isOccupied(index: number): boolean;
}

/**
 * ActivitiesDots — the "Activities" button shows one dot per workspace;
 * with a grid that always keeps an empty row and column, most of them
 * would be empty. Only the workspaces in use keep their dot, plus the
 * current one so you always see where you are. GNOME still draws and
 * animates the dots; this only hides the empty ones.
 */
export class ActivitiesDots {
    private indicators: ActivitiesIndicatorsInternals | null = null;

    constructor(
        private readonly internals: ShellInternals,
        private readonly injections: InjectionManager,
        private readonly occupancy: Occupancy,
        private readonly workspaceManager: Meta.WorkspaceManager,
        private readonly logger: Logger,
    ) {}

    apply(): void {
        const indicators = this.internals.activitiesIndicators();
        if (!indicators) {
            this.logger.warn('Activities dots not found: every workspace keeps its dot');
            return;
        }
        const self = this;
        this.injections.overrideMethod(indicators, '_updateExpansion', original => function (this: ActivitiesIndicatorsInternals): void {
            original.call(this);
            self.sync();
        });
        this.indicators = indicators;
        this.sync();
    }

    /** After windows came or went: the dots follow. */
    refresh(): void {
        this.indicators?._updateExpansion();
    }

    restore(): void {
        if (!this.indicators)
            return;
        this.injections.clear();
        for (const dot of this.internals.activitiesDots(this.indicators))
            dot.visible = true;
        this.indicators = null;
    }

    private sync(): void {
        if (!this.indicators)
            return;
        const active = this.workspaceManager.get_active_workspace_index();
        try {
            this.internals.activitiesDots(this.indicators).forEach((dot, index) => {
                dot.visible = index === active || this.occupancy.isOccupied(index);
            });
        } catch (error) {
            this.logger.error('Updating the Activities dots failed', error);
        }
    }
}
