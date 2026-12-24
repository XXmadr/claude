import { createFileStorage, waitForHydration } from "@api/storage";
import { omit, omitBy } from "es-toolkit";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { ThemeInfo } from ".";
import type { EffectDefinition } from "./effects/options";
import type { ThemeManifest } from "./types";

/** The user's changes to a theme */
export interface ThemeConfig {
    /** Name of the variant, unset for the theme's own colors */
    variant?: string;
    effect?: EffectDefinition;
    /** Whether to use the theme's own icons, on by default */
    icons?: boolean;
}

interface ThemeConfigStore {
    configs: Record<string, ThemeConfig>;
    setConfig: (id: string, config: ThemeConfig) => void;
    removeConfig: (id: string) => void;
    _hasHydrated: boolean;
    setHasHydrated: (state: boolean) => void;
}

export const useThemeConfigs = create<ThemeConfigStore>()(
    persist(
        set => ({
            configs: {},
            _hasHydrated: false,
            setConfig: (id, config) => set(state => ({ configs: { ...state.configs, [id]: config } })),
            removeConfig: id => set(state => ({ configs: omit(state.configs, [id]) })),
            setHasHydrated: state => set({ _hasHydrated: state }),
        }),
        {
            name: "theme-configs",
            storage: createJSONStorage(() => createFileStorage("themes/configs.json")),
            partialize: ({ configs }) => ({ configs }) as ThemeConfigStore,
            onRehydrateStorage: () => state => state?.setHasHydrated(true),
        }
    )
);

export const waitForThemeConfigsHydration = () => waitForHydration(useThemeConfigs);

export function isThemeConfigurable({ data }: ThemeInfo) {
    return data.spec === 2 && Boolean(data.variants?.length || data.effect || data.icons);
}

/**
 * Applies a config on top of a theme, without modifying the theme
 */
export function resolveTheme(theme: ThemeInfo, config = useThemeConfigs.getState().configs[theme.id]): ThemeManifest {
    const { data } = theme;
    if (!isThemeConfigurable(theme)) return data;

    const variant = data.variants?.find(v => v.name === config?.variant);

    return {
        ...omit(data, ["variants"]),
        semanticColors: { ...data.semanticColors, ...variant?.semanticColors },
        rawColors: { ...data.rawColors, ...variant?.rawColors },
        background: variant?.background ?? data.background,
        icons: config?.icons === false ? undefined : data.icons,
        // Only themes which have an effect can have it configured
        effect: data.effect && { ...data.effect, ...variant?.effect, ...omitBy(config?.effect ?? {}, value => value === undefined) },
    };
}
