import Clutter from 'gi://Clutter';
import St from 'gi://St';

import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';

import type { Logger } from '../logger/index.js';
import type { DashInternals, DashItemInternals, OverviewStateInternals, ShellInternals } from '../shell_internals/index.js';

/** Largest app icon the dash may use: small enough that the workspace under it stays in view. */
const ICON_SIZE = 32;

/** What `apply()` changed on the dash, kept so `restore()` can put it back. */
interface Applied {
    readonly dash: DashInternals;
    readonly below: Clutter.Actor | null;
    readonly xAlign: Clutter.ActorAlign;
    readonly state: OverviewStateInternals | null;
}

/**
 * OverviewDash — keeps GNOME's own dash floating over the grid in the
 * overview. GNOME stacks the workspaces above the dash, which is fine
 * when they sit in one row; in the grid the workspace below the current
 * one peeks in at the bottom and hides the dash. Here the dash is raised
 * over the workspaces, shrunk to its icons' width (so the rest of the
 * bottom strip still reaches the workspace behind it) and its icons are
 * kept at 32 px. It fades in and out with the overview, following the
 * same animation (and gesture) that brings the overview in. Docks that take the dash's place (Dash to Dock and its
 * kind) are left alone.
 */
export class OverviewDash {
    private applied: Applied | null = null;

    constructor(
        private readonly internals: ShellInternals,
        private readonly injections: InjectionManager,
        private readonly logger: Logger,
    ) {}

    apply(): void {
        if (this.applied)
            return;
        const dash = this.internals.overviewDash();
        const controls = dash?.get_parent() ?? null;
        if (!dash || !controls) {
            this.logger.warn('Overview dash not found: it keeps GNOME\'s size and stacking');
            return;
        }
        const self = this;
        this.injections.overrideMethod(dash, '_adjustIconSize', original => function (this: DashInternals): void {
            const maxHeight = this._maxHeight;
            const cap = maxHeight === -1 ? null : self.safely(() => self.heightCap(this));
            if (cap !== null)
                this._maxHeight = Math.min(maxHeight, cap);
            try {
                original.call(this);
            } finally {
                this._maxHeight = maxHeight;
            }
        });
        const state = this.internals.overviewState();
        if (state)
            state.connectObject('notify::value', () => this.fade(dash, state), this);
        else
            this.logger.warn('Overview state not found: the dash appears without fading');
        this.applied = { dash, below: dash.get_previous_sibling(), xAlign: dash.x_align, state };
        controls.set_child_above_sibling(dash, null);
        dash.x_align = Clutter.ActorAlign.CENTER;
        if (state)
            this.fade(dash, state);
        this.resize(dash);
    }

    restore(): void {
        const applied = this.applied;
        if (!applied)
            return;
        this.injections.clear();
        const { dash, below, xAlign, state } = applied;
        state?.disconnectObject(this);
        dash.opacity = 255;
        const controls = dash.get_parent();
        if (controls && below?.get_parent() === controls)
            controls.set_child_above_sibling(dash, below);
        dash.x_align = xAlign;
        this.resize(dash);
        this.applied = null;
    }

    /** Fully shown from the window picker on, gone on the desktop, in step with the overview in between. */
    private fade(dash: DashInternals, state: OverviewStateInternals): void {
        dash.opacity = Math.round(255 * Math.min(1, Math.max(0, state.value)));
    }

    /** Re-picks the icon size now instead of at the dash's next redisplay. */
    private resize(dash: DashInternals): void {
        this.safely(() => dash._adjustIconSize());
        dash.get_parent()?.queue_relayout();
    }

    /**
     * The dash picks the biggest icon that fits its maximum height once its
     * margins and paddings are taken off; this is the maximum height that
     * leaves exactly room for a 32 px icon. Measured the way the dash does.
     */
    private heightCap(dash: DashInternals): number | null {
        const item = dash._box.get_children()
            .map(child => child as DashItemInternals)
            .find(child => child.child?._delegate?.icon && !child.animatingOut) ?? dash._showAppsIcon;
        const button = item.child;
        const icon = button?._delegate?.icon?.icon;
        if (!button || !icon)
            return null;
        icon.ensure_style();
        const [, , , iconHeight] = icon.get_preferred_size();
        const [, , , buttonHeight] = button.get_preferred_size();
        const overhead = dash.margin_top + dash.margin_bottom +
            dash._background.get_theme_node().get_vertical_padding() +
            dash.get_theme_node().get_vertical_padding() +
            buttonHeight - iconHeight;
        return Math.ceil(overhead) + ICON_SIZE * St.ThemeContext.get_for_stage(global.stage).scale_factor;
    }

    /** Runs inside the dash's own redisplay: an error here must never escape into the shell. */
    private safely<T>(run: () => T): T | null {
        try {
            return run();
        } catch (error) {
            this.logger.error('Overview dash sizing failed', error);
            return null;
        }
    }
}
