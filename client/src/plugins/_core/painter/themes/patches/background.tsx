import { findInReactTree } from "@lib/utils";
import { logger } from "@lib/utils/logger";
import { findByFilePathLazy } from "@metro";
import { useColorsPref } from "@plugins/_core/painter/themes/preferences";
import { _colorRef } from "@plugins/_core/painter/themes/updater";
import chroma from "chroma-js";
import { createContext, useContext } from "react";
import { Image, ImageBackground, StyleSheet, View } from "react-native";

import { useActiveEffect } from "../effects/options";
import RainEffect from "../effects/RainEffect";
import { safeAfter } from "./safeAfter";

const Messages = findByFilePathLazy("modules/messages/native/Messages.tsx", true);

function ThemeBackground({ children }: { children: React.ReactNode; }) {
    const customBackground = useColorsPref(state => state.customBackground);

    if (!_colorRef.current
        || customBackground === "hidden"
        || !_colorRef.current.background?.url
        || _colorRef.current.background?.blur && (typeof _colorRef.current.background?.blur !== "number")
    ) {
        return children;
    }

    return <ImageBackground
        style={{ flex: 1, height: "100%" }}
        source={{ uri: _colorRef.current.background?.url }}
        blurRadius={_colorRef.current.background?.blur}
    >
        {children}
    </ImageBackground>;
}

/** Whether a screen already draws the backdrop behind the chat, see channelScreen.tsx */
export const BackdropContext = createContext(false);

/** The wallpaper and the effect, on top of the given color. The effect isn't drawn while inactive. */
export function Backdrop({ color, active = true }: { color: string; active?: boolean; }) {
    const customBackground = useColorsPref(state => state.customBackground);
    const effect = useActiveEffect(state => state.effect);
    const background = customBackground === "hidden" ? undefined : _colorRef.current?.background;

    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }]}>
        {background?.url && <>
            <Image
                style={StyleSheet.absoluteFill}
                source={{ uri: background.url }}
                blurRadius={typeof background.blur === "number" ? background.blur : undefined}
            />
            <View
                style={[StyleSheet.absoluteFill, { backgroundColor: chroma(color).alpha(1 - (background.opacity ?? 1)).hex() }]}
            />
        </>}
        {effect && active && <RainEffect options={effect} image={background?.url} />}
    </View>;
}

/**
 * Draws the chat's background itself, so the effect can go between it and the messages.
 * Used even while the effect is turned off, as swapping the wrapper would remount the chat.
 */
function EffectBackground({ color, children }: { color: string; children: React.ReactNode; }) {
    const hasBackdrop = useContext(BackdropContext);

    return <View style={{ flex: 1, height: "100%" }}>
        {!hasBackdrop && <Backdrop color={color} />}
        {children}
    </View>;
}

export default function patchChatBackground() {
    try {
        const patches = [
            safeAfter("render", Messages, (_, ret) => {
                if (!_colorRef.current || !_colorRef.current.background?.url && !_colorRef.current.effect) return;
                const messagesComponent = findInReactTree(
                    ret,
                    x => x && "HACK_fixModalInteraction" in x.props && x?.props?.style
                );
                if (messagesComponent) {
                    const flattened = StyleSheet.flatten(messagesComponent.props.style);
                    const color = flattened.backgroundColor || "black";

                    if (_colorRef.current.effect) {
                        messagesComponent.props.style = { ...flattened, backgroundColor: "transparent" };
                        return <EffectBackground color={color}>{ret}</EffectBackground>;
                    }

                    const backgroundColor = chroma(color).alpha(
                        1 - (_colorRef.current.background?.opacity ?? 1)
                    ).hex();
                    messagesComponent.props.style = StyleSheet.flatten([
                        messagesComponent.props.style,
                        { backgroundColor }
                    ]);
                }
                return <ThemeBackground>{ret}</ThemeBackground>;
            })
        ];
        return () => patches.forEach(x => x());
    } catch (e) {
        logger.error("Failed to patch chat background.", e);
        return () => { };
    }
}
