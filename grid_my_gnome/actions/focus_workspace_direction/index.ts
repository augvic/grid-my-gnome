import type { SwitcherPopup } from '../../switcher_popup/index.js';
import type { GridDirection, WorkspaceNavigator } from '../../workspace_navigator/index.js';

/** FocusWorkspaceDirection — focus the neighbor workspace: up/down on the Y axis, left/right on the X axis. */
export class FocusWorkspaceDirection {
    constructor(
        private readonly navigator: WorkspaceNavigator,
        private readonly popup: SwitcherPopup,
    ) {}

    execute(direction: GridDirection): void {
        const workspace = this.navigator.focusDirection(direction);
        if (workspace)
            this.popup.display(workspace.index());
    }
}
