import patchChatBackground from "./patches/background";
import patchChannelScreen from "./patches/channelScreen";
import patchDefinitionAndResolver from "./patches/resolver";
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
        patchChannelScreen()
    ];

    return () => patches.forEach(p => p());
}
