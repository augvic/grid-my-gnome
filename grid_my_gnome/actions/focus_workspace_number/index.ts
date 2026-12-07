import type { SwitcherPopup } from '../../switcher_popup/index.js';
import type { WorkspaceNavigator } from '../../workspace_navigator/index.js';

/** FocusWorkspaceNumber — GNOME's `switch-to-workspace-N` (reading order; past the end, the last). */
export class FocusWorkspaceNumber {
    constructor(
        private readonly navigator: WorkspaceNavigator,
        private readonly popup: SwitcherPopup,
    ) {}

    execute(number: number): void {
        const workspace = this.navigator.focusNumber(number);
        if (workspace)
            this.popup.display(workspace.index());
    }
}
