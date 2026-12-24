import { waitForHydration } from "@api/storage";

import { useCacheStore } from "../stores/CacheStore";
import type { Iconpack } from "../types";
import { cFetch } from "./util";

/** Icons which a theme brings itself */
export interface ThemeIcons {
    name: string;
    /** Folder with the icons at Discord's own asset paths, and a files.txt which lists them */
    url: string;
}

export interface ThemeIconpack {
    iconpack: Pick<Iconpack, "id" | "name" | "suffix" | "load">;
    tree: string[];
}

/**
 * Loads the list of a theme's icons. The last known list is used right away if there is one,
 * so that the icons also show up while offline, and gets refreshed for the next start.
 */
export async function getThemeIconpack({ name, url }: ThemeIcons): Promise<ThemeIconpack> {
    const load = url.endsWith("/") ? url : `${url}/`;
    const refresh = async () => {
        const text = await cFetch(`${load}files.txt`);
        const files = text.split("\n").map(x => x.trim()).filter(Boolean);
        if (!files.length) throw new Error(`No icons in ${load}`);
        useCacheStore.getState().setIconpack(load, files);
        return files;
    };

    await waitForHydration(useCacheStore);
    const cached = useCacheStore.getState().iconpacks[load];
    if (Array.isArray(cached)) refresh().catch(() => { });

    return {
        iconpack: { id: load, name, suffix: "", load },
        tree: Array.isArray(cached) ? cached : await refresh(),
    };
}
