import type Meta from 'gi://Meta';

import type { Configuration } from '../configuration/index.js';
import type { WindowManagerInternals } from '../shell_internals/index.js';

import type { GridDirection, IndexResolver, WorkspaceGrid } from './index_resolver/index.js';

/** The subset of Mutter's workspace preferences the navigator reads (§8). */
export interface WorkspacePreferences {
    workspacesOnlyOnPrimary(): boolean;
    primaryMonitor(): number;
}

/** Where the grid's current width comes from (it grows and shrinks on its own). */
export interface ColumnSource {
    columns(): number;
}

/**
 * WorkspaceNavigator — every operation on the workspace grid: focus a
 * neighbor (up/down along the column, left/right along the row) or a
 * numbered workspace, or carry the focused window there. Each operation
 * returns the workspace it landed on (null when there was nowhere to go);
 * the switch itself is GNOME's, so its animation plays.
 */
export class WorkspaceNavigator {
    constructor(
        private readonly workspaceManager: Meta.WorkspaceManager,
        private readonly windowManager: WindowManagerInternals,
        private readonly preferences: WorkspacePreferences,
        private readonly resolver: IndexResolver,
        private readonly shape: ColumnSource,
        private readonly configuration: Configuration,
    ) {}

    grid(): WorkspaceGrid {
        return {
            count: this.workspaceManager.get_n_workspaces(),
            active: this.workspaceManager.get_active_workspace_index(),
            columns: this.shape.columns(),
        };
    }

    isOccupied(index: number): boolean {
        const workspace = this.workspaceManager.get_workspace_by_index(index);
        return workspace !== null && workspace.list_windows().some(window => this.counts(window));
    }

    focusDirection(direction: GridDirection): Meta.Workspace | null {
        return this.focus(this.resolver.neighbor(this.grid(), direction, this.configuration.current.wrapAround));
    }

    focusNumber(number: number): Meta.Workspace | null {
        return this.focus(this.resolver.numbered(this.grid(), number));
    }

    focusLast(): Meta.Workspace | null {
        return this.focus(this.workspaceManager.get_n_workspaces() - 1);
    }

    moveWindowDirection(window: Meta.Window | null, direction: GridDirection): Meta.Workspace | null {
        return this.moveWindow(window, this.resolver.neighbor(this.grid(), direction, this.configuration.current.wrapAround));
    }

    moveWindowNumber(window: Meta.Window | null, number: number): Meta.Workspace | null {
        return this.moveWindow(window, this.resolver.numbered(this.grid(), number));
    }

    moveWindowLast(window: Meta.Window | null): Meta.Workspace | null {
        return this.moveWindow(window, this.workspaceManager.get_n_workspaces() - 1);
    }

    private focus(index: number | null): Meta.Workspace | null {
        const workspace = index === null ? null : this.workspaceManager.get_workspace_by_index(index);
        if (!workspace)
            return null;
        this.windowManager.actionMoveWorkspace(workspace);
        return workspace;
    }

    private moveWindow(window: Meta.Window | null, index: number | null): Meta.Workspace | null {
        if (!window || !this.canMove(window))
            return null;
        const workspace = index === null ? null : this.workspaceManager.get_workspace_by_index(index);
        if (!workspace || workspace === window.get_workspace())
            return null;
        this.windowManager.actionMoveWindow(window, workspace);
        return workspace;
    }

    /** Same rule as GNOME: sticky windows and windows on static secondary monitors stay put. */
    private canMove(window: Meta.Window): boolean {
        if (!this.counts(window))
            return false;
        return !(this.preferences.workspacesOnlyOnPrimary() && window.get_monitor() !== this.preferences.primaryMonitor());
    }

    private counts(window: Meta.Window): boolean {
        return !window.is_on_all_workspaces() && !window.is_skip_taskbar();
    }
}

export { IndexResolver } from './index_resolver/index.js';
export type { GridCell, GridDirection, WorkspaceGrid } from './index_resolver/index.js';
