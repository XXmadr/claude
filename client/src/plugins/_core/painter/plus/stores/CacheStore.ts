import { createFileStorage } from "@api/storage";
import { create } from "zustand";
import { createJSONStorage,persist } from "zustand/middleware";

interface CacheStore {
iconpacks: Record<string, any>;
setIconpack: (id: string, data: any) => void;
_hasHydrated: boolean;
setHasHydrated: (state: boolean) => void;
}

export const useCacheStore = create<CacheStore>()(
    persist(
        set => ({
            iconpacks: {},
            _hasHydrated: false,
            setHasHydrated: state => set({ _hasHydrated: state }),
            setIconpack: (id, data) =>
                set(state => ({
                    iconpacks: { ...state.iconpacks, [id]: data },
                })),
        }),
        {
            name: "themes-plus-cache",
            storage: createJSONStorage(() => createFileStorage("plugins/themes-plus-cache.json")),
            partialize: ({ iconpacks }) => ({ iconpacks }) as CacheStore,
            onRehydrateStorage: initial => () => initial.setHasHydrated(true),
        },
    ),
);
