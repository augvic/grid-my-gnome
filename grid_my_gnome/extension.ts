import Gio from 'gi://Gio';

import { Extension, InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';

import {
    FocusWorkspaceDirection, FocusWorkspaceLast, FocusWorkspaceNumber,
    MoveWindowToWorkspaceDirection, MoveWindowToWorkspaceLast, MoveWindowToWorkspaceNumber,
} from './actions/index.js';
import { ActivitiesDots } from './activities_dots/index.js';
import { AppGridLayout } from './app_grid_layout/index.js';
import { BuiltinKeybindings, type WorkspaceActions } from './builtin_keybindings/index.js';
import { Configuration } from './configuration/index.js';
import { DynamicGrid } from './dynamic_grid/index.js';
import { GestureRouter } from './gesture_router/index.js';
import { GnomeShortcuts } from './gnome_shortcuts/index.js';
import { Logger } from './logger/index.js';
import { MutterPreferences } from './mutter_preferences/index.js';
import { OverviewDash } from './overview_dash/index.js';
import { CellPlacer, OverviewGrid } from './overview_grid/index.js';
import { OverviewThumbnails } from './overview_thumbnails/index.js';
import { OverviewWindowClose } from './overview_window_close/index.js';
import { PanelIcon } from './panel_icon/index.js';
import { ShellInternals } from './shell_internals/index.js';
import { SwitchAnimation } from './switch_animation/index.js';
import { SwitcherPopup } from './switcher_popup/index.js';
import { WorkspaceLayout } from './workspace_layout/index.js';
import { IndexResolver, WorkspaceNavigator } from './workspace_navigator/index.js';

const MUTTER_SCHEMA = 'org.gnome.mutter';
const WM_PREFERENCES_SCHEMA = 'org.gnome.desktop.wm.preferences';
const WM_KEYBINDINGS_SCHEMA = 'org.gnome.desktop.wm.keybindings';

/** Everything `enable()` builds, kept so `disable()` can take it apart in reverse. */
interface Runtime {
    readonly configuration: Configuration;
    readonly grid: DynamicGrid;
    readonly layout: WorkspaceLayout;
    readonly popup: SwitcherPopup;
    readonly animation: SwitchAnimation;
    readonly overviewGrid: OverviewGrid;
    readonly overviewWindowClose: OverviewWindowClose;
    readonly overviewDash: OverviewDash;
    readonly thumbnails: OverviewThumbnails;
    readonly appGrid: AppGridLayout;
    readonly dots: ActivitiesDots;
    readonly gestures: GestureRouter;
    readonly shortcuts: GnomeShortcuts;
    readonly builtinKeybindings: BuiltinKeybindings;
    readonly panelIcon: PanelIcon;
}

/**
 * Composition root of the shell runtime: the one place where every
 * component is constructed and wired, in dependency order.
 */
export default class GridMyGnomeExtension extends Extension {
    private runtime: Runtime | null = null;

    override enable(): void {
        const logger = new Logger('grid-my-gnome');
        const settings = this.getSettings();
        const configuration = new Configuration(settings);

        // Infrastructure
        const internals = new ShellInternals();
        const windowManager = internals.windowManager();
        const workspaceManager = global.workspace_manager;
        const grid = new DynamicGrid(
            workspaceManager,
            new Gio.Settings({ schema_id: MUTTER_SCHEMA }),
            new Gio.Settings({ schema_id: WM_PREFERENCES_SCHEMA }),
            settings,
            internals,
            logger);
        const layout = new WorkspaceLayout(workspaceManager);

        // Domain
        const resolver = new IndexResolver();
        const navigator = new WorkspaceNavigator(
            workspaceManager, windowManager, new MutterPreferences(), resolver, grid, configuration);
        const popup = new SwitcherPopup(configuration, navigator, workspaceManager);
        const animation = new SwitchAnimation(internals, new InjectionManager(), layout, resolver, navigator, logger);
        const overviewGrid = new OverviewGrid(
            internals, new InjectionManager(), new CellPlacer(), resolver, navigator, workspaceManager, logger);
        const overviewWindowClose = new OverviewWindowClose(internals, new InjectionManager());
        const overviewDash = new OverviewDash(internals, new InjectionManager(), logger);
        const thumbnails = new OverviewThumbnails(internals, new InjectionManager(), logger);
        const appGrid = new AppGridLayout(internals, new InjectionManager(), logger);
        const dots = new ActivitiesDots(internals, new InjectionManager(), navigator, workspaceManager, logger);

        // Actions
        const actions: WorkspaceActions = {
            focusWorkspaceDirection: new FocusWorkspaceDirection(navigator, popup),
            focusWorkspaceNumber: new FocusWorkspaceNumber(navigator, popup),
            focusWorkspaceLast: new FocusWorkspaceLast(navigator, popup),
            moveWindowToWorkspaceDirection: new MoveWindowToWorkspaceDirection(global.display, navigator, popup),
            moveWindowToWorkspaceNumber: new MoveWindowToWorkspaceNumber(global.display, navigator, popup),
            moveWindowToWorkspaceLast: new MoveWindowToWorkspaceLast(global.display, navigator, popup),
        };

        // Adapters
        const gestures = new GestureRouter(internals, animation, logger);
        const shortcuts = new GnomeShortcuts(settings, new Gio.Settings({ schema_id: WM_KEYBINDINGS_SCHEMA }), logger);
        const builtinKeybindings = new BuiltinKeybindings(windowManager, actions, logger);
        const panelIcon = new PanelIcon(this, `${this.path}/icons/grid-my-gnome-symbolic.svg`, this.uuid);

        this.runtime = {
            configuration, grid, layout, popup, animation, overviewGrid, overviewWindowClose, overviewDash, thumbnails,
            appGrid, dots,
            gestures, shortcuts, builtinKeybindings, panelIcon,
        };
        this.start(this.runtime);
    }

    override disable(): void {
        const runtime = this.runtime;
        if (!runtime)
            return;
        runtime.panelIcon.destroy();
        runtime.builtinKeybindings.release();
        runtime.shortcuts.stop();
        runtime.gestures.restore();
        runtime.dots.restore();
        runtime.appGrid.restore();
        runtime.thumbnails.restore();
        runtime.overviewDash.restore();
        runtime.overviewWindowClose.restore();
        runtime.overviewGrid.restore();
        runtime.animation.restore();
        runtime.popup.destroy();
        runtime.grid.stop();
        runtime.layout.stop();
        runtime.configuration.destroy();
        this.runtime = null;
    }

    private start(runtime: Runtime): void {
        runtime.grid.start();
        runtime.layout.start(runtime.grid.columns());
        runtime.grid.onChanged(columns => {
            runtime.layout.setColumns(columns);
            runtime.dots.refresh();
            runtime.popup.refresh();
            runtime.overviewGrid.refresh();
        });
        runtime.animation.apply();
        runtime.overviewGrid.apply();
        runtime.overviewWindowClose.apply();
        runtime.overviewDash.apply();
        runtime.thumbnails.hide();
        runtime.appGrid.apply();
        runtime.dots.apply();
        runtime.gestures.apply();
        runtime.shortcuts.start();
        runtime.builtinKeybindings.take();
        runtime.panelIcon.show();
    }
}
