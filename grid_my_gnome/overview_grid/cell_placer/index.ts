/** A plain rectangle, in the overview view's own coordinates. */
export interface Rect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

export interface Size {
    readonly width: number;
    readonly height: number;
}

/** The point of the grid the overview is centered on (fractional while it slides). */
export interface Camera {
    readonly row: number;
    readonly column: number;
}

export interface Cell {
    readonly row: number;
    readonly column: number;
}

/**
 * CellPlacer — the geometry of the overview's workspace grid. In the
 * window picker the workspace under the camera is centered, shrunk by
 * `fill` so its neighbors on every side peek in; in the app grid every
 * workspace is laid out as a small grid that fits the box. Pure math.
 */
export class CellPlacer {
    /** Shrinks `size` (already fitted to `area`) by `fill` and places `cell` relative to the camera. */
    focused(area: Rect, fitted: Size, fill: number, spacing: number, cell: Cell, camera: Camera): Rect {
        const width = fitted.width * fill;
        const height = fitted.height * fill;
        return {
            x: area.x + (area.width - width) / 2 + (cell.column - camera.column) * (width + spacing),
            y: area.y + (area.height - height) / 2 + (cell.row - camera.row) * (height + spacing),
            width,
            height,
        };
    }

    /** One cell of the whole grid (rows × columns) fitted into `area`, keeping `aspect` (width / height). */
    overall(area: Rect, aspect: number, spacing: number, rows: number, columns: number, cell: Cell): Rect {
        const cellWidth = Math.max(1, (area.width - spacing * (columns + 1)) / columns);
        const cellHeight = Math.max(1, (area.height - spacing * (rows + 1)) / rows);
        const width = Math.min(cellWidth, cellHeight * aspect);
        const height = width / aspect;
        const totalWidth = columns * width + (columns - 1) * spacing;
        const totalHeight = rows * height + (rows - 1) * spacing;
        return {
            x: area.x + (area.width - totalWidth) / 2 + cell.column * (width + spacing),
            y: area.y + (area.height - totalHeight) / 2 + cell.row * (height + spacing),
            width,
            height,
        };
    }

    /** Fits a workspace of `aspect` (width / height) inside `area`, as large as possible. */
    fit(area: Rect, aspect: number): Size {
        const width = Math.min(area.width, area.height * aspect);
        return { width, height: width / aspect };
    }
}
