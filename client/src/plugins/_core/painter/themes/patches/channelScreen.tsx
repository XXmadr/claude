import { findInReactTree } from "@lib/utils";
import { logger } from "@lib/utils/logger";
import { findByFilePathLazy, findByProps, findByPropsLazy } from "@metro";
import { createContext, useContext, useState } from "react";
import { StyleSheet, View } from "react-native";

import Glass from "../effects/Glass";
import { _colorRef } from "../updater";
import { Backdrop, BackdropContext } from "./background";
import { afterComponent, safeAfter } from "./safeAfter";

const ChannelScreen = findByFilePathLazy("modules/main_tabs_v2/native/channel/StandaloneChannelScreen.tsx", true);
const ScrimGradient = findByPropsLazy("ChatInputScrimGradient");

/** How much is left of the solid fade behind the message box */
const SCRIM_OPACITY = 0.45;

const TRANSPARENT = { backgroundColor: "transparent" };

const NoPanelContext = createContext<{ isPanelActive?: boolean; } | undefined>(undefined);
let PanelContext: typeof NoPanelContext | undefined;

type Size = { width: number; height: number; };

/** Renders Discord's header, but with glass in place of its solid background */
function GlassHeader({ render, headerProps, color, size }: {
    render: (props: any) => any;
    headerProps: any;
    color: string;
    size: Size | null;
}) {
    // The header isn't exported, so its output can only be changed by calling it as a part of this component
    const ret = render(headerProps);

    const bar = findInReactTree(ret, x => x?.props?.style && StyleSheet.flatten(x.props.style)?.backgroundColor);
    if (!bar) return ret;

    bar.props.style = [bar.props.style, TRANSPARENT];
    bar.props.children = <>
        <Glass color={color} size={size} />
        {bar.props.children}
    </>;
    return ret;
}

/** The effect stops while the member list covers the chat, as that has its own */
function ChatBackdrop({ color }: { color: string; }) {
    PanelContext ??= findByProps("SwipeForMemberListContext")?.SwipeForMemberListContext ?? NoPanelContext;
    const isCovered = useContext(PanelContext!)?.isPanelActive === true;

    return <Backdrop color={color} active={!isCovered} />;
}

/** Draws a single background behind both the header and the chat, so that it continues from one to the other */
function GlassScreen({ header, content, color }: { header: any; content: React.ReactNode; color: string; }) {
    const [size, setSize] = useState<Size | null>(null);

    return <BackdropContext.Provider value={true}>
        <View
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
        >
            <ChatBackdrop color={color} />
        </View>
        <GlassHeader render={header.type} headerProps={header.props} color={color} size={size} />
        {content}
    </BackdropContext.Provider>;
}

function patchHeader() {
    return safeAfter("type", ChannelScreen, (_, ret) => {
        if (!_colorRef.current?.effect) return;

        const holder = findInReactTree(ret, x => {
            const children = x?.props?.children;
            return Array.isArray(children)
                && children.length === 2
                && typeof children[0]?.type === "function"
                && children[0].props && "hideBottomBorder" in children[0].props
                && children[1]?.props?.style;
        });
        if (!holder) return;

        const [header, content] = holder.props.children;
        const color = StyleSheet.flatten(content.props.style)?.backgroundColor;
        if (typeof color !== "string") return;

        content.props.style = [content.props.style, TRANSPARENT];
        holder.props.children = <GlassScreen header={header} content={content} color={color} />;
    });
}

function patchInputScrim() {
    return afterComponent("ChatInputScrimGradient", ScrimGradient, (_, ret) => {
        if (!_colorRef.current?.effect || !ret?.props) return;
        ret.props.style = [ret.props.style, { opacity: SCRIM_OPACITY }];
    });
}

export default function patchChannelScreen() {
    // Separate, as each of these can be missing on some versions of Discord
    const patches = [patchHeader, patchInputScrim].map(patch => {
        try {
            return patch();
        } catch (e) {
            logger.error("Failed to patch the channel screen.", e);
            return () => { };
        }
    });
    return () => patches.forEach(x => x());
}
