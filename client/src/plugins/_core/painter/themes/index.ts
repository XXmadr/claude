import { writeFile } from "@api/native/fs";
import { getStoredTheme, getThemeFilePath, isPyonLoader } from "@api/native/loader";
import { useSettings } from "@api/settings";
import { createFileStorage } from "@api/storage";
import { safeFetch } from "@lib/utils";
import { FluxDispatcher } from "@metro/common";
import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage,persist } from "zustand/middleware";

import initPlus from "../plus/stuff/loader";
import initColors from "./colors";
import { isThemeConfigurable, resolveTheme, ThemeConfig, useThemeConfigs, waitForThemeConfigsHydration } from "./config";
import { normalizeEffect, useActiveEffect } from "./effects/options";
import { applyAndroidAlphaKeys, normalizeToHex, parseColorManifest } from "./parser";
import { waitForColorsPrefHydration } from "./preferences";
import { ThemeManifest, ThemeVariant } from "./types";
import { updateColor } from "./updater";

export interface ThemeInfo {
    id: string;
    selected: boolean;
    data: ThemeManifest;
}

interface ThemesStore {
    themes: Record<string, ThemeInfo>;
    setTheme: (id: string, theme: ThemeInfo) => void;
    removeTheme: (id: string) => Promise<boolean>;
    selectTheme: (id: string | null, write?: boolean) => Promise<void>;
    fetchTheme: (url: string, selected?: boolean) => Promise<void>;
    hotFetchTheme: (url: string, selected?: boolean) => Promise<void>;
    installTheme: (url: string) => Promise<void>;
    updateThemes: () => Promise<void>;
    _hasHydrated: boolean;
    setHasHydrated: (state: boolean) => void;
}

// Themes added from pasted JSON have no source URL, so they get an id with this prefix instead
const LOCAL_THEME_PREFIX = "local:";

export function isLocalTheme(id: string) {
    return id.startsWith(LOCAL_THEME_PREFIX);
}

/**
 * @internal
 */
export async function writeThemeToNative(theme: ThemeInfo | {}) {
    if (typeof theme !== "object") throw new Error("Theme must be an object");
    if ("data" in theme) theme = { ...theme, data: resolveTheme(theme) };

    const themePath = getThemeFilePath() || "theme.json";
    await writeFile(themePath, JSON.stringify(theme));
}

// Process colors for some compatiblity with native side
function processColors(data: ThemeManifest | ThemeVariant) {
    if (data.semanticColors) {
        const { semanticColors } = data;

        for (const key in semanticColors) {
            for (const index in semanticColors[key]) {
                semanticColors[key][index] &&= normalizeToHex(semanticColors[key][index] as string) || false;
            }
        }
    }

    if (data.rawColors) {
        const { rawColors } = data;

        for (const key in rawColors) {
            const normalized = normalizeToHex(rawColors[key]);
            if (normalized) data.rawColors[key] = normalized;
        }

        if (Platform.OS === "android") applyAndroidAlphaKeys(rawColors);
    }
}

function processData(data: ThemeManifest) {
    processColors(data);

    if (data.icons != null && (typeof data.icons.name !== "string" || typeof data.icons.url !== "string")) {
        throw new Error("The theme has an invalid icon pack");
    }

    if (data.variants != null) {
        if (!Array.isArray(data.variants) || data.variants.some(v => typeof v?.name !== "string" || !v.name)) {
            throw new Error("The theme has an invalid variants list");
        }
        data.variants.forEach(processColors);
    }

    if ((data.spec as any) == null) {
        if (!("theme_color_map" in data)) {
            (data as any).spec = 2;
        }
    }

    return data;
}

function validateTheme(themeJSON: any): boolean {
    if (typeof themeJSON !== "object" || themeJSON === null) return false;

    if (themeJSON.spec === 3 && !themeJSON.main) return false;

    if (themeJSON.spec === 2) return true;

    if (themeJSON.theme_color_map) return true;

    return themeJSON.spec === 2 || themeJSON.spec === 3;
}

export const useThemes = create<ThemesStore>()(
    persist(
        (set, get) => ({
            themes: {},
            _hasHydrated: false,
            setTheme: (id: string, theme: ThemeInfo) => {
                set(state => ({
                    themes: {
                        ...state.themes,
                        [id]: theme
                    }
                }));
            },
            removeTheme: async (id: string) => {
                const theme = get().themes[id];
                if (theme?.selected) await get().selectTheme(null);

                set(state => {
                    const newThemes = { ...state.themes };
                    delete newThemes[id];
                    return { themes: newThemes };
                });
                useThemeConfigs.getState().removeConfig(id);

                return theme?.selected ?? false;
            },
            selectTheme: async (id: string | null, write = true) => {
                const { themes } = get();
                const theme = id ? themes[id] : null;

                set(state => {
                    const newThemes = { ...state.themes };
                    Object.keys(newThemes).forEach(k => {
                        newThemes[k] = {
                            ...newThemes[k],
                            selected: newThemes[k].id === id
                        };
                    });
                    return { themes: newThemes };
                });

                if (theme == null && write) {
                    updateColor(null, { update: true }, { noCustomIcons: false });
                    return await writeThemeToNative({});
                } else if (theme) {
                    updateColor(resolveTheme(theme), { update: true }, { noCustomIcons: false });
                    return await writeThemeToNative(theme);
                }
            },
            fetchTheme: async (url: string, selected = false) => {
                let themeJSON: any;

                try {
                    themeJSON = await (await safeFetch(url, { cache: "no-store" })).json();
                } catch {
                    throw new Error(`Failed to fetch theme at ${url}`);
                }

                if (!validateTheme(themeJSON)) throw new Error(`Invalid theme at ${url}`);

                const themeInfo: ThemeInfo = {
                    id: url,
                    selected: selected,
                    data: processData(themeJSON),
                };

                get().setTheme(url, themeInfo);

                if (selected) {
                    writeThemeToNative(themeInfo);
                    updateColor(resolveTheme(themeInfo), { update: true }, { noCustomIcons: false });
                }
            },
            hotFetchTheme: async (url: string, selected = false) => {
                let themeJSON: any;

                try {
                    themeJSON = await (await safeFetch(url, { cache: "no-store" })).json();
                } catch {
                    throw new Error(`Failed to fetch theme at ${url}`);
                }

                if (!validateTheme(themeJSON)) throw new Error(`Invalid theme at ${url}`);

                const themeInfo: ThemeInfo = {
                    id: url,
                    selected: selected,
                    data: processData(themeJSON),
                };

                get().setTheme(url, themeInfo);

                if (selected) {
                    writeThemeToNative(themeInfo);
                    updateColor(resolveTheme(themeInfo), { update: true }, { noCustomIcons: true });
                }
            },
            installTheme: async (url: string) => {
                const { themes } = get();
                if (typeof url !== "string" || url in themes) throw new Error("Theme already installed");
                await get().fetchTheme(url);
            },
            updateThemes: async () => {
                const currentTheme = getCurrentTheme();
                const { themes } = get();
                await Promise.allSettled(
                    Object.keys(themes).filter(id => !isLocalTheme(id)).map(id => get().fetchTheme(id, currentTheme?.id === id))
                );
            },
            setHasHydrated: (state: boolean) => set({ _hasHydrated: state }),
        }),
        {
            name: "rain-themes",
            storage: createJSONStorage(() => createFileStorage("RAIN_THEMES")),
            onRehydrateStorage: () => state => {
                state?.setHasHydrated(true);
            }
        }
    )
);

export const themes = new Proxy({} as Record<string, ThemeInfo>, {
    get(target, prop: string) {
        return useThemes.getState().themes[prop];
    },
    set(target, prop: string, value: ThemeInfo) {
        useThemes.getState().setTheme(prop, value);
        return true;
    },
    deleteProperty(target, prop: string) {
        useThemes.getState().removeTheme(prop);
        return true;
    },
    has(target, prop: string) {
        return prop in useThemes.getState().themes;
    },
    ownKeys(target) {
        return Object.keys(useThemes.getState().themes);
    },
    getOwnPropertyDescriptor(target, prop) {
        const { themes } = useThemes.getState();
        if (prop in themes) {
            return {
                enumerable: true,
                configurable: true,
            };
        }
    }
});

export async function fetchTheme(url: string, selected = false) {
    return useThemes.getState().fetchTheme(url, selected);
}

export async function installTheme(url: string) {
    FluxDispatcher.dispatch({ type: "RAIN_SETTING_UPDATED" });
    return useThemes.getState().installTheme(url);
}

/**
 * Installs a theme from its JSON text. Pasting a theme with the same name and authors replaces the previous one.
 */
export async function installThemeFromJson(text: string) {
    let themeJSON: any;

    try {
        // Files may start with a byte order mark, which trim() removes
        themeJSON = JSON.parse(text.trim());
    } catch {
        throw new Error("This is not valid JSON");
    }

    if (!validateTheme(themeJSON)) throw new Error("This JSON is not a supported theme");

    const display = themeJSON.spec === 3 ? themeJSON.display : themeJSON;
    if (typeof display?.name !== "string" || !display.name.trim()) throw new Error("The theme has no name");

    const { name, authors } = display;
    if (authors != null && !(Array.isArray(authors) && authors.every(a => typeof a?.name === "string"))) {
        throw new Error("The theme has an invalid authors list");
    }

    let data: ThemeManifest;
    try {
        data = processData(themeJSON);
        // Surface broken colors now rather than when the theme gets applied
        for (const variant of [undefined, ...data.variants ?? []]) {
            parseColorManifest(resolveTheme({ id: "", selected: false, data }, { variant: variant?.name }));
        }
    } catch {
        throw new Error("The theme has invalid colors");
    }

    const id = LOCAL_THEME_PREFIX + JSON.stringify([name, ...(authors ?? []).map((a: { name: string }) => a.name)]);
    const { themes, setTheme, selectTheme } = useThemes.getState();
    const selected = themes[id]?.selected ?? false;

    FluxDispatcher.dispatch({ type: "RAIN_SETTING_UPDATED" });
    setTheme(id, { id, selected, data });
    if (selected) await selectTheme(id);
}

export async function installThemeFromInput(input: string) {
    const text = input.trim();
    return text.startsWith("{") ? installThemeFromJson(text) : installTheme(text);
}

/**
 * Changes the variant or effect of a theme, and applies it if the theme is in use
 */
export async function configureTheme(id: string, config: ThemeConfig) {
    const { configs, setConfig } = useThemeConfigs.getState();
    const variantChanged = configs[id]?.variant !== config.variant;
    const iconsChanged = (configs[id]?.icons ?? false) !== (config.icons ?? false);
    setConfig(id, config);

    const theme = useThemes.getState().themes[id];
    if (!theme?.selected) return;

    const data = resolveTheme(theme);
    if (variantChanged) {
        updateColor(data, { update: true }, { noCustomIcons: true });
        await writeThemeToNative(theme);
    } else {
        useActiveEffect.setState({ effect: normalizeEffect(data.effect) });
    }
    if (iconsChanged) await initPlus();
}

export async function selectTheme(theme: ThemeInfo | null, write = true) {
    FluxDispatcher.dispatch({ type: "RAIN_SETTING_UPDATED" });
    return useThemes.getState().selectTheme(theme?.id ?? null, write);
}

export async function removeTheme(id: string) {
    FluxDispatcher.dispatch({ type: "RAIN_SETTING_UPDATED" });
    return useThemes.getState().removeTheme(id);
}

export async function updateThemes() {
    FluxDispatcher.dispatch({ type: "RAIN_SETTING_UPDATED" });
    return useThemes.getState().updateThemes();
}

export function getCurrentTheme() {
    return Object.values(useThemes.getState().themes).find(t => t.selected) ?? null;
}

/**
 * @internal
 */
export function getThemeFromLoader(): ThemeInfo | null {
    return getStoredTheme();
}

export async function waitForThemesHydration(): Promise<void> {
    return new Promise(resolve => {
        if (useThemes.getState()._hasHydrated) {
            resolve();
            return;
        }

        const unsubscribe = useThemes.subscribe(
            state => {
                if (state._hasHydrated) {
                    unsubscribe();
                    resolve();
                }
            }
        );

        setTimeout(() => {
            unsubscribe();
            resolve();
        }, 5000);
    });
}

/**
 * @internal
 */
export async function initThemes() {
    const settings = useSettings.getState();
    if (settings.safeMode) return;

    try {
        if (isPyonLoader()) {
            writeFile("../vendetta_theme.json", "null");
        }

        await waitForColorsPrefHydration();
        await waitForThemesHydration();
        await waitForThemeConfigsHydration();
        await getCurrentTheme();

        const currentTheme = getCurrentTheme();
        initColors(currentTheme && resolveTheme(currentTheme));

        if (currentTheme) {
            updateColor(resolveTheme(currentTheme), { update: true }, { noCustomIcons: false });
        }

        updateThemes().catch(e => console.error("Failed to update themes", e));

    } catch (e) {
        console.error("Failed to initialize themes", e);
    }
}

export { getStoredTheme, isThemeConfigurable, resolveTheme };
