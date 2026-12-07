import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import type Meta from 'gi://Meta';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type { Configuration, PopupPosition } from '../configuration/index.js';

const VISIBLE_MS = 700;
const FADE_MS = 180;
const EDGE_MARGIN = 24;

/** Where each workspace's dot comes from: the grid's shape and which workspaces hold windows. */
export interface GridSource {
    grid(): { readonly count: number; readonly columns: number };
    isOccupied(index: number): boolean;
}

interface Area {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/**
 * SwitcherPopup — the workspace grid as dots at the side of the screen,
 * one per workspace, in rows and columns, the active one highlighted:
 * the two-dimensional counterpart of GNOME's switcher, shown briefly
 * after each switch. While it is up it follows the grid growing or
 * shrinking, once the grid has settled (never halfway through a change).
 */
export class SwitcherPopup {
    private column: St.BoxLayout | null = null;
    private hideId = 0;

    constructor(
        private readonly configuration: Configuration,
        private readonly workspaces: GridSource,
        private readonly workspaceManager: Meta.WorkspaceManager,
    ) {}

    display(activeIndex: number): void {
        if (!this.configuration.current.showSwitcherPopup || Main.overview.visible)
            return;
        const column = this.column ?? this.create();
        this.fill(column, activeIndex);
        this.place(column, this.configuration.current.switcherPopupPosition);
        column.remove_all_transitions();
        column.opacity = 255;
        this.scheduleHide();
    }

    destroy(): void {
        this.cancelHide();
        this.column?.destroy();
        this.column = null;
    }

    private create(): St.BoxLayout {
        const column = new St.BoxLayout({
            style_class: 'grid-my-gnome-switcher',
            orientation: Clutter.Orientation.VERTICAL,
            reactive: false,
        });
        Main.layoutManager.uiGroup.add_child(column);
        this.column = column;
        return column;
    }

    /** Called once the grid has settled after a change: redraws the dots if they are up. */
    refresh(): void {
        if (!this.column)
            return;
        this.fill(this.column, this.workspaceManager.get_active_workspace_index());
        this.place(this.column, this.configuration.current.switcherPopupPosition);
    }

    private fill(column: St.BoxLayout, activeIndex: number): void {
        column.destroy_all_children();
        const { count, columns } = this.workspaces.grid();
        let row: St.BoxLayout | null = null;
        for (let index = 0; index < count; index++) {
            if (index % columns === 0) {
                row = new St.BoxLayout({ style_class: 'grid-my-gnome-row', orientation: Clutter.Orientation.HORIZONTAL });
                column.add_child(row);
            }
            const dot = new St.Widget({ style_class: 'grid-my-gnome-dot', y_align: Clutter.ActorAlign.CENTER });
            if (index === activeIndex)
                dot.add_style_pseudo_class('active');
            else if (this.workspaces.isOccupied(index))
                dot.add_style_class_name('occupied');
            row?.add_child(dot);
        }
    }

    private place(column: St.BoxLayout, position: PopupPosition): void {
        const monitor: Area | null | undefined = Main.layoutManager.currentMonitor ?? Main.layoutManager.primaryMonitor;
        if (!monitor)
            return;
        const [, , width, height] = column.get_preferred_size();
        const centerX = monitor.x + Math.round((monitor.width - width) / 2);
        const centerY = monitor.y + Math.round((monitor.height - height) / 2);
        const [x, y] = ((): [number, number] => {
            switch (position) {
            case 'left':
                return [monitor.x + EDGE_MARGIN, centerY];
            case 'right':
                return [monitor.x + monitor.width - width - EDGE_MARGIN, centerY];
            case 'top':
                return [centerX, monitor.y + this.topBarHeight() + EDGE_MARGIN];
            case 'bottom':
                return [centerX, monitor.y + monitor.height - height - EDGE_MARGIN];
            case 'center':
                return [centerX, centerY];
            }
        })();
        column.set_position(x, y);
    }

    /** The top bar covers the top of the screen; below it, not under it. */
    private topBarHeight(): number {
        return Main.panel.visible ? Main.panel.height : 0;
    }

    private scheduleHide(): void {
        this.cancelHide();
        this.hideId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, VISIBLE_MS, () => {
            this.hideId = 0;
            this.column?.ease({
                opacity: 0,
                duration: FADE_MS,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: () => this.destroy(),
            });
            return GLib.SOURCE_REMOVE;
        });
    }

    private cancelHide(): void {
        if (this.hideId !== 0)
            GLib.source_remove(this.hideId);
        this.hideId = 0;
    }
}
