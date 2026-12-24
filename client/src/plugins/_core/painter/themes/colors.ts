import patchChatBackground from "./patches/background";
import patchChannelScreen from "./patches/channelScreen";
import patchPanels from "./patches/panels";
import patchDefinitionAndResolver from "./patches/resolver";
import patchScreens from "./patches/screens";
import patchStorage from "./patches/storage";
import { ColorManifest } from "./types";
import { updateColor } from "./updater";

/** @internal */
export default function initColors(manifest: ColorManifest | null) {
    if (manifest) updateColor(manifest, { update: false }, { noCustomIcons: false });

    const patches = [
        patchStorage(),
        patchDefinitionAndResolver(),
        patchChatBackground(),
        patchChannelScreen(),
        patchPanels(),
        patchScreens()
    ];

    return () => patches.forEach(p => p());
}
