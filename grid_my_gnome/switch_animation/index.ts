import Meta from 'gi://Meta';

import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';

import type { Logger } from '../logger/index.js';
import type { ShellInternals, WorkspaceAnimationInternals } from '../shell_internals/index.js';
import type { Axis, WorkspaceLayout } from '../workspace_layout/index.js';
import type { IndexResolver, WorkspaceGrid } from '../workspace_navigator/index.js';

/** Where the grid's shape comes from at the moment a switch starts. */
export interface GridSource {
    grid(): WorkspaceGrid;
}

/**
 * SwitchAnimation — makes GNOME's own workspace slide two-dimensional.
 * Every switch (keyboard, mouse wheel, a click in the overview, an app
 * raising itself on another workspace) passes through GNOME's
 * `animateSwitch` with the direction Mutter computed from the grid: the
 * layout is told to slide along that axis, then goes back to vertical
 * when the switch finishes. A touchpad swipe slides through the current
 * column (vertical swipe) or the current row (horizontal swipe) only.
 */
export class SwitchAnimation {
    private animation: WorkspaceAnimationInternals | null = null;
    /** The axis a swipe is about to use, set by the gesture router before the swipe begins. */
    private swipeAxis: Axis = 'vertical';

    constructor(
        private readonly internals: ShellInternals,
        private readonly injections: InjectionManager,
        private readonly layout: WorkspaceLayout,
        private readonly resolver: IndexResolver,
        private readonly grid: GridSource,
        private readonly logger: Logger,
    ) {}

    apply(): void {
        const animation = this.internals.workspaceAnimation();
        if (!animation) {
            this.logger.warn('Workspace animation not found: switches slide along one axis only');
            return;
        }
        this.animation = animation;
        const self = this;

        this.injections.overrideMethod(animation, 'animateSwitch', original => function (
            this: WorkspaceAnimationInternals, from: number, to: number, direction: Meta.MotionDirection, onComplete: () => void,
        ): void {
            self.layout.setAxis(self.axisOf(direction));
            original.call(this, from, to, direction, onComplete);
        });

        this.injections.overrideMethod(animation, '_prepareWorkspaceSwitch', original => function (
            this: WorkspaceAnimationInternals, workspaceIndices?: number[],
        ): void {
            original.call(this, workspaceIndices ?? self.swipeLine());
        });

        this.injections.overrideMethod(animation, '_finishWorkspaceSwitch', original => function (
            this: WorkspaceAnimationInternals, switchData: object,
        ): void {
            original.call(this, switchData);
            self.swipeAxis = 'vertical';
            self.layout.setAxis('vertical');
        });
    }

    restore(): void {
        if (!this.animation)
            return;
        this.injections.clear();
        this.animation = null;
    }

    setSwipeAxis(axis: Axis): void {
        if (axis === this.swipeAxis)
            return;
        this.swipeAxis = axis;
        this.layout.setAxis(axis);
    }

    private swipeLine(): number[] {
        return this.resolver.line(this.grid.grid(), this.swipeAxis === 'vertical');
    }

    private axisOf(direction: Meta.MotionDirection): Axis {
        return direction === Meta.MotionDirection.LEFT || direction === Meta.MotionDirection.RIGHT
            ? 'horizontal'
            : 'vertical';
    }
}
