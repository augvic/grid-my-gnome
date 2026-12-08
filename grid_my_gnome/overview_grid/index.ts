import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import type Meta from 'gi://Meta';
import St from 'gi://St';

import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type { Logger } from '../logger/index.js';
import type { ShellInternals, WorkspaceActorInternals, WorkspaceLayoutInternals, WorkspacesViewInternals } from '../shell_internals/index.js';
import type { IndexResolver, WorkspaceGrid } from '../workspace_navigator/index.js';

import type { Camera, CellPlacer, Rect } from './cell_placer/index.js';

/** Share of the free area the focused workspace takes in the window picker, so neighbors peek in. */
const OVERVIEW_FILL = 0.74;
const SPACING = 32;
const CAMERA_MS = 250;
const FRAME_MS = 16;

/** Where the grid's shape comes from at the moment the overview lays itself out. */
export interface GridSource {
    grid(): WorkspaceGrid;
}

/**
 * OverviewGrid — lays the overview's workspaces out as the grid they
 * are: the current one centered and small enough that the neighbors
 * above, below, left and right all peek in, sliding in two dimensions
 * when the workspace changes. GNOME's overview only knows one axis (and
 * in its vertical mode sizes each workspace from the screen's width, so
 * windows overflow at the top and their titles hide at the bottom); this
 * component takes over where each workspace is placed. In the app grid
 * only the apps are shown: the workspaces fade out as it opens.
 */
export class OverviewGrid {
    private camera: Camera = { row: 0, column: 0 };
    private tweenId = 0;
    private applied = false;

    constructor(
        private readonly internals: ShellInternals,
        private readonly injections: InjectionManager,
        private readonly placer: CellPlacer,
        private readonly resolver: IndexResolver,
        private readonly workspaces: GridSource,
        private readonly workspaceManager: Meta.WorkspaceManager,
        private readonly logger: Logger,
    ) {}

    apply(): void {
        const viewPrototype = this.internals.workspacesViewPrototype();
        if (!viewPrototype) {
            this.logger.warn('Overview workspace view not found: the overview keeps GNOME\'s layout');
            return;
        }
        const self = this;
        this.injections.overrideMethod(this.internals.workspaceActorPrototype(), 'allocate_align_fill', original => function (
            this: WorkspaceActorInternals, box: Clutter.ActorBox, xAlign: number, yAlign: number, xFill: boolean, yFill: boolean,
        ): void {
            const view = this.get_parent();
            const placed = self.internals.isWorkspacesView(view) ? self.safely(() => self.boxFor(view, this)) : null;
            if (placed)
                original.call(this, placed, 0.5, 0.5, false, false);
            else
                original.call(this, box, xAlign, yAlign, xFill, yFill);
            if (self.internals.isWorkspacesView(view))
                this.opacity = self.appGridOpacity(view);
        });
        this.injections.overrideMethod(viewPrototype, '_updateVisibility', original => function (this: WorkspacesViewInternals): void {
            if (self.safely(() => self.updateVisibility(this)) === null)
                original.call(this);
        });
        this.injections.overrideMethod(viewPrototype, '_updateWorkspacesState', original => function (this: WorkspacesViewInternals): void {
            original.call(this);
            self.keepWorkspaceScalesUniform(this);
        });
        const layoutPrototype = this.internals.workspaceLayoutPrototype();
        if (layoutPrototype) {
            this.injections.overrideMethod(layoutPrototype, '_adjustSpacingAndPadding', original => function (
                this: WorkspaceLayoutInternals, rowSpacing: number | null, columnSpacing: number | null,
                box: Clutter.ActorBox | null,
            ): ReturnType<WorkspaceLayoutInternals['_adjustSpacingAndPadding']> {
                const view = this._container?.get_parent()?.get_parent() ?? null;
                if (!box || !self.internals.isWorkspacesView(view))
                    return original.call(this, rowSpacing, columnSpacing, box);

                // The Shell shrinks the box according to its distance past the monitor's
                // bottom edge. Grid cells slide offscreen and need a stable local box.
                const [rows, columns] = original.call(this, rowSpacing, columnSpacing, null);
                return [rows, columns, box];
            });
        }

        this.snapCamera();
        this.workspaceManager.connectObject(
            'active-workspace-changed', () => this.moveCamera(),
            this);
        global.stage.connectObject('after-update', () => this.resumePendingLayouts(), this);
        this.applied = true;
        this.relayout();
        for (const view of this.internals.workspacesViews())
            this.keepWorkspaceScalesUniform(view);
    }

    restore(): void {
        if (!this.applied)
            return;
        this.stopTween();
        this.workspaceManager.disconnectObject(this);
        global.stage.disconnectObject(this);
        this.injections.clear();
        this.applied = false;
        for (const view of this.internals.workspacesViews()) {
            for (const workspace of view._workspaces)
                workspace.opacity = 255;
            view._updateWorkspacesState();
        }
        this.relayout();
    }

    /**
     * Called once the grid has settled after rows or columns came or went:
     * the current workspace may sit in another cell now, without a switch.
     */
    refresh(): void {
        if (!this.applied)
            return;
        // A slide under way already aims at wherever the current workspace is now.
        if (this.tweenId === 0)
            this.snapCamera();
        this.relayout();
    }

    private boxFor(view: WorkspacesViewInternals, workspace: WorkspaceActorInternals): Clutter.ActorBox | null {
        const index = view._workspaces.indexOf(workspace);
        if (index < 0)
            return null;
        const grid = this.workspaces.grid();
        const cell = this.resolver.cell(grid, index);
        const [width, height] = view.allocation.get_size();
        const [singleBase, allBase] = view._getInitialBoxes(new Clutter.ActorBox({ x1: 0, y1: 0, x2: width, y2: height }));
        const aspect = this.aspect(view._monitorIndex);
        const spacing = SPACING * St.ThemeContext.get_for_stage(global.stage).scale_factor;

        const singleArea = this.rect(singleBase);
        const progress = Math.min(1, Math.max(0, view._overviewAdjustment.value));
        const fill = 1 + (OVERVIEW_FILL - 1) * progress;
        const single = this.actorBox(this.placer.focused(
            singleArea, this.placer.fit(singleArea, aspect), fill, spacing, cell, this.camera));

        const fitMode = view._fitModeAdjustment.value;
        if (fitMode <= 0)
            return single;
        const all = this.actorBox(this.placer.overall(
            this.rect(allBase), aspect, spacing, this.resolver.rows(grid), grid.columns, cell));
        return fitMode >= 1 ? all : single.interpolate(all, fitMode);
    }

    /** Fully shown in the window picker, gone in the app grid, fading in between. */
    private appGridOpacity(view: WorkspacesViewInternals): number {
        const fitMode = Math.min(1, Math.max(0, view._fitModeAdjustment.value));
        return Math.round(255 * (1 - fitMode));
    }

    /** Show every workspace in the window picker; the app grid hides them after they fade out. */
    private updateVisibility(view: WorkspacesViewInternals): void {
        const inAppGrid = view._fitModeAdjustment.value >= 1;
        for (const workspace of view._workspaces)
            workspace.visible = !inAppGrid;
    }

    /** GNOME scales inactive workspaces while scrolling; the grid already sets each cell's size. */
    private keepWorkspaceScalesUniform(view: WorkspacesViewInternals): void {
        for (const workspace of view._workspaces)
            workspace.set_scale(1, 1);
    }

    private resumePendingLayouts(): void {
        if (!Main.overview.visible)
            return;

        // Reflow can leave Clutter waiting for an allocation after its layout pass.
        // Run the owning container's layout so the previews and grid keep moving.
        for (const view of this.internals.workspacesViews()) {
            if (!view.mapped || view.has_allocation())
                continue;

            const container = view._monitorIndex === Main.layoutManager.primaryIndex ? view._controls : view.get_parent();
            if (!container?.mapped)
                continue;

            const box = container.allocation.copy();
            if (box.get_width() > 0 && box.get_height() > 0)
                this.safely(() => container.allocate(box));
        }
    }

    private moveCamera(): void {
        const views = this.internals.workspacesViews();
        if (views.length === 0) {
            this.snapCamera();
            return;
        }
        this.stopTween();
        const from = this.camera;
        const start = GLib.get_monotonic_time();
        this.tweenId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, FRAME_MS, () => {
            const t = Math.min(1, (GLib.get_monotonic_time() - start) / (CAMERA_MS * 1000));
            const eased = 1 - (1 - t) ** 3;
            const to = this.activeCell();
            this.camera = {
                row: from.row + (to.row - from.row) * eased,
                column: from.column + (to.column - from.column) * eased,
            };
            if (t >= 1)
                this.tweenId = 0;
            this.relayout();
            return t >= 1 ? GLib.SOURCE_REMOVE : GLib.SOURCE_CONTINUE;
        });
        this.relayout();
    }

    private snapCamera(): void {
        this.stopTween();
        this.camera = this.activeCell();
    }

    private stopTween(): void {
        if (this.tweenId !== 0)
            GLib.source_remove(this.tweenId);
        this.tweenId = 0;
    }

    private activeCell(): Camera {
        const grid = this.workspaces.grid();
        return this.resolver.cell(grid, grid.active);
    }

    private relayout(): void {
        for (const view of this.internals.workspacesViews()) {
            view.queue_relayout();
            this.safely(() => view._updateVisibility());
        }
    }

    private aspect(monitorIndex: number): number {
        const area = Main.layoutManager.getWorkAreaForMonitor(monitorIndex);
        return area.height > 0 ? area.width / area.height : 16 / 9;
    }

    private rect(box: Clutter.ActorBox): Rect {
        return { x: box.x1, y: box.y1, width: box.get_width(), height: box.get_height() };
    }

    private actorBox(rect: Rect): Clutter.ActorBox {
        return new Clutter.ActorBox({ x1: rect.x, y1: rect.y, x2: rect.x + rect.width, y2: rect.y + rect.height });
    }

    /** Layout runs inside GNOME's allocation: an error here must never escape into the shell. */
    private safely<T>(run: () => T): T | null {
        try {
            return run();
        } catch (error) {
            this.logger.error('Overview grid layout failed', error);
            return null;
        }
    }
}

export { CellPlacer } from './cell_placer/index.js';
