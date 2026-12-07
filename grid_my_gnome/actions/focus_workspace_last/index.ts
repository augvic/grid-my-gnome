import type { SwitcherPopup } from '../../switcher_popup/index.js';
import type { WorkspaceNavigator } from '../../workspace_navigator/index.js';

/** FocusWorkspaceLast — jump to the last workspace (in the spare empty row). */
export class FocusWorkspaceLast {
    constructor(
        private readonly navigator: WorkspaceNavigator,
        private readonly popup: SwitcherPopup,
    ) {}

    execute(): void {
        const workspace = this.navigator.focusLast();
        if (workspace)
            this.popup.display(workspace.index());
    }
}
