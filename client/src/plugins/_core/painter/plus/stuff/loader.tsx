import { UserStore } from "@metro/common/stores";
import { getCurrentTheme } from "@plugins/_core/painter/themes";
import { resolveTheme } from "@plugins/_core/painter/themes/config";
import { useColorsPref } from "@plugins/_core/painter/themes/preferences";

import { InactiveReason } from "..";
import patchIcons from "../patches/icons";
import patchMentionLineColors from "../patches/mentionLineColor";
import type { IconpackConfig,IconpackData } from "../types";
import { state, updateState } from "./active";
import constants from "./constants";
import getIconpackData, { type FetchedIconpackData } from "./iconpackDataGetter";
import { getThemeIconpack, type ThemeIcons } from "./themeIcons";
import { cFetch } from "./util";

export const patches: (() => void)[] = [];

let currentRun = 0;

async function initThemeIcons(icons: ThemeIcons, run: number) {
    try {
        const { iconpack, tree } = await getThemeIconpack(icons);
        // Another theme or setting was picked while the list was loading
        if (run !== currentRun) return;

        state.iconpack.iconpack = iconpack;
        state.active = true;
        patchIcons({}, tree, { biggerStatus: false });
    } catch {
        if (run !== currentRun) return;
        state.inactive.push(InactiveReason.NoIconpackFiles);
    }

    state.loading = false;
    updateState();
}

export default async function initPlus() {
    const run = ++currentRun;

    for (const x of patches) {
        x();
    }
    patches.length = 0;

    state.loading = true;
    state.active = false;
    state.iconpack = {
        iconpack: undefined,
        list: [],
        hashes: {},
    };
    state.patches = [];
    state.inactive = [];
    updateState();

    const theme = getCurrentTheme();
    const themeIcons = theme && resolveTheme(theme).icons;
    if (themeIcons) {
        if (useColorsPref.getState().iconsEnabled) return initThemeIcons(themeIcons, run);

        state.loading = false;
        updateState();
        return;
    }

    try {
        state.iconpack = {
            iconpack: undefined,
            list: await cFetch<IconpackData>(
                constants.iconpacks.list,
                undefined,
                "json",
            ).then(res => res.list),
            hashes: await cFetch(constants.iconpacks.hashes, undefined, "json"),
        };
    } catch {
        if (
            !state.iconpack.list.length
|| !Object.keys(state.iconpack.hashes).length
        ) {
            state.loading = false;
            state.inactive.push(InactiveReason.NoIconpacksList);
            updateState();
            return;
        }
    }

    if (run !== currentRun) return;

    const selectedTheme = getCurrentTheme();

    if (!selectedTheme) {
        state.loading = false;
        state.inactive.push(InactiveReason.NoTheme);
        updateState();
        return;
    }

    const plusData = (selectedTheme.data as any)?.plus;
    if (!plusData) {
        state.loading = false;
        state.inactive.push(InactiveReason.ThemesPlusUnsupported);
        updateState();
        return;
    }

    const useIconpack = plusData.iconpack;
    const isCustomIconpack = false;

    const user = UserStore.getCurrentUser();
    state.iconpack.iconpack = state.iconpack.list.find(x => useIconpack === x.id);

    let iconpackConfig: IconpackConfig = {
        biggerStatus: false,
    };
    let tree: string[] = [];

    if (!isCustomIconpack && state.iconpack.iconpack) {
        let dt: FetchedIconpackData;
        try {
            dt = await getIconpackData(
                state.iconpack.iconpack.id,
                state.iconpack.iconpack.config,
            );
        } catch {
            dt = { config: null, tree: null };
        }

        if (dt.tree === null) {
            state.loading = false;
            if (dt.config === null) {
                state.inactive.push(InactiveReason.NoIconpackConfig);
            }
            if (dt.tree === null) {
                state.inactive.push(InactiveReason.NoIconpackFiles);
            }
            updateState();
            return;
        }

        if (run !== currentRun) return;

        tree = dt.tree;
        if (dt.config) iconpackConfig = dt.config;
    }

    state.active = true;
    state.loading = false;

    patchIcons(plusData, tree, iconpackConfig);
    patchMentionLineColors(plusData);

    updateState();
}
