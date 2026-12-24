import { after } from "@api/patcher";
import { findInReactTree } from "@lib/utils";
import { logger } from "@lib/utils/logger";
import { findByFilePathLazy } from "@metro";
import { createContext, ReactNode, useContext } from "react";
import { StyleSheet, View } from "react-native";

import { getBackground, GlassBackground, hasEffect, TRANSPARENT, useIsTabActive } from "./panels";

const NATIVE = "modules/main_tabs_v2/native/";

const Notifications = findByFilePathLazy(`${NATIVE}tabs/notifications/Notifications.tsx`);

const FRIEND_SCREENS = [
    "FriendsScreen",
    "AddFriendsScreen",
    "AddFriendScreen",
    "UsernameSearchScreen",
    "SuggestedFriendsScreen",
    "FriendRequestsScreen",
    "FriendRequestsSettingsScreen",
    "SpamRequestsScreen",
    "IgnoredUserRequestsScreen",
    "NewMessageScreen",
    "NewGroupDMScreen",
].map(name => findByFilePathLazy(`${NATIVE}friends/screens/${name}.tsx`));

// These are used by menus as well, where they have to stay as they are
const LISTS = [
    ["default", findByFilePathLazy(`${NATIVE}shared_components/user_list/SearchableUserList.tsx`)],
    ["default", findByFilePathLazy(`${NATIVE}shared_components/user_list/NewMessageUserList.tsx`)],
    ["UsersFastList", findByFilePathLazy(`${NATIVE}shared_components/user_list/UsersFastList.tsx`)],
    ["type", findByFilePathLazy(`${NATIVE}shared_components/user_list/NewMessagesTagListInput.tsx`, true)],
] as const;

const GlassScreenContext = createContext(false);

/** Removes the backgrounds of a screen, but not the ones of round things on it, like buttons */
function clearBackgrounds(node: any) {
    if (Array.isArray(node)) return node.forEach(clearBackgrounds);
    if (!node?.props) return;

    const background = getBackground(node);
    if (background && background !== "transparent" && !StyleSheet.flatten(node.props.style).borderRadius) {
        node.props.style = [node.props.style, TRANSPARENT];
    }
    clearBackgrounds(node.props.children);
}

function GlassScreen({ children }: { children: ReactNode; }) {
    const active = useIsTabActive();

    return <GlassScreenContext.Provider value={true}>
        <View style={{ flex: 1 }}>
            <GlassBackground active={active} />
            {children}
        </View>
    </GlassScreenContext.Provider>;
}

/** The screen's content isn't exported, so its output can only be changed by calling it as a part of this component */
function GlassNotifications({ render, contentProps }: { render: (props: any) => any; contentProps: any; }) {
    const active = useIsTabActive();
    const ret = render(contentProps);

    const container = findInReactTree(ret, getBackground);
    if (!container) return ret;

    container.props.style = [container.props.style, TRANSPARENT];
    container.props.children = <>
        <GlassBackground active={active} />
        {container.props.children}
    </>;
    return ret;
}

function patchNotifications() {
    return after("ThemedNotifications", Notifications, (_, ret) => {
        if (!hasEffect()) return;

        const holder = findInReactTree(ret, x => {
            const child = x?.props?.children;
            return typeof child?.type === "function" && child.props && "inNestedNavigator" in child.props;
        });
        if (!holder) return;

        const content = holder.props.children;
        holder.props.children = <GlassNotifications render={content.type} contentProps={content.props} />;
    });
}

/** Another way to open the same screen, which uses the original of the function above */
function patchNotificationsModal() {
    return after("ThemedNotificationsModal", Notifications, (_, ret) => {
        if (hasEffect() && ret?.type) ret.type = Notifications.ThemedNotifications;
    });
}

const patchFriendScreen = (screen: any) => () => after("default", screen, (_, ret) => {
    // Some screens close themselves instead of being empty
    if (!hasEffect() || !ret) return;

    clearBackgrounds(ret);
    return <GlassScreen>{ret}</GlassScreen>;
});

const patchList = (name: string, list: any) => () => after(name, list, (_, ret) => {
    const isGlass = useContext(GlassScreenContext);
    if (isGlass) clearBackgrounds(ret);
});

export default function patchScreens() {
    // Separate, as each of these can be missing on some versions of Discord
    const patches = [
        patchNotifications,
        patchNotificationsModal,
        ...FRIEND_SCREENS.map(patchFriendScreen),
        ...LISTS.map(([name, list]) => patchList(name, list)),
    ].map(patch => {
        try {
            return patch();
        } catch (e) {
            logger.error("Failed to patch a screen.", e);
            return () => { };
        }
    });
    return () => patches.forEach(x => x());
}
