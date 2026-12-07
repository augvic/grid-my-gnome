import Meta from 'gi://Meta';

/** Mutter's own default: one row, as many columns as there are workspaces. */
const HORIZONTAL_ROWS = 1;
/** Mutter's "compute this dimension from the number of workspaces". */
const COMPUTED = -1;

/** The axis GNOME Shell animates and swipes along. */
export type Axis = 'vertical' | 'horizontal';

/**
 * WorkspaceLayout — lays the workspaces out as a grid in Mutter, so its
 * neighbors (and the direction of every switch) are two-dimensional.
 *
 * GNOME Shell draws switches, swipes and the overview along one axis
 * only, chosen by `layout_rows === -1` (vertical) or not (horizontal).
 * A full grid can be described both ways — "N columns, rows computed" or
 * "M rows, columns computed" — so the layout keeps the same grid and only
 * changes which description it uses, to make GNOME slide along the axis
 * the user is actually moving on. At rest it is vertical.
 */
export class WorkspaceLayout {
    private columns = 1;
    private axis: Axis = 'vertical';
    private active = false;

    constructor(private readonly workspaceManager: Meta.WorkspaceManager) {}

    start(columns: number): void {
        this.columns = columns;
        this.active = true;
        this.workspaceManager.connectObject(
            'notify::n-workspaces', () => this.apply(),
            this);
        this.setAxis('vertical');
    }

    stop(): void {
        this.workspaceManager.disconnectObject(this);
        this.active = false;
        this.workspaceManager.override_workspace_layout(
            Meta.DisplayCorner.TOPLEFT, false, HORIZONTAL_ROWS, COMPUTED);
    }

    setColumns(columns: number): void {
        this.columns = columns;
        this.apply();
    }

    setAxis(axis: Axis): void {
        this.axis = axis;
        this.apply();
    }

    private apply(): void {
        if (!this.active)
            return;
        if (this.axis === 'vertical') {
            this.workspaceManager.override_workspace_layout(
                Meta.DisplayCorner.TOPLEFT, false, COMPUTED, this.columns);
            return;
        }
        const rows = Math.max(1, Math.ceil(this.workspaceManager.get_n_workspaces() / this.columns));
        this.workspaceManager.override_workspace_layout(
            Meta.DisplayCorner.TOPLEFT, false, rows, COMPUTED);
    }
}
