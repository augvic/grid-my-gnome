import GLib from 'gi://GLib';
import type Meta from 'gi://Meta';

import type { Logger } from '../logger/index.js';

const DYNAMIC_KEY = 'dynamic-workspaces';
const COUNT_KEY = 'num-workspaces';
/** The extension's own record of the grid's width, so it survives a restart of the shell. */
const COLUMNS_KEY = 'grid-columns';
/** How long to wait before trying again while GNOME is animating a switch. */
const RETRY_MS = 300;

/** The subset of a Gio.Settings this component touches (§8). */
export interface PreferenceStore {
    get_boolean(key: string): boolean;
    set_boolean(key: string, value: boolean): boolean;
    get_int(key: string): number;
    set_int(key: string, value: number): boolean;
}

/** Whether GNOME is in the middle of a workspace switch (the indices must not move then). */
export interface SwitchState {
    switchInProgress(): boolean;
}

export type GridListener = (columns: number) => void;

/**
 * DynamicGrid — the workspace grid grows and shrinks on its own, on both
 * axes. With windows, it keeps one empty row below and one empty column to
 * the right of the content, and removes empty lines in between when you
 * leave them. With no windows, it keeps a 2×2 grid so the first empty row
 * and column are reachable without growing forever.
 *
 * GNOME's own dynamic workspaces work on single workspaces and would
 * break the grid, so they are turned off while this component runs (with
 * the workspace count pinned first, so Mutter removes nothing) and the
 * user's previous settings are put back on stop.
 */
export class DynamicGrid {
    private width = 1;
    private checkId = 0;
    private previousDynamic: boolean | null = null;
    private previousCount: number | null = null;
    private readonly watched = new Set<Meta.Workspace>();
    private readonly listeners: GridListener[] = [];

    constructor(
        private readonly workspaceManager: Meta.WorkspaceManager,
        private readonly mutter: PreferenceStore,
        private readonly wmPreferences: PreferenceStore,
        private readonly state: PreferenceStore,
        private readonly switchState: SwitchState,
        private readonly logger: Logger,
    ) {}

    columns(): number {
        return this.width;
    }

    onChanged(listener: GridListener): void {
        this.listeners.push(listener);
    }

    start(): void {
        this.width = this.restoredWidth();
        this.takeOverDynamicWorkspaces();
        this.workspaceManager.connectObject(
            'workspace-added', () => this.rewatch(),
            'workspace-removed', () => this.rewatch(),
            'active-workspace-changed', () => this.queueCheck(),
            this);
        this.rewatch();
        this.check();
    }

    stop(): void {
        this.cancelCheck();
        this.workspaceManager.disconnectObject(this);
        for (const workspace of this.watched)
            workspace.disconnectObject(this);
        this.watched.clear();
        this.listeners.length = 0;
        this.giveBackDynamicWorkspaces();
    }

    /** The saved width still describes the workspaces there are, or the grid starts as one column. */
    private restoredWidth(): number {
        const saved = this.state.get_int(COLUMNS_KEY);
        const count = this.workspaceManager.get_n_workspaces();
        return saved >= 1 && count % saved === 0 ? saved : 1;
    }

    private takeOverDynamicWorkspaces(): void {
        this.previousDynamic = this.mutter.get_boolean(DYNAMIC_KEY);
        this.previousCount = this.wmPreferences.get_int(COUNT_KEY);
        this.wmPreferences.set_int(COUNT_KEY, this.workspaceManager.get_n_workspaces());
        this.mutter.set_boolean(DYNAMIC_KEY, false);
    }

    /** Dynamic first when it was on, so the restored count can no longer remove workspaces. */
    private giveBackDynamicWorkspaces(): void {
        if (this.previousDynamic === null || this.previousCount === null)
            return;
        if (this.previousDynamic) {
            this.mutter.set_boolean(DYNAMIC_KEY, true);
            this.wmPreferences.set_int(COUNT_KEY, this.previousCount);
        } else {
            this.wmPreferences.set_int(COUNT_KEY, this.previousCount);
            this.mutter.set_boolean(DYNAMIC_KEY, false);
        }
        this.previousDynamic = null;
        this.previousCount = null;
    }

    private rewatch(): void {
        for (const workspace of this.watched)
            workspace.disconnectObject(this);
        this.watched.clear();
        for (let index = 0; index < this.workspaceManager.get_n_workspaces(); index++) {
            const workspace = this.workspaceManager.get_workspace_by_index(index);
            if (!workspace)
                continue;
            workspace.connectObject(
                'window-added', () => this.queueCheck(),
                'window-removed', () => this.queueCheck(),
                this);
            this.watched.add(workspace);
        }
        this.queueCheck();
    }

    private queueCheck(delayMs = 0): void {
        if (this.checkId !== 0)
            return;
        const run = (): boolean => {
            this.checkId = 0;
            try {
                this.check();
            } catch (error) {
                this.logger.error('Updating the workspace grid failed', error);
            }
            return GLib.SOURCE_REMOVE;
        };
        this.checkId = delayMs > 0
            ? GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, run)
            : GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, run);
    }

    private cancelCheck(): void {
        if (this.checkId !== 0)
            GLib.source_remove(this.checkId);
        this.checkId = 0;
    }

    private check(): void {
        if (this.switchState.switchInProgress()) {
            this.queueCheck(RETRY_MS);
            return;
        }
        this.fillLastRow();
        if (this.hasOccupiedWorkspaces()) {
            if (!this.rowIsEmpty(this.rowCount() - 1))
                this.appendRow();
            if (!this.columnIsEmpty(this.width - 1))
                this.appendColumn();
            this.removeEmptyRowsInBetween();
            this.removeEmptyColumnsInBetween();
        } else {
            this.keepEmptyGrid();
        }
        this.publish();
    }

    private publish(): void {
        if (this.state.get_int(COLUMNS_KEY) !== this.width)
            this.state.set_int(COLUMNS_KEY, this.width);
        const count = this.workspaceManager.get_n_workspaces();
        if (this.wmPreferences.get_int(COUNT_KEY) !== count)
            this.wmPreferences.set_int(COUNT_KEY, count);
        for (const listener of this.listeners)
            listener(this.width);
    }

    private fillLastRow(): void {
        while (this.workspaceManager.get_n_workspaces() % this.width !== 0)
            this.workspaceManager.append_new_workspace(false, global.get_current_time());
    }

    private appendRow(): void {
        for (let column = 0; column < this.width; column++)
            this.workspaceManager.append_new_workspace(false, global.get_current_time());
    }

    /** One new workspace at the end of every row; each row then starts one index later. */
    private appendColumn(): void {
        const rows = this.rowCount();
        const width = this.width + 1;
        for (let row = 0; row < rows; row++) {
            const workspace = this.workspaceManager.append_new_workspace(false, global.get_current_time());
            this.workspaceManager.reorder_workspace(workspace, row * width + this.width);
        }
        this.width = width;
    }

    /** Keep two rows and columns when no workspace has a window. */
    private keepEmptyGrid(): void {
        const activeIndex = this.workspaceManager.get_active_workspace_index();
        if (activeIndex >= 4) {
            const active = this.workspaceManager.get_workspace_by_index(activeIndex);
            if (active)
                this.workspaceManager.reorder_workspace(active, 0);
        }
        while (this.workspaceManager.get_n_workspaces() > 4)
            this.remove(this.workspaceManager.get_n_workspaces() - 1);
        while (this.workspaceManager.get_n_workspaces() < 4)
            this.workspaceManager.append_new_workspace(false, global.get_current_time());
        this.width = 2;
    }

    /** Whether any workspace contains a window that counts as occupied. */
    private hasOccupiedWorkspaces(): boolean {
        for (let index = 0; index < this.workspaceManager.get_n_workspaces(); index++) {
            if (this.isOccupied(index))
                return true;
        }
        return false;
    }

    /** Never the last (spare) row, never the row you are on. */
    private removeEmptyRowsInBetween(): void {
        const activeRow = Math.floor(this.workspaceManager.get_active_workspace_index() / this.width);
        for (let row = this.rowCount() - 2; row >= 0; row--) {
            if (row === activeRow || !this.rowIsEmpty(row))
                continue;
            for (let column = this.width - 1; column >= 0; column--)
                this.remove(row * this.width + column);
        }
    }

    /** Never the last (spare) column, never the column you are on. */
    private removeEmptyColumnsInBetween(): void {
        const activeColumn = this.workspaceManager.get_active_workspace_index() % this.width;
        for (let column = this.width - 2; column >= 0; column--) {
            if (column === activeColumn || !this.columnIsEmpty(column))
                continue;
            for (let row = this.rowCount() - 1; row >= 0; row--)
                this.remove(row * this.width + column);
            this.width--;
        }
    }

    private remove(index: number): void {
        const workspace = this.workspaceManager.get_workspace_by_index(index);
        if (workspace)
            this.workspaceManager.remove_workspace(workspace, global.get_current_time());
    }

    private rowCount(): number {
        return Math.ceil(this.workspaceManager.get_n_workspaces() / this.width);
    }

    private rowIsEmpty(row: number): boolean {
        for (let column = 0; column < this.width; column++) {
            if (this.isOccupied(row * this.width + column))
                return false;
        }
        return true;
    }

    private columnIsEmpty(column: number): boolean {
        for (let row = 0; row < this.rowCount(); row++) {
            if (this.isOccupied(row * this.width + column))
                return false;
        }
        return true;
    }

    private isOccupied(index: number): boolean {
        const workspace = this.workspaceManager.get_workspace_by_index(index);
        return workspace?.list_windows().some(window => !window.is_on_all_workspaces() && !window.is_skip_taskbar()) ?? false;
    }
}
