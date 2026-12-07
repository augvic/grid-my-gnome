import type Meta from 'gi://Meta';

import type { SwitcherPopup } from '../../switcher_popup/index.js';
import type { GridDirection, WorkspaceNavigator } from '../../workspace_navigator/index.js';

/**
 * MoveWindowToWorkspaceDirection — the focused window goes to the neighbor
 * workspace (any of the four directions) and the view follows it.
 */
export class MoveWindowToWorkspaceDirection {
    constructor(
        private readonly display: Meta.Display,
        private readonly navigator: WorkspaceNavigator,
        private readonly popup: SwitcherPopup,
    ) {}

    execute(direction: GridDirection): void {
        const workspace = this.navigator.moveWindowDirection(this.display.get_focus_window(), direction);
        if (workspace)
            this.popup.display(workspace.index());
    }
}
