import Clutter from 'gi://Clutter';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type { Logger } from '../logger/index.js';
import type { ShellInternals, SwipeTrackerInternals, TouchpadGestureInternals } from '../shell_internals/index.js';
import type { SwitchAnimation } from '../switch_animation/index.js';

/** Three fingers move between workspaces, four open the overview. */
const OVERVIEW_FINGERS = 4;
/** TouchpadSwipeGesture's state once a swipe has been accepted (ui/swipeTracker.js). */
const HANDLING = 2;

type TouchpadHandler = (gesture: TouchpadGestureInternals, actor: Clutter.Actor, event: Clutter.Event) => boolean;

interface Route {
    readonly tracker: SwipeTrackerInternals;
    /** The actor GNOME connected the tracker's touchpad gesture to. */
    readonly actor: Clutter.Actor;
}

/**
 * GestureRouter — decides which of GNOME's swipe trackers sees each
 * touchpad swipe: three fingers move through the workspace
 * grid (vertically along the column, horizontally along the row), four
 * fingers open the overview and the app grid. Inside the overview the
 * workspaces are a grid GNOME's one-axis swipe cannot scroll, so there
 * they are reached with the keyboard, the wheel or a click instead.
 * Each gesture keeps GNOME's own handler; the router only filters the
 * events, and reconnects the handler unfiltered on restore.
 */
export class GestureRouter {
    private routes: Route[] = [];
    private desktopTracker: SwipeTrackerInternals | null = null;
    private cumulativeX = 0;
    private cumulativeY = 0;

    constructor(
        private readonly internals: ShellInternals,
        private readonly animation: SwitchAnimation,
        private readonly logger: Logger,
    ) {}

    apply(): void {
        this.restore();
        const desktop = this.internals.workspaceSwipeTracker();
        this.desktopTracker = desktop;
        if (desktop)
            desktop.orientation = Clutter.Orientation.VERTICAL;
        this.route(desktop, global.stage, 'desktop workspaces', (gesture, actor, event) => this.desktopSwipe(gesture, actor, event));
        this.route(this.internals.overviewSwipeTracker(), global.stage, 'overview', (gesture, actor, event) =>
            event.get_touchpad_gesture_finger_count() >= OVERVIEW_FINGERS
                ? gesture._handleEvent(actor, event)
                : Clutter.EVENT_PROPAGATE);
        this.route(this.internals.overviewWorkspacesSwipeTracker(), Main.layoutManager.overviewGroup, 'overview workspaces',
            () => Clutter.EVENT_PROPAGATE);
    }

    restore(): void {
        for (const route of this.routes) {
            const gesture = route.tracker._touchpadGesture;
            route.actor.disconnectObject(gesture);
            route.actor.connectObject('event::touchpad', gesture._handleEvent.bind(gesture), gesture);
        }
        this.routes = [];
        if (this.desktopTracker)
            this.desktopTracker.orientation = Clutter.Orientation.HORIZONTAL;
        this.desktopTracker = null;
    }

    /**
     * A swipe only begins along its tracker's orientation, and GNOME then
     * reads the layout to know the axis: until the swipe is accepted, both
     * follow the direction the fingers are actually moving.
     */
    private desktopSwipe(gesture: TouchpadGestureInternals, actor: Clutter.Actor, event: Clutter.Event): boolean {
        if (event.get_touchpad_gesture_finger_count() >= OVERVIEW_FINGERS)
            return Clutter.EVENT_PROPAGATE;
        const phase = event.get_gesture_phase();
        if (phase === Clutter.TouchpadGesturePhase.BEGIN) {
            this.cumulativeX = 0;
            this.cumulativeY = 0;
        }
        if (gesture._state !== HANDLING && this.desktopTracker) {
            const [dx, dy] = event.get_gesture_motion_delta_unaccelerated();
            this.cumulativeX += dx;
            this.cumulativeY += dy;
            if (this.cumulativeX !== 0 || this.cumulativeY !== 0) {
                const horizontal = Math.abs(this.cumulativeX) > Math.abs(this.cumulativeY);
                this.desktopTracker.orientation = horizontal ? Clutter.Orientation.HORIZONTAL : Clutter.Orientation.VERTICAL;
                this.animation.setSwipeAxis(horizontal ? 'horizontal' : 'vertical');
            }
        }
        const result = gesture._handleEvent(actor, event);
        const ended = phase === Clutter.TouchpadGesturePhase.END || phase === Clutter.TouchpadGesturePhase.CANCEL;
        if (ended && this.desktopTracker) {
            this.desktopTracker.orientation = Clutter.Orientation.VERTICAL;
            if (!this.internals.switchInProgress())
                this.animation.setSwipeAxis('vertical');
        }
        return result;
    }

    private route(tracker: SwipeTrackerInternals | null, actor: Clutter.Actor, label: string, handler: TouchpadHandler): void {
        if (!tracker) {
            this.logger.warn(`Swipe tracker for the ${label} not found: its gesture stays as GNOME has it`);
            return;
        }
        const gesture = tracker._touchpadGesture;
        actor.disconnectObject(gesture);
        actor.connectObject('event::touchpad', (source: Clutter.Actor, event: Clutter.Event) => {
            try {
                return handler(gesture, source, event);
            } catch (error) {
                this.logger.error(`Touchpad swipe for the ${label} failed`, error);
                return Clutter.EVENT_PROPAGATE;
            }
        }, gesture);
        this.routes.push({ tracker, actor });
    }
}
