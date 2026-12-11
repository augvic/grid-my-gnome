<div align="center">

<img src="icon.png" width="200" alt="Grid My GNOME icon — a 2×2 grid of workspaces with arrows pointing up, down, left and right" />

# Grid My GNOME

**A dynamic two-dimensional workspace grid for GNOME Shell.**
Move left and right along a row, up and down along a column — and let the grid grow and shrink on its own.

[![Release](https://img.shields.io/github/v/release/augvic/grid-my-gnome?logo=github)](https://github.com/augvic/grid-my-gnome/releases/latest)
[![GNOME Shell 51](https://img.shields.io/badge/GNOME%20Shell-51-4A86CF?logo=gnome&logoColor=white)](https://www.gnome.org/)
[![Wayland](https://img.shields.io/badge/Wayland-native-FFBC00?logo=wayland&logoColor=black)](https://wayland.freedesktop.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![GJS](https://img.shields.io/badge/GJS-ES%20modules-F7DF1E?logo=javascript&logoColor=black)](https://gjs.guide/)
[![GTK4 + libadwaita](https://img.shields.io/badge/Preferences-GTK4%20%2B%20libadwaita-4A86CF?logo=gtk&logoColor=white)](https://gnome.pages.gitlab.gnome.org/libadwaita/)
[![Architecture: FCA](https://img.shields.io/badge/Architecture-Fractal%20Component-8A2BE2)](https://github.com/augvic/fractal-component-architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

</div>

---

## 📑 Table of contents

- [💡 Why](#-why)
- [✨ Features](#-features)
- [⌨️ Default shortcuts](#️-default-shortcuts)
- [📦 Installation](#-installation)
- [🚀 Usage](#-usage)
- [⚙️ Configuration](#️-configuration)
- [🔍 How it works](#-how-it-works)
- [🏗️ Architecture](#️-architecture)
- [🌍 Translations](#-translations)
- [🛠️ Development](#️-development)
- [⚠️ Known limitations](#️-known-limitations)
- [🙏 Credits](#-credits)
- [📄 License](#-license)

## 💡 Why

GNOME arranges workspaces in a single line. That works for a handful of them, but once you organize your work into many workspaces — one per project, and several per project — a single line gets long, and getting from one end to the other takes many steps.

**Grid My GNOME lays your workspaces out as a grid.** Each row can be a project and each column a context inside it (code, browser, chat…), and every workspace is at most a couple of steps away. You never manage the grid yourself: there is always an empty row at the bottom and an empty column on the right waiting for you, and the ones you stop using go away.

## ✨ Features

### 🧭 A two-dimensional grid
- **Left / right** moves along the row, **up / down** along the column.
- GNOME's own slide animation runs **along the axis you move on** — sideways for a column change, vertically for a row change.

### 🌱 Grows and shrinks on its own
- Put a window in the **last row** and a new empty row appears below it.
- Put a window in the **last column** and a new empty column appears on the right.
- Empty rows and columns **before later windows disappear** when you leave them. With no windows open, a 2×2 grid lets you switch once right or down without expanding further.
- Whole rows and columns come and go, so every workspace **keeps its neighbors**.

### 🔭 An overview that shows the grid
- The current workspace sits in the middle, smaller, with the neighbors **above, below, left and right peeking in**.
- Switching workspaces in the overview **slides in two dimensions**.
- The one-row thumbnail strip is hidden — the grid already shows where everything is.
- GNOME's own dash **floats over the grid** with smaller **32 px icons**, fading in and out with the overview, so the workspace peeking in below never covers it and stays in view behind it. Docks that replace the dash (Dash to Dock and the like) are left alone.
- The **app grid shows only the apps**, centered between the search entry and the dash: the workspaces fade out as it opens.

### 🎯 A grid indicator
- After each switch, a small grid of dots shows **where you are**: the current workspace in your **system accent color**, the occupied ones brighter.
- It appears at the **right, left, top, bottom or center** of the screen — your choice.

### 🖐️ Touchpad gestures
- **Three fingers** slide through the workspaces: a vertical swipe along the column, a horizontal swipe along the row.
- **Four fingers** open the overview and the app grid.

### 🟣 A cleaner Activities button
- Only the workspaces **in use** (and the current one) keep their dot in the top bar's Activities button — not every empty workspace of the grid.

### 🔲 Top bar icon
- A white icon, like the other status icons, that **opens the preferences** in one click.

### 🎛️ Preferences
- One single page: restore defaults, interface language, grid behavior, indicator and shortcuts.
- Every shortcut can be **recorded with a click** and restored on its own.
- Available in **7 languages**, following the system language or the one you pick.

## ⌨️ Default shortcuts

| Action | Shortcut |
| --- | --- |
| ⬆️ Go to the workspace above | `Ctrl` + `Alt` + `↑` |
| ⬇️ Go to the workspace below | `Ctrl` + `Alt` + `↓` |
| ⬅️ Go to the workspace on the left | `Ctrl` + `Alt` + `←` |
| ➡️ Go to the workspace on the right | `Ctrl` + `Alt` + `→` |
| 🪟⬆️ Move the window to the workspace above | `Ctrl` + `Super` + `Alt` + `↑` |
| 🪟⬇️ Move the window to the workspace below | `Ctrl` + `Super` + `Alt` + `↓` |
| 🪟⬅️ Move the window to the workspace on the left | `Ctrl` + `Super` + `Alt` + `←` |
| 🪟➡️ Move the window to the workspace on the right | `Ctrl` + `Super` + `Alt` + `→` |
| 🖱️ Switch workspaces with the mouse | `Super` + wheel |
| 🔭 Open the overview | `Super` |

Moving a window **takes you along with it**. All shortcuts can be changed in the preferences.

## 📦 Installation

### Requirements

- 🐧 **GNOME Shell 51**, Wayland session
- 🔧 `make`, `node` + `npm` (to compile the TypeScript), `glib-compile-schemas` and `msgfmt` (gettext)
- 🐍 `python3` (only for `make pack`)

### From source

```bash
git clone --recurse-submodules git@github.com:augvic/grid-my-gnome.git
cd grid-my-gnome
make install
```

`make install` installs the npm development dependencies, compiles the TypeScript to JavaScript, compiles the settings schema and the translations, and copies the extension to `~/.local/share/gnome-shell/extensions/grid-my-gnome@augvic`.

On Wayland, GNOME Shell only discovers new extensions at login. **Log out and back in once**, then enable it:

```bash
make enable
```

### 🔄 Updating, disabling, removing

```bash
git pull && make install   # update (log out and back in to load the new code)
make disable               # turn it off right away, no logout needed
make uninstall             # remove the installed files
```

## 🚀 Usage

1. 🪟 **Open a window.** The grid grows around it: an empty row below and an empty column on the right appear.
2. ➡️ **Press `Ctrl` + `Alt` + `→`** to go to the empty workspace on the right and open something there — a new column appears again.
3. ⬇️ **Press `Ctrl` + `Alt` + `↓`** to start a new row below.
4. 📦 **Press `Ctrl` + `Super` + `Alt` + an arrow** to carry the focused window to the neighbor workspace; the view follows it.
5. 🔭 **Press `Super`** to see the grid in the overview, with the neighbors on every side; switch with the arrows, the wheel or a click.
6. 🧹 **Close or move away the windows of a row or column** and leave it: it disappears and the grid closes the gap.

Turning the extension off puts everything back the way it was: GNOME's dynamic workspaces, its own workspace shortcuts and its workspace layout.

## ⚙️ Configuration

Open the preferences by clicking the **top bar icon**, from the **Extensions** app, or with:

```bash
gnome-extensions prefs grid-my-gnome@augvic
```

| Section | Option | What it does |
| --- | --- | --- |
| — | ↩️ **Restore defaults** | Puts every setting back, shortcuts included |
| 🌍 Language | **Interface language** | System default, or one of the 7 languages; applies right away |
| 🧭 Grid | **Wrap around at the ends** | Past the last row or column you come back to the first one |
| 🎨 Appearance | **Show the grid indicator when switching** | Shows or hides the grid of dots |
| 🎨 Appearance | **Indicator position** | Right, left, top, bottom or center of the screen |
| ⌨️ Shortcuts | The 8 shortcuts | Click a row to record a new combination; Esc cancels, Backspace disables |

## 🔍 How it works

- 🧩 **The grid lives in Mutter.** The workspaces are laid out as a grid in GNOME's window manager, so the direction of every switch is two-dimensional.
- 🎞️ **The animation follows the axis.** GNOME Shell only slides workspaces along one axis, chosen from the layout. The same grid can be described "by columns" or "by rows", so before each switch the extension picks the description that makes GNOME slide along the axis you are moving on.
- 🌱 **Rows and columns, not single workspaces.** GNOME's dynamic workspaces add and remove one workspace at a time, which would break the grid, so they are turned off while the extension runs. The extension adds and removes whole rows and columns itself, and puts your previous settings back when it is turned off.
- ⌨️ **GNOME's own shortcuts drive the grid.** The extension's shortcuts are written into GNOME's workspace shortcuts, whose behavior it takes over. GNOME's previous combinations are saved and restored when it is turned off — even after a crash.
- 🔒 **The screen lock keeps the grid.** The extension stays on while the screen is locked, so locking never reshuffles your workspaces.
- 🛡️ **Private GNOME internals in one place.** Everything that reaches into GNOME Shell's private objects lives in `shell_internals/`, which checks the shape of what it finds: if a GNOME update renames something, that feature turns off with a warning in the log instead of breaking the shell.

## 🏗️ Architecture

The project follows the [Fractal Component Architecture](https://github.com/augvic/fractal-component-architecture) (FCA): the directory tree **is** the component tree. Every component is a folder with an `index.ts` entry point, the same rules apply at every depth, and the two composition roots (`extension.ts` for the shell, `prefs.ts` for the preferences window) are the only places that build and wire everything.

```text
grid-my-gnome/                    ← development level: build, tests, packaging
├── Makefile  package.json  tsconfig.json
├── icon.png                      ← source artwork of the project icon
├── tests/                        ← unit tests, run with gjs
├── fractal-component-architecture/   ← the architecture docs (git submodule)
└── grid_my_gnome/                ← the software itself
    ├── extension.ts              ← composition root (GNOME Shell process)
    ├── prefs.ts                  ← composition root (preferences, GTK process)
    ├── actions/                  ← one use case per folder: focus / carry the window, by direction, number or last
    ├── activities_dots/          ← only workspaces in use keep their dot in the Activities button
    ├── app_grid_layout/          ← centers the app grid, without the workspace strip on top
    ├── builtin_keybindings/      ← adapter: GNOME's workspace shortcuts → actions, in the grid
    ├── configuration/            ← typed snapshot of the settings
    ├── dynamic_grid/             ← rows and columns come and go: always one empty row and one empty column
    ├── gesture_router/           ← adapter: 3 fingers → workspaces (both axes), 4 fingers → overview
    ├── gnome_shortcuts/          ← writes the chosen combinations into GNOME's own shortcuts
    ├── icons/                    ← the top bar icon
    ├── logger/
    ├── mutter_preferences/       ← Mutter's live workspace preferences
    ├── overview_dash/            ← floats GNOME's dash over the grid with 32 px icons
    ├── overview_grid/            ← places the overview's workspaces as a grid, neighbors on every side
    │   └── cell_placer/          ← the grid's geometry, pure and unit-tested
    ├── overview_thumbnails/      ← hides the one-row thumbnail strip
    ├── panel_icon/               ← adapter: top bar icon that opens the preferences
    ├── po/                       ← translations
    ├── preferences/              ← preferences window
    │   ├── general_page/         ← its one page
    │   │   ├── defaults_reset/
    │   │   └── shortcuts_group/
    │   │       └── shortcut_capture/
    │   └── row_factory/
    ├── schemas/                  ← GSettings schema
    ├── shell_internals/          ← the only place touching GNOME Shell's private objects, shape-checked
    ├── switch_animation/         ← makes GNOME's slide follow the axis of each switch
    ├── switcher_popup/           ← the grid indicator
    ├── translator/               ← system language or the one picked in the preferences
    ├── workspace_layout/         ← the grid in Mutter, described along the axis being animated
    └── workspace_navigator/      ← domain: every operation on the grid
        └── index_resolver/       ← grid index rules, pure and unit-tested
```

Commits follow the FCA convention `<type>(<changed components>): <description>`, naming the components by their folder path, for example `fix(dynamic_grid): Kept the active column when removing empty ones.`

## 🌍 Translations

The preferences follow the **system language** through GNOME's gettext support; **Interface language** picks another one, applied instantly without touching the rest of GNOME. English is the source language and the fallback.

| Language | File |
| --- | --- |
| 🇬🇧 English | built in |
| 🇧🇷 Português (Brasil) | `grid_my_gnome/po/pt_BR.po` |
| 🇵🇹 Português (Portugal) | `grid_my_gnome/po/pt.po` |
| 🇪🇸 Español | `grid_my_gnome/po/es.po` |
| 🇫🇷 Français | `grid_my_gnome/po/fr.po` |
| 🇮🇹 Italiano | `grid_my_gnome/po/it.po` |
| 🇷🇺 Русский | `grid_my_gnome/po/ru.po` |

**Adding or fixing a language:**

```bash
make pot                                                                  # refresh the template from the code
msginit -i grid_my_gnome/po/grid-my-gnome.pot -l de -o grid_my_gnome/po/de.po   # a new language
# translate the msgstr lines, then:
make install
```

A new language also needs an entry in the language selector (`preferences/general_page/`) and in the `language` key of the settings schema. After changing texts in the code, `make po` adds the new ones (untranslated) to every language file.

## 🛠️ Development

```bash
npm install        # TypeScript + GNOME type definitions (@girs)
make typecheck     # tsc --noEmit, strict mode
make build         # compiles to build/grid_my_gnome
make test          # builds, then runs the unit tests with gjs
make install       # builds and installs into your user extensions
make pack          # zip in dist/, ready to share
make nested        # installs, then opens a nested GNOME Shell window to try it
make logs          # follows the extension's messages in the journal
make pot           # extracts the translatable texts into po/grid-my-gnome.pot
make po            # updates every translation with new texts
make clean         # removes build/ and dist/
```

🧪 **Unit tests** (`tests/run.js`, run with `gjs`) cover the parts that need no running shell: the grid's index rules (neighbors on both axes, wrapping, numbered workspaces), the overview's geometry, and the dynamic grid itself — adding a row and a column, removing empty ones in between, and every workspace keeping its place — against a stand-in for Mutter's workspace manager.

## ⚠️ Known limitations

- 🖥️ **Monitors switch together.** GNOME has no independent workspaces per monitor; with "workspaces on primary display only", secondary monitors stay static.
- 🖐️ **No swiping inside the overview.** GNOME's overview swipe only knows one axis; there, use the arrows, the wheel or a click.
- 🔀 **First activation reshapes the workspaces.** The workspaces you already have are laid out in the grid in their current order; from then on, each keeps its place.
- 🧩 **Only GNOME Shell 51** is supported for now.

## 🙏 Credits

- 🏗️ Built on the [Fractal Component Architecture](https://github.com/augvic/fractal-component-architecture) by Augusto Viceli.
- 🧰 Type definitions from [ts-for-gir / @girs](https://github.com/gjsify/ts-for-gir).
- 🐾 Sister project: [Tiling My GNOME](https://github.com/augvic/tiling-my-gnome).

## 📄 License

[MIT](LICENSE) © 2026 Augusto Viceli
