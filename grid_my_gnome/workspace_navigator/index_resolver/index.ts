export type GridDirection = 'up' | 'down' | 'left' | 'right';

/** The workspace grid as plain numbers, so the rules below need no shell. */
export interface WorkspaceGrid {
    readonly count: number;
    readonly active: number;
    readonly columns: number;
}

/** A workspace's place in the grid: row on the Y axis, column on the X axis. */
export interface GridCell {
    readonly row: number;
    readonly column: number;
}

/**
 * IndexResolver — which workspace index an operation lands on in a grid
 * laid out row by row (index = row × columns + column). Up/down move
 * along the column, left/right along the row. Pure arithmetic; returns
 * null when the operation has nowhere to go.
 */
export class IndexResolver {
    rows(grid: WorkspaceGrid): number {
        return Math.max(1, Math.ceil(grid.count / grid.columns));
    }

    cell(grid: WorkspaceGrid, index: number): GridCell {
        return { row: Math.floor(index / grid.columns), column: index % grid.columns };
    }

    index(grid: WorkspaceGrid, cell: GridCell): number {
        return cell.row * grid.columns + cell.column;
    }

    neighbor(grid: WorkspaceGrid, direction: GridDirection, wrap: boolean): number | null {
        const { row, column } = this.cell(grid, grid.active);
        const vertical = direction === 'up' || direction === 'down';
        const step = direction === 'down' || direction === 'right' ? 1 : -1;
        const size = vertical ? this.rows(grid) : grid.columns;
        let position = (vertical ? row : column) + step;
        if (position < 0 || position >= size) {
            if (!wrap || size <= 1)
                return null;
            position = (position + size) % size;
        }
        const target = this.index(grid, vertical ? { row: position, column } : { row, column: position });
        return target < grid.count && target !== grid.active ? target : null;
    }

    /** GNOME's numbered workspaces (1-based, in reading order); past the end, the last one. */
    numbered(grid: WorkspaceGrid, number: number): number | null {
        if (grid.count === 0 || number < 1)
            return null;
        return Math.min(number, grid.count) - 1;
    }

    /** The indices of one row (left to right) or one column (top to bottom). */
    line(grid: WorkspaceGrid, vertical: boolean): number[] {
        const { row, column } = this.cell(grid, grid.active);
        const indices: number[] = [];
        if (vertical) {
            for (let r = 0; r < this.rows(grid); r++)
                indices.push(this.index(grid, { row: r, column }));
        } else {
            for (let c = 0; c < grid.columns; c++)
                indices.push(this.index(grid, { row, column: c }));
        }
        return indices.filter(index => index < grid.count);
    }
}
