/** Duration of the wind pattern in milliseconds, after which it repeats */
export const WIND_PERIOD = 72000;

const SAMPLES = 144;
/** Change of the angle in degrees, at full strength */
const MAX_ANGLE = 16;

/** Slow changes of direction with a few gusts in between, from -1 to 1 */
function windAt(progress: number) {
    const wave = (cycles: number, phase: number) => Math.sin((progress * cycles + phase) * Math.PI * 2);
    const breeze = 0.3 * wave(2, 0.1) + 0.2 * wave(5, 0.45) + 0.08 * wave(11, 0.7);
    const gust = 0.6 * Math.max(0, wave(3, 0.3)) ** 5 - 0.45 * Math.max(0, wave(4, 0.85)) ** 7;
    return Math.max(-1, Math.min(1, breeze + gust));
}

/**
 * Evenly spaced angles in degrees for one period, the last one is the same as the first.
 * Everything that is moved by the wind reads them by the current time, so that it moves together.
 */
export function getWindAngles(slant: number, strength: number) {
    return Array.from({ length: SAMPLES + 1 }, (_, i) => slant + windAt(i / SAMPLES) * MAX_ANGLE * strength / 100);
}
