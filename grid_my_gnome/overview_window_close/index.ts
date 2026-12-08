import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import type Meta from 'gi://Meta';
import St from 'gi://St';

import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ControlsState } from 'resource:///org/gnome/shell/ui/overviewControls.js';

import type { ShellInternals, WindowPreviewInternals, WorkspaceCloseInternals } from '../shell_internals/index.js';

const FADE_MS = 150;
const CLOSE_RESPONSE_MS = 180;

/** Animates window closing and starts the reflow as soon as a closed or dragged preview is removed. */
export class OverviewWindowClose {
    private readonly fading = new WeakSet<WindowPreviewInternals>();

    constructor(private readonly internals: ShellInternals, private readonly injections: InjectionManager) {}

    apply(): void {
        const previewPrototype = this.internals.windowPreviewPrototype();
        const workspacePrototype = this.internals.workspaceClosePrototype();
        if (!previewPrototype || !workspacePrototype)
            return;

        const self = this;
        this.injections.overrideMethod(previewPrototype, '_deleteAll', original => function (this: WindowPreviewInternals): void {
            if (self.fading.has(this))
                return;
            if (!self.inWindowPicker(this._workspace) || !this.mapped || !St.Settings.get().enable_animations) {
                original.call(this);
                return;
            }

            self.fadeAndClose(this, () => original.call(this));
        });

        this.injections.overrideMethod(workspacePrototype, '_doRemoveWindow', original => function (
            this: WorkspaceCloseInternals, window: Meta.Window,
        ): void {
            const preview = this._windows.find(item => item.metaWindow === window);
            // Removing the source preview can also end its drag, so read its state first.
            const reflowImmediately = preview && (preview.inDrag || preview._closeRequested || self.fading.has(preview));
            const oldTimeout = this._layoutFrozenId;

            original.call(this, window);

            if (reflowImmediately && self.inWindowPicker(this) && this._layoutFrozenId > 0 && this._layoutFrozenId !== oldTimeout) {
                GLib.source_remove(this._layoutFrozenId);
                this._layoutFrozenId = 0;
                this._container.layout_manager.layout_frozen = false;
            }
        });
    }

    restore(): void {
        this.injections.clear();
    }

    private fadeAndClose(preview: WindowPreviewInternals, close: () => void): void {
        this.fading.add(preview);
        // A second close can interrupt the recovery from a slow or cancelled request.
        preview.remove_transition('opacity');
        preview.opacity = 255;
        preview.ease({
            opacity: 0,
            duration: FADE_MS,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onStopped: finished => {
                try {
                    if (preview._destroyed)
                        return;
                    close();
                    if (preview._destroyed)
                        return;
                    if (!finished) {
                        preview.opacity = 255;
                        return;
                    }
                    // A client can take time to close or ask for confirmation.
                    preview.ease({ opacity: 255, delay: CLOSE_RESPONSE_MS, duration: FADE_MS });
                } finally {
                    this.fading.delete(preview);
                }
            },
        });
    }

    private inWindowPicker(workspace: WorkspaceCloseInternals): boolean {
        return Main.overview.visible && !Main.overview.animationInProgress &&
            workspace._overviewAdjustment.value === ControlsState.WINDOW_PICKER;
    }
}
