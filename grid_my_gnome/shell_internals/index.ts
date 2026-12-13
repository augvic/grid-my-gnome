import type Clutter from 'gi://Clutter';
import type GObject from 'gi://GObject';
import type Meta from 'gi://Meta';
import type Shell from 'gi://Shell';
import type St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { WindowPreview } from 'resource:///org/gnome/shell/ui/windowPreview.js';
import { Workspace, WorkspaceLayout } from 'resource:///org/gnome/shell/ui/workspace.js';
import { WorkspacesView } from 'resource:///org/gnome/shell/ui/workspacesView.js';

/** GNOME Shell's TouchpadSwipeGesture (ui/swipeTracker.js), the part this extension uses. */
export interface TouchpadGestureInternals extends GObject.Object {
    /** 0 none, 1 pending (direction not decided yet), 2 handling, 3 ignored. */
    readonly _state: number;
    _handleEvent(actor: Clutter.Actor, event: Clutter.Event): boolean;
}

/** GNOME Shell's SwipeTracker (ui/swipeTracker.js), the part this extension uses. */
export interface SwipeTrackerInternals {
    orientation: Clutter.Orientation;
    readonly _touchpadGesture: TouchpadGestureInternals;
}

/** GNOME Shell's ThumbnailsBox (ui/workspaceThumbnail.js), the part this extension uses. */
export interface ThumbnailsBoxInternals {
    _shouldShow: boolean;
    _updateShouldShow(): void;
    notify(property: string): void;
}

/** GNOME Shell's WorkspaceAnimationController (ui/workspaceAnimation.js), the part this extension uses. */
export interface WorkspaceAnimationInternals {
    readonly _swipeTracker: SwipeTrackerInternals;
    readonly _switchData: object | null;
    animateSwitch(from: number, to: number, direction: Meta.MotionDirection, onComplete: () => void): void;
    _prepareWorkspaceSwitch(workspaceIndices?: number[]): void;
    _finishWorkspaceSwitch(switchData: object): void;
}

/** GNOME Shell's WindowManager (ui/windowManager.js), the part this extension uses. */
export interface WindowManagerInternals {
    actionMoveWorkspace(workspace: Meta.Workspace): void;
    actionMoveWindow(window: Meta.Window, workspace: Meta.Workspace): void;
    setCustomKeybindingHandler(name: string, modes: Shell.ActionMode, handler: Meta.KeyHandlerFunc): void;
    _showWorkspaceSwitcher: Meta.KeyHandlerFunc;
    readonly _workspaceAnimation: WorkspaceAnimationInternals;
}

/** A value GNOME animates (St.Adjustment / OverviewAdjustment): only its current value is read. */
export interface AdjustmentInternals {
    readonly value: number;
}

/** GNOME Shell's WorkspacesView (ui/workspacesView.js), the part this extension uses. */
export interface WorkspacesViewInternals extends St.Widget {
    readonly _workspaces: St.Widget[];
    readonly _monitorIndex: number;
    readonly _controls: St.Widget;
    readonly _fitModeAdjustment: AdjustmentInternals;
    readonly _overviewAdjustment: AdjustmentInternals;
    _getInitialBoxes(box: Clutter.ActorBox): [Clutter.ActorBox, Clutter.ActorBox];
    _updateWorkspacesState(): void;
    _updateVisibility(): void;
}

/** GNOME Shell's Workspace (ui/workspace.js): the actor the overview places, one per workspace. */
export interface WorkspaceActorInternals extends St.Widget {
    allocate_align_fill(box: Clutter.ActorBox, xAlign: number, yAlign: number, xFill: boolean, yFill: boolean): void;
}

/** The close action of a window preview in the overview. */
export interface WindowPreviewInternals extends Shell.WindowPreview {
    readonly metaWindow: Meta.Window;
    readonly _workspace: WorkspaceCloseInternals;
    readonly _destroyed?: boolean;
    _deleteAll(): void;
}

/** The Shell defers layout after removing a preview from a workspace. */
export interface WorkspaceCloseInternals extends WorkspaceActorInternals {
    readonly _container: Clutter.Actor<WorkspaceLayoutInternals>;
    readonly _overviewAdjustment: AdjustmentInternals;
    _layoutFrozenId: number;
    _doRemoveWindow(window: Meta.Window): void;
}

/** GNOME's layout for window previews inside a workspace. */
export interface WorkspaceLayoutInternals extends Clutter.LayoutManager {
    readonly _container: Clutter.Actor | null;
    layout_frozen: boolean;
    _adjustSpacingAndPadding(rowSpacing: number | null, columnSpacing: number | null,
        box: Clutter.ActorBox | null): [number | null, number | null, Clutter.ActorBox | null];
}

/** GNOME Shell's WorkspaceIndicators (ui/panel.js): the dots, one per workspace, in the Activities button. */
export interface ActivitiesIndicatorsInternals extends St.BoxLayout {
    _updateExpansion(): void;
}

/** One of those dots; `destroying` while it shrinks away after its workspace was removed. */
interface WorkspaceDotInternals extends Clutter.Actor {
    readonly destroying?: boolean;
}

/** GNOME Shell's ControlsManagerLayout (ui/overviewControls.js): how the overview splits its space. */
export interface ControlsLayoutInternals {
    _computeWorkspacesBoxForState(state: number, box: Clutter.ActorBox, searchHeight: number, dashHeight: number,
        thumbnailsHeight: number, spacing: number): Clutter.ActorBox;
    _getAppDisplayBoxForState(state: number, box: Clutter.ActorBox, searchHeight: number, dashHeight: number,
        workspacesBox: Clutter.ActorBox, spacing: number): Clutter.ActorBox;
    layout_changed(): void;
}

/** The overview's state as it animates: 0 hidden (desktop), 1 window picker, 2 app grid. */
export interface OverviewStateInternals extends GObject.Object {
    readonly value: number;
}

/** One slot of the dash: an app icon, a drag placeholder or the Show Apps button. */
export interface DashItemInternals extends Clutter.Actor {
    readonly child: (St.Widget & { readonly _delegate?: { readonly icon?: { readonly icon: St.Widget } } }) | null;
    readonly animatingOut?: boolean;
}

/** GNOME Shell's Dash (ui/dash.js): the overview's row of favorite and running apps. */
export interface DashInternals extends St.Widget {
    _maxHeight: number;
    readonly _box: St.Widget;
    readonly _background: St.Widget;
    readonly _showAppsIcon: DashItemInternals;
    _adjustIconSize(): void;
}

interface OverviewInternals {
    readonly dash?: Partial<DashInternals> & Clutter.Actor;
    readonly _swipeTracker?: SwipeTrackerInternals;
    readonly _overview?: {
        readonly _controls?: {
            readonly _thumbnailsBox?: ThumbnailsBoxInternals;
            readonly _stateAdjustment?: OverviewStateInternals;
            readonly layout_manager?: Partial<ControlsLayoutInternals>;
            readonly _workspacesDisplay?: {
                readonly _swipeTracker?: SwipeTrackerInternals;
                readonly _workspacesViews?: St.Widget[];
            };
        };
    };
}

/**
 * ShellInternals — the one place that reaches into GNOME Shell's private
 * objects. Every lookup checks the shape it finds before handing it out,
 * so a GNOME update that renames something degrades to "feature off"
 * (null) instead of breaking the shell.
 */
export class ShellInternals {
    windowManager(): WindowManagerInternals {
        return Main.wm as unknown as WindowManagerInternals;
    }

    workspaceAnimation(): WorkspaceAnimationInternals | null {
        const animation = (Main.wm as unknown as Partial<WindowManagerInternals>)._workspaceAnimation;
        if (!animation || typeof animation.animateSwitch !== 'function' ||
            typeof animation._prepareWorkspaceSwitch !== 'function' || typeof animation._finishWorkspaceSwitch !== 'function')
            return null;
        return animation;
    }

    switchInProgress(): boolean {
        return (this.workspaceAnimation()?._switchData ?? null) !== null;
    }

    /** Three-finger swipes on the desktop that switch workspaces. */
    workspaceSwipeTracker(): SwipeTrackerInternals | null {
        return this.swipeTracker(this.workspaceAnimation()?._swipeTracker);
    }

    /** Vertical swipes that open the overview and the app grid. */
    overviewSwipeTracker(): SwipeTrackerInternals | null {
        return this.swipeTracker(this.overview()._swipeTracker);
    }

    /** Swipes inside the overview that scroll between workspaces. */
    overviewWorkspacesSwipeTracker(): SwipeTrackerInternals | null {
        return this.swipeTracker(this.overview()._overview?._controls?._workspacesDisplay?._swipeTracker);
    }

    /** The overview's per-monitor workspace views that exist right now (none while it is closed). */
    workspacesViews(): WorkspacesViewInternals[] {
        const displays = this.overview()._overview?._controls?._workspacesDisplay?._workspacesViews ?? [];
        const views: WorkspacesViewInternals[] = [];
        for (const display of displays) {
            // Secondary monitors wrap their view in a SecondaryMonitorDisplay.
            const candidate = (display as St.Widget & { _workspacesView?: Clutter.Actor })._workspacesView ?? display;
            if (this.isWorkspacesView(candidate))
                views.push(candidate);
        }
        return views;
    }

    controlsLayout(): ControlsLayoutInternals | null {
        const layout = this.overview()._overview?._controls?.layout_manager;
        if (!layout || typeof layout._computeWorkspacesBoxForState !== 'function' ||
            typeof layout._getAppDisplayBoxForState !== 'function' || typeof layout.layout_changed !== 'function')
            return null;
        return layout as ControlsLayoutInternals;
    }

    /** GNOME's own dash, while it still lives among the overview's controls (Dash to Dock moves it out). */
    overviewDash(): DashInternals | null {
        const dash = this.overview().dash;
        if (!dash || typeof dash._adjustIconSize !== 'function' || !dash._box || !dash._background || !dash._showAppsIcon)
            return null;
        return dash as DashInternals;
    }

    overviewState(): OverviewStateInternals | null {
        const state = this.overview()._overview?._controls?._stateAdjustment;
        return state && typeof state.value === 'number' && typeof state.connect === 'function' ? state : null;
    }

    thumbnailsBox(): ThumbnailsBoxInternals | null {
        const box = this.overview()._overview?._controls?._thumbnailsBox;
        return box && typeof box._updateShouldShow === 'function' ? box : null;
    }

    activitiesIndicators(): ActivitiesIndicatorsInternals | null {
        const button = (Main.panel.statusArea as unknown as Record<string, Clutter.Actor | undefined>)['activities'];
        for (const child of button?.get_children() ?? []) {
            if (typeof (child as Partial<ActivitiesIndicatorsInternals>)._updateExpansion === 'function')
                return child as ActivitiesIndicatorsInternals;
        }
        return null;
    }

    /** The dots that stand for a workspace, in workspace order (the ones shrinking away are left out). */
    activitiesDots(indicators: ActivitiesIndicatorsInternals): Clutter.Actor[] {
        return indicators.get_children().filter(dot => !(dot as WorkspaceDotInternals).destroying);
    }

    workspacesViewPrototype(): WorkspacesViewInternals | null {
        const prototype = WorkspacesView.prototype as unknown as Partial<WorkspacesViewInternals>;
        if (typeof prototype._getInitialBoxes !== 'function' || typeof prototype._updateVisibility !== 'function' ||
            typeof prototype._updateWorkspacesState !== 'function')
            return null;
        return prototype as WorkspacesViewInternals;
    }

    workspaceActorPrototype(): WorkspaceActorInternals {
        return Workspace.prototype as unknown as WorkspaceActorInternals;
    }

    workspaceClosePrototype(): WorkspaceCloseInternals | null {
        const prototype = Workspace.prototype as unknown as Partial<WorkspaceCloseInternals>;
        return typeof prototype._doRemoveWindow === 'function' ? prototype as WorkspaceCloseInternals : null;
    }

    windowPreviewPrototype(): WindowPreviewInternals | null {
        const prototype = WindowPreview.prototype as unknown as Partial<WindowPreviewInternals>;
        return typeof prototype._deleteAll === 'function' ? prototype as WindowPreviewInternals : null;
    }

    workspaceLayoutPrototype(): WorkspaceLayoutInternals | null {
        const prototype = WorkspaceLayout.prototype as unknown as Partial<WorkspaceLayoutInternals>;
        return typeof prototype._adjustSpacingAndPadding === 'function' ? prototype as WorkspaceLayoutInternals : null;
    }

    isWorkspacesView(actor: Clutter.Actor | null): actor is WorkspacesViewInternals {
        return actor instanceof WorkspacesView;
    }

    private overview(): OverviewInternals {
        return Main.overview as unknown as OverviewInternals;
    }

    private swipeTracker(candidate: SwipeTrackerInternals | undefined): SwipeTrackerInternals | null {
        if (!candidate || typeof candidate._touchpadGesture?._handleEvent !== 'function')
            return null;
        return candidate;
    }
}
