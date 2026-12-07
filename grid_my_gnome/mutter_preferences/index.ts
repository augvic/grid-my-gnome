import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type { WorkspacePreferences } from '../workspace_navigator/index.js';

/** MutterPreferences — Mutter's live workspace preferences, read at the moment they matter. */
export class MutterPreferences implements WorkspacePreferences {
    workspacesOnlyOnPrimary(): boolean {
        return Meta.prefs_get_workspaces_only_on_primary();
    }

    primaryMonitor(): number {
        return Main.layoutManager.primaryIndex;
    }
}
