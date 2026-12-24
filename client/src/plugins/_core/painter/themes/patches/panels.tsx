import { findInReactTree } from "@lib/utils";
import { logger } from "@lib/utils/logger";
import { findByFilePathLazy, findByProps } from "@metro";
import { NavigationNative } from "@metro/common";
import { createContext, ReactNode, useContext } from "react";
import { StyleSheet, View } from "react-native";

import Glass from "../effects/Glass";
import { useActiveEffect } from "../effects/options";
import { describeChildren, reportStatus } from "../status";
import { _colorRef } from "../updater";
import { Backdrop } from "./background";
import { afterComponent, safeAfter } from "./safeAfter";

const TabsPanel = findByFilePathLazy("modules/main_tabs_v2/native/panels/MainTabsNavigatorPanel.tsx", true);
const MainChannels = findByFilePathLazy("components_native/MainChannels.tsx", true);
const ListPanel = findByFilePathLazy("modules/channel_list_v2/native/components/ChannelListPanelBackdrop.tsx");
const MessagesTab = findByFilePathLazy("modules/main_tabs_v2/native/tabs/messages/Messages.tsx", true);
const GuildHeader = findByFilePathLazy("modules/channel_list_v2/native/RedesignGuildHeader.tsx", true);
const FloatingShade = findByFilePathLazy("modules/main_tabs_v2/native/you_bar/YouBarFloatingShade.tsx", true);
const ChannelDetails = findByFilePathLazy("modules/main_tabs_v2/native/sidebar/details/ChannelDetails.tsx", true);

/** How much of the panel's color is left on top of the wallpaper */
const PANEL_VEIL = 0.42;
/** Channels scroll below the server's name, so this can't be as clear as the rest */
const GUILD_HEADER_VEIL = 0.86;
/** How much is left of the solid fade behind the bar at the bottom */
const SHADE_OPACITY = 0.45;

export const TRANSPARENT = { backgroundColor: "transparent" };

/** Whether a chat is open on top of the tabs */
const TabsCoveredContext = createContext(false);

export const hasEffect = () => Boolean(_colorRef.current?.effect);
export const getBackground = (element: any) => StyleSheet.flatten(element?.props?.style)?.backgroundColor;

/** An experiment of Discord which puts an opaque layer between the server list and the panel next to it */
function hasHomeDrawer(): boolean {
    try {
        return findByProps("MobileHomeDrawerExperiment")
            .MobileHomeDrawerExperiment.getConfig({ location: "gesture" }).enableHome === true;
    } catch {
        return false;
    }
}

/** Whether this screen is the one being looked at */
export function useIsTabActive() {
    const isFocused = NavigationNative.useIsFocused();
    const isCovered = useContext(TabsCoveredContext);
    return isFocused && !isCovered;
}

/** Behind both the server list and the panel next to it, so that the wallpaper continues from one to the other */
function TabsBackdrop() {
    const active = useIsTabActive();
    // This is only rendered once by Discord, so it has to notice by itself when the theme changes
    const effect = useActiveEffect(state => state.effect);
    if (!effect) return null;

    return <Backdrop
        color={_colorRef.current?.semantic.BACKGROUND_BASE_LOWEST?.value ?? "#000000"}
        active={active && !hasHomeDrawer()}
    />;
}

function HomeDrawerBackdrop({ color }: { color: string; }) {
    return <Backdrop color={color} active={useIsTabActive()} />;
}

function PanelGlass({ color }: { color: string; }) {
    return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {hasHomeDrawer() && <HomeDrawerBackdrop color={color} />}
        <Glass color={color} veil={PANEL_VEIL} shine={0.4} edge={false} />
    </View>;
}

/** Wallpaper, effect and glass for a screen that isn't on top of the shared backdrop */
export function GlassBackground({ active }: { active: boolean; }) {
    const color = _colorRef.current?.semantic.BACKGROUND_BASE_LOW?.value ?? "#000000";

    return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Backdrop color={color} active={active} />
        <Glass color={color} veil={PANEL_VEIL} shine={0.4} edge={false} />
    </View>;
}

function patchTabsPanel() {
    return safeAfter("type", TabsPanel, (_, ret) => {
        const tabs = findInReactTree(ret, x => x?.props?.style
            && "accessibilityElementsHidden" in x.props
            && "importantForAccessibility" in x.props);
        if (!tabs) return;

        // Even without an effect, as adding this later would remount all tabs
        tabs.props.children = <TabsCoveredContext.Provider value={tabs.props.accessibilityElementsHidden === true}>
            {tabs.props.children}
        </TabsCoveredContext.Provider>;
    });
}

function patchMainChannels() {
    return safeAfter("type", MainChannels, (_, ret) => <>
        <TabsBackdrop />
        {ret}
    </>);
}

/** Messages are often drawn before the theme is ready, and rarely again after that, so this has to notice it by itself */
function PanelTint({ name, color, children }: { name: string; color: string; children: ReactNode; }) {
    const effect = useActiveEffect(state => state.effect);
    reportStatus(`${name} glass`, effect ? `drawn over ${color}` : "off, as the theme has no effect");
    return effect ? <PanelGlass color={color} /> : children;
}

function replacePanelTint(panel: any, name: string) {
    reportStatus(`${name} contents`, describeChildren(panel));
    const children = panel?.props?.children;
    if (!Array.isArray(children)) return;

    // Not found if this was already done, as the replacement has no style
    const tint = children.findIndex(getBackground);
    if (tint === -1) return;
    children[tint] = <PanelTint name={name} color={getBackground(children[tint])}>{children[tint]}</PanelTint>;
}

/** The panel that has either the channels or the direct messages */
function patchListPanel() {
    return afterComponent("default", ListPanel, (_, ret) => {
        reportStatus("Shared panel", "drawn");
        replacePanelTint(ret, "Shared panel");
    });
}

type Panel = (props: any) => any;
const messagesPanels = new WeakMap<Panel, Panel>();

/** Always the same component for the same panel, as a new one would remount the messages */
function getMessagesPanel(render: Panel) {
    let panel = messagesPanels.get(render);
    if (!panel) {
        panel = props => {
            const ret = render(props);
            replacePanelTint(ret, "Messages panel");
            return ret;
        };
        messagesPanels.set(render, panel);
    }
    return panel;
}

/** Before the shared panel was used for them, messages had a plain background of their own. Discord 344 is like that. */
function replaceMessagesBackground(container: any) {
    const color = getBackground(container);
    container.props.style = [container.props.style, TRANSPARENT, { overflow: "hidden" }];
    container.props.children = <>
        <PanelTint name="Messages panel" color={color}>
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />
        </PanelTint>
        {container.props.children}
    </>;
}

function patchMessages() {
    return safeAfter("type", MessagesTab, (_, ret) => {
        // The child tells icons which color is behind them, so it always has one
        const panel = findInReactTree(ret, x => x?.props && "style" in x.props && x.props.children?.props?.backgroundColor);
        if (!panel) return reportStatus("Messages", `panel not found: ${describeChildren(ret)}`);

        if (getBackground(panel)) {
            reportStatus("Messages", "own background");
            replaceMessagesBackground(panel);
        } else if (typeof panel.type === "function") {
            // Can be the panel from before it was patched
            reportStatus("Messages", "shared panel");
            panel.type = getMessagesPanel(panel.type);
        }
    });
}

/** The header isn't exported, so its output can only be changed by calling it as a part of this component */
function GlassGuildHeader({ render, headerProps }: { render: (props: any) => any; headerProps: any; }) {
    const ret = render(headerProps);

    const bar = findInReactTree(ret, getBackground);
    if (!bar) return ret;

    const color = getBackground(bar);
    bar.props.style = [bar.props.style, TRANSPARENT];
    bar.props.children = <>
        <Glass color={color} veil={GUILD_HEADER_VEIL} shine={0.4} />
        {bar.props.children}
    </>;
    return ret;
}

function patchGuildHeader() {
    return safeAfter("type", GuildHeader, (_, ret) => {
        const children = ret?.props?.children;
        if (!hasEffect() || !Array.isArray(children)) return;

        // The first one is the banner
        const header = children[1];
        if (typeof header?.type !== "function" || !("scrollPosition" in header.props)) return;
        children[1] = <GlassGuildHeader render={header.type} headerProps={header.props} />;
    });
}

function patchFloatingShade() {
    return safeAfter("type", FloatingShade, (_, ret) => {
        const children = ret?.props?.children;
        if (!hasEffect() || !Array.isArray(children)) return;

        // The first one is invisible, and only blocks touches
        for (const child of children.slice(1)) {
            if (child?.props?.style) child.props.style = [child.props.style, { opacity: SHADE_OPACITY }];
        }
    });
}

/** The channel's details and members. This slides over the chat, so it needs a background of its own. */
function patchChannelDetails() {
    return safeAfter("type", ChannelDetails, ([props], ret) => {
        if (!hasEffect()) return;

        const container = findInReactTree(ret, x => x?.props && "accessibilityViewIsModal" in x.props && getBackground(x));
        if (!container) return;

        container.props.style = [container.props.style, TRANSPARENT];
        container.props.children = <>
            <GlassBackground active={props?.isShowing !== false} />
            {container.props.children}
        </>;
    });
}

export default function patchPanels() {
    // Separate, as each of these can be missing on some versions of Discord
    const patches = Object.entries({
        "Tabs": patchTabsPanel,
        "Left side": patchMainChannels,
        "Shared panel": patchListPanel,
        "Server header": patchGuildHeader,
        "Bottom shade": patchFloatingShade,
        "Channel details": patchChannelDetails,
        "Messages": patchMessages,
    }).map(([name, patch]) => {
        try {
            reportStatus(name, "not drawn yet");
            return patch();
        } catch (e) {
            reportStatus(name, `failed: ${e}`);
            logger.error("Failed to patch the panels.", e);
            return () => { };
        }
    });
    return () => patches.forEach(x => x());
}
