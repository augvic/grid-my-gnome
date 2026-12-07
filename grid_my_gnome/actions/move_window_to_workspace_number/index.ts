import type Meta from 'gi://Meta';

import type { SwitcherPopup } from '../../switcher_popup/index.js';
import type { WorkspaceNavigator } from '../../workspace_navigator/index.js';

/** MoveWindowToWorkspaceNumber — GNOME's `move-to-workspace-N` (reading order; past the end, the last). */
export class MoveWindowToWorkspaceNumber {
    constructor(
        private readonly display: Meta.Display,
        private readonly navigator: WorkspaceNavigator,
        private readonly popup: SwitcherPopup,
    ) {}

    execute(number: number): void {
        const workspace = this.navigator.moveWindowNumber(this.display.get_focus_window(), number);
        if (workspace)
            this.popup.display(workspace.index());
    }
}
