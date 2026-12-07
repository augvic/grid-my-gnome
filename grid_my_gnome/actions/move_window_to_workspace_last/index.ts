import type Meta from 'gi://Meta';

import type { SwitcherPopup } from '../../switcher_popup/index.js';
import type { WorkspaceNavigator } from '../../workspace_navigator/index.js';

/** MoveWindowToWorkspaceLast — send the focused window to the last workspace (in the spare empty row). */
export class MoveWindowToWorkspaceLast {
    constructor(
        private readonly display: Meta.Display,
        private readonly navigator: WorkspaceNavigator,
        private readonly popup: SwitcherPopup,
    ) {}

    execute(): void {
        const workspace = this.navigator.moveWindowLast(this.display.get_focus_window());
        if (workspace)
            this.popup.display(workspace.index());
    }
}
