import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';

import type { Logger } from '../logger/index.js';
import type { ShellInternals, ThumbnailsBoxInternals } from '../shell_internals/index.js';

/**
 * OverviewThumbnails — hides the overview's horizontal strip of workspace
 * thumbnails: the overview already shows the grid, with the neighbors on
 * every side of the current workspace, and a one-row strip on top would
 * contradict it.
 */
export class OverviewThumbnails {
    private box: ThumbnailsBoxInternals | null = null;

    constructor(
        private readonly internals: ShellInternals,
        private readonly injections: InjectionManager,
        private readonly logger: Logger,
    ) {}

    restore(): void {
        if (!this.box)
            return;
        this.injections.clear();
        this.box._updateShouldShow();
        this.box = null;
    }

    hide(): void {
        if (this.box)
            return;
        const box = this.internals.thumbnailsBox();
        if (!box) {
            this.logger.warn('Overview thumbnails not found: they stay visible');
            return;
        }
        const prototype = Object.getPrototypeOf(box) as ThumbnailsBoxInternals;
        this.injections.overrideMethod(prototype, '_updateShouldShow', () => function (this: ThumbnailsBoxInternals): void {
            if (!this._shouldShow)
                return;
            this._shouldShow = false;
            this.notify('should-show');
        });
        this.box = box;
        box._updateShouldShow();
    }
}
