import chroma from "chroma-js";
import { create } from "zustand";

export interface RainEffectOptions {
    type: "rain";
    enabled: boolean;
    color: string;
    /** Approximate number of drops on screen */
    amount: number;
    /** Percentage of the normal speed */
    speed: number;
    /** Drop length in dp */
    length: number;
    /** Drop width in dp */
    thickness: number;
    /** Angle in degrees */
    slant: number;
    /** Percentage */
    opacity: number;
    /** How much the wind changes the angle, as a percentage */
    wind: number;
    /** How many strands run down from the top, 0 to turn them off */
    drips: number;
    /** How many drops run down the glass, 0 to turn them off */
    droplets: number;
    /** Percentage of the normal size */
    dropletSize: number;
    /** Strength of the light and pearly colors of the drops, as a percentage */
    dropletGlow: number;
}

/** What themes and user settings may provide, everything is optional and unchecked */
export type EffectDefinition = Partial<Record<keyof RainEffectOptions, unknown>>;

export const RAIN_LIMITS = {
    amount: { min: 0, max: 150, default: 75 },
    speed: { min: 10, max: 200, default: 100 },
    length: { min: 10, max: 120, default: 60 },
    thickness: { min: 1, max: 5, default: 1 },
    slant: { min: -30, max: 30, default: 8 },
    opacity: { min: 5, max: 100, default: 55 },
    wind: { min: 0, max: 100, default: 20 },
    drips: { min: 0, max: 100, default: 0 },
    droplets: { min: 0, max: 100, default: 0 },
    dropletSize: { min: 50, max: 200, default: 100 },
    dropletGlow: { min: 0, max: 100, default: 0 },
};

export type RainNumberOption = keyof typeof RAIN_LIMITS;

const DEFAULT_COLOR = "#a5d8f0";

/**
 * Turns an effect definition into complete and safe options
 * @returns null if there is no effect, or if this version doesn't know it
 */
export function normalizeEffect(definition: EffectDefinition | null | undefined): RainEffectOptions | null {
    if (definition?.type !== "rain") return null;

    const number = (key: RainNumberOption) => {
        const { min, max, default: fallback } = RAIN_LIMITS[key];
        const value = definition[key];
        return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
    };

    return {
        type: "rain",
        enabled: definition.enabled !== false,
        color: typeof definition.color === "string" && chroma.valid(definition.color)
            ? chroma(definition.color).hex()
            : DEFAULT_COLOR,
        amount: number("amount"),
        speed: number("speed"),
        length: number("length"),
        thickness: number("thickness"),
        slant: number("slant"),
        opacity: number("opacity"),
        wind: number("wind"),
        drips: number("drips"),
        droplets: number("droplets"),
        dropletSize: number("dropletSize"),
        dropletGlow: number("dropletGlow"),
    };
}

/** The effect of the applied theme. Kept in a store so that changing it doesn't need the whole app to re-render */
export const useActiveEffect = create<{ effect: RainEffectOptions | null }>()(() => ({ effect: null }));
