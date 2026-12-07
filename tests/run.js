// Dev-level checks of the shell-independent components, run with: make test
import System from 'system';

const root = `${System.programPath.replace(/\/tests\/run\.js$/, '')}/build/grid_my_gnome`;
const { IndexResolver } = await import(`file://${root}/workspace_navigator/index_resolver/index.js`);
const { CellPlacer } = await import(`file://${root}/overview_grid/cell_placer/index.js`);
const { DynamicGrid } = await import(`file://${root}/dynamic_grid/index.js`);

let failures = 0;
let passed = 0;
function check(name, actual, expected) {
    const same = JSON.stringify(actual) === JSON.stringify(expected);
    if (same) { passed++; return; }
    failures++;
    print(`FAIL ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

// A 3-column grid with 3 rows:   0 1 2 / 3 4 5 / 6 7 8 (the last row and column are the spare ones).
const r = new IndexResolver();
const grid = (active, count = 9, columns = 3) => ({ count, active, columns });

// ── neighbor ─────────────────────────────────────────────────────────────
check('down along the column', r.neighbor(grid(1), 'down', false), 4);
check('up along the column', r.neighbor(grid(4), 'up', false), 1);
check('right along the row', r.neighbor(grid(4), 'right', false), 5);
check('left along the row', r.neighbor(grid(4), 'left', false), 3);
check('top edge, no wrap', r.neighbor(grid(1), 'up', false), null);
check('bottom edge, no wrap', r.neighbor(grid(7), 'down', false), null);
check('right edge does not jump rows', r.neighbor(grid(2), 'right', false), null);
check('left edge does not jump rows', r.neighbor(grid(3), 'left', false), null);
check('wrap down', r.neighbor(grid(7), 'down', true), 1);
check('wrap right stays in the row', r.neighbor(grid(5), 'right', true), 3);
check('wrap up', r.neighbor(grid(2), 'up', true), 8);
check('one column is a vertical strip', r.neighbor(grid(1, 3, 1), 'down', false), 2);
check('one column has no sideways', r.neighbor(grid(1, 3, 1), 'left', true), null);

// ── numbered (GNOME's switch-to-workspace-N, reading order) ────────────
check('number 1 is the first', r.numbered(grid(7), 1), 0);
check('number 5 is in the second row', r.numbered(grid(2), 5), 4);
check('past the end lands on the last', r.numbered(grid(0), 12), 8);
check('number 0 is invalid', r.numbered(grid(0), 0), null);

// ── line / cell ──────────────────────────────────────────────────────────
check('vertical line is the column', r.line(grid(4), true), [1, 4, 7]);
check('horizontal line is the row', r.line(grid(4), false), [3, 4, 5]);
check('cell', r.cell(grid(0), 5), { row: 1, column: 2 });
check('rows', r.rows(grid(0)), 3);

// ── CellPlacer ───────────────────────────────────────────────────────────
const placer = new CellPlacer();
const area = { x: 0, y: 0, width: 1600, height: 900 };
check('fit keeps the aspect inside the area', placer.fit(area, 16 / 10), { width: 1440, height: 900 });
const fitted = { width: 1440, height: 900 };
const center = placer.focused(area, fitted, 0.5, 20, { row: 1, column: 1 }, { row: 1, column: 1 });
check('focused workspace is centered and shrunk', center, { x: 440, y: 225, width: 720, height: 450 });
const below = placer.focused(area, fitted, 0.5, 20, { row: 2, column: 1 }, { row: 1, column: 1 });
check('neighbor below peeks in under it', below.y, 225 + 450 + 20);
check('neighbor below is inside the screen at the top', below.y < area.height, true);
const right = placer.focused(area, fitted, 0.5, 20, { row: 1, column: 2 }, { row: 1, column: 1 });
check('neighbor on the right peeks in beside it', right.x, 440 + 720 + 20);
check('full size when the overview is closed', placer.focused(area, fitted, 1, 20, { row: 0, column: 0 }, { row: 0, column: 0 }),
    { x: 80, y: 0, width: 1440, height: 900 });
const overall = placer.overall({ x: 0, y: 0, width: 1000, height: 300 }, 2, 10, 2, 3, { row: 1, column: 2 });
check('the whole grid fits the app-grid strip', overall.y + overall.height <= 300 && overall.x + overall.width <= 1000, true);

// ── DynamicGrid (with a stand-in for Mutter's workspace manager) ─────────
globalThis.global = { get_current_time: () => 0 };
const window_ = { is_on_all_workspaces: () => false, is_skip_taskbar: () => false };
let nextName = 0;
const makeWorkspace = () => ({
    name: `w${nextName++}`, windows: 0,
    list_windows() { return Array(this.windows).fill(window_); },
    connectObject() {}, disconnectObject() {},
});
const manager = {
    list: [makeWorkspace()], active: null,
    get_n_workspaces() { return this.list.length; },
    get_workspace_by_index(i) { return this.list[i] ?? null; },
    get_active_workspace_index() { return this.list.indexOf(this.active); },
    append_new_workspace() { const w = makeWorkspace(); this.list.push(w); return w; },
    reorder_workspace(w, i) { this.list.splice(this.list.indexOf(w), 1); this.list.splice(i, 0, w); },
    remove_workspace(w) { this.list.splice(this.list.indexOf(w), 1); },
    connectObject() {}, disconnectObject() {},
};
manager.active = manager.list[0];
const store = () => ({ values: {}, get_boolean(k) { return this.values[k] ?? true; }, set_boolean(k, v) { this.values[k] = v; return true; },
    get_int(k) { return this.values[k] ?? 0; }, set_int(k, v) { this.values[k] = v; return true; } });
const logger = { error: (m, e) => print(`ERROR ${m} ${e}`), warn() {}, info() {} };
const dynamic = new DynamicGrid(manager, store(), store(), store(), { switchInProgress: () => false }, logger);
const shape = () => `${dynamic.columns()}:${manager.list.map(w => (w.windows ? 'W' : '.') + w.name).join(' ')}`;
const first = manager.list[0];

dynamic.start();
check('an empty desktop is one workspace', shape(), '1:.w0');
first.windows = 1;
dynamic.check();
check('a window grows a row below and a column on the right', dynamic.columns() === 2 && manager.list.length === 4 && manager.list[0] === first, true);
const rightWorkspace = manager.list[1];
rightWorkspace.windows = 1;
manager.active = rightWorkspace;
dynamic.check();
check('using the right column grows another one', dynamic.columns(), 3);
check('rows keep their workspaces in place', manager.list[0] === first && manager.list[1] === rightWorkspace, true);
check('the new column is at the end of every row', manager.list.length, 6);
first.windows = 0;
dynamic.check();
check('an empty column in between disappears', dynamic.columns(), 2);
check('the window keeps its row', manager.list[0], rightWorkspace);
const lowerWorkspace = manager.list[2];
lowerWorkspace.windows = 1;
manager.active = lowerWorkspace;
dynamic.check();
check('using the last row grows another one', manager.list.length, 6);
lowerWorkspace.windows = 0;
manager.active = rightWorkspace;
dynamic.check();
check('an empty row in between disappears once left', manager.list.length, 4);
check('the spare row and column remain', dynamic.columns() === 2 && manager.list[0] === rightWorkspace, true);

print(`${passed} passed, ${failures} failed`);
if (failures > 0)
    System.exit(1);
