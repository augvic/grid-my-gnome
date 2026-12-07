export const POPUP_POSITIONS = ['right', 'left', 'top', 'bottom', 'center'] as const;
export type PopupPosition = (typeof POPUP_POSITIONS)[number];

/** A snapshot of every setting the shell side needs, read once per change. */
export interface GridConfiguration {
    readonly wrapAround: boolean;
    readonly showSwitcherPopup: boolean;
    readonly switcherPopupPosition: PopupPosition;
}

/** The subset of Gio.Settings this component reads (abstract contract, §8). */
export interface SettingsSource {
    get_boolean(key: string): boolean;
    get_string(key: string): string;
    connect(signal: 'changed', callback: (source: SettingsSource, key: string) => void): number;
    disconnect(id: number): void;
}

export type ConfigurationListener = (configuration: GridConfiguration, key: string) => void;

/**
 * Configuration — owns the extension's settings: reads them into a typed
 * snapshot, re-reads on every change and tells listeners what changed.
 */
export class Configuration {
    private snapshot: GridConfiguration;
    private readonly listeners: ConfigurationListener[] = [];
    private readonly changedId: number;

    constructor(private readonly settings: SettingsSource) {
        this.snapshot = this.read();
        this.changedId = this.settings.connect('changed', (_source, key) => {
            this.snapshot = this.read();
            for (const listener of this.listeners)
                listener(this.snapshot, key);
        });
    }

    get current(): GridConfiguration {
        return this.snapshot;
    }

    onChanged(listener: ConfigurationListener): void {
        this.listeners.push(listener);
    }

    destroy(): void {
        this.settings.disconnect(this.changedId);
        this.listeners.length = 0;
    }

    private read(): GridConfiguration {
        const s = this.settings;
        return {
            wrapAround: s.get_boolean('wrap-around'),
            showSwitcherPopup: s.get_boolean('show-switcher-popup'),
            switcherPopupPosition: this.choice(s.get_string('switcher-popup-position'), POPUP_POSITIONS, 'right'),
        };
    }

    private choice<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
        return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
    }
}
