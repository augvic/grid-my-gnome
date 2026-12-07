import type Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import type {
    FocusWorkspaceDirection, FocusWorkspaceLast, FocusWorkspaceNumber,
    MoveWindowToWorkspaceDirection, MoveWindowToWorkspaceLast, MoveWindowToWorkspaceNumber,
} from '../actions/index.js';
import type { Logger } from '../logger/index.js';
import type { WindowManagerInternals } from '../shell_internals/index.js';

/** The actions GNOME's workspace shortcuts trigger, built by the composition root. */
export interface WorkspaceActions {
    readonly focusWorkspaceDirection: FocusWorkspaceDirection;
    readonly focusWorkspaceNumber: FocusWorkspaceNumber;
    readonly focusWorkspaceLast: FocusWorkspaceLast;
    readonly moveWindowToWorkspaceDirection: MoveWindowToWorkspaceDirection;
    readonly moveWindowToWorkspaceNumber: MoveWindowToWorkspaceNumber;
    readonly moveWindowToWorkspaceLast: MoveWindowToWorkspaceLast;
}

interface Redirect {
    readonly name: string;
    /** The action modes GNOME itself registers the shortcut with (ui/windowManager.js). */
    readonly modes: Shell.ActionMode;
    readonly run: () => void;
}

const EVERYWHERE = Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW;
const GNOME_NUMBERED_WORKSPACES = 12;

/**
 * BuiltinKeybindings — the adapter between GNOME's own workspace
 * shortcuts and the actions: while the extension runs they move through
 * the grid — "up/down" along the column, "left/right" along the row, the
 * numbered ones in reading order — and show the grid indicator. Only the
 * handlers change; GNOME's handler is put back on release.
 */
export class BuiltinKeybindings {
    private taken: Redirect[] = [];

    constructor(
        private readonly windowManager: WindowManagerInternals,
        private readonly actions: WorkspaceActions,
        private readonly logger: Logger,
    ) {}

    take(): void {
        this.release();
        this.taken = this.redirects();
        for (const redirect of this.taken)
            this.windowManager.setCustomKeybindingHandler(redirect.name, redirect.modes, () => this.run(redirect));
    }

    release(): void {
        const original: Meta.KeyHandlerFunc = this.windowManager._showWorkspaceSwitcher.bind(this.windowManager);
        for (const redirect of this.taken)
            this.windowManager.setCustomKeybindingHandler(redirect.name, redirect.modes, original);
        this.taken = [];
    }

    private redirects(): Redirect[] {
        const a = this.actions;
        const redirects: Redirect[] = [
            { name: 'switch-to-workspace-up', modes: EVERYWHERE, run: () => a.focusWorkspaceDirection.execute('up') },
            { name: 'switch-to-workspace-down', modes: EVERYWHERE, run: () => a.focusWorkspaceDirection.execute('down') },
            { name: 'switch-to-workspace-left', modes: EVERYWHERE, run: () => a.focusWorkspaceDirection.execute('left') },
            { name: 'switch-to-workspace-right', modes: EVERYWHERE, run: () => a.focusWorkspaceDirection.execute('right') },
            { name: 'move-to-workspace-up', modes: EVERYWHERE, run: () => a.moveWindowToWorkspaceDirection.execute('up') },
            { name: 'move-to-workspace-down', modes: EVERYWHERE, run: () => a.moveWindowToWorkspaceDirection.execute('down') },
            { name: 'move-to-workspace-left', modes: EVERYWHERE, run: () => a.moveWindowToWorkspaceDirection.execute('left') },
            { name: 'move-to-workspace-right', modes: EVERYWHERE, run: () => a.moveWindowToWorkspaceDirection.execute('right') },
            { name: 'switch-to-workspace-last', modes: EVERYWHERE, run: () => a.focusWorkspaceLast.execute() },
            { name: 'move-to-workspace-last', modes: Shell.ActionMode.NORMAL, run: () => a.moveWindowToWorkspaceLast.execute() },
        ];
        for (let number = 1; number <= GNOME_NUMBERED_WORKSPACES; number++) {
            redirects.push({ name: `switch-to-workspace-${number}`, modes: EVERYWHERE, run: () => a.focusWorkspaceNumber.execute(number) });
            redirects.push({ name: `move-to-workspace-${number}`, modes: Shell.ActionMode.NORMAL, run: () => a.moveWindowToWorkspaceNumber.execute(number) });
        }
        return redirects;
    }

    private run(redirect: Redirect): void {
        try {
            redirect.run();
        } catch (error) {
            this.logger.error(`Shortcut "${redirect.name}" failed`, error);
        }
    }
}
