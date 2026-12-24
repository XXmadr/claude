import { findInReactTree } from "@lib/utils";
import { logger } from "@lib/utils/logger";
import { findByFilePathLazy, findByProps } from "@metro";
import { NavigationNative } from "@metro/common";
import { createContext, ReactNode, useContext, useLayoutEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import Glass from "../effects/Glass";
import { _colorRef } from "../updater";
import { getBackground, GlassBackground, hasEffect, TRANSPARENT, useIsTabActive } from "./panels";
import { afterComponent, safeAfter } from "./safeAfter";

const NATIVE = "modules/main_tabs_v2/native/";

const Notifications = findByFilePathLazy(`${NATIVE}tabs/notifications/Notifications.tsx`);

/** Files of the screens, with their names in the navigator */
const FRIEND_SCREENS = [
    ["root", "FriendsScreen"],
    ["add-friends", "AddFriendsScreen"],
    ["add-friend", "AddFriendScreen"],
    ["username-search", "UsernameSearchScreen"],
    ["suggested-friends", "SuggestedFriendsScreen"],
    ["requests", "FriendRequestsScreen"],
    ["requests-settings", "FriendRequestsSettingsScreen"],
    ["spam-requests", "SpamRequestsScreen"],
    ["ignored-user-requests", "IgnoredUserRequestsScreen"],
    ["new-message", "NewMessageScreen"],
    ["gdm", "NewGroupDMScreen"],
].map(([route, name]) => [route, findByFilePathLazy(`${NATIVE}friends/screens/${name}.tsx`)] as const);

// These are used by menus as well, where they have to stay as they are
const LISTS = [
    ["default", findByFilePathLazy(`${NATIVE}shared_components/user_list/SearchableUserList.tsx`)],
    ["default", findByFilePathLazy(`${NATIVE}shared_components/user_list/NewMessageUserList.tsx`)],
    ["UsersFastList", findByFilePathLazy(`${NATIVE}shared_components/user_list/UsersFastList.tsx`)],
    ["type", findByFilePathLazy(`${NATIVE}shared_components/user_list/NewMessagesTagListInput.tsx`, true)],
] as const;

const GlassScreenContext = createContext(false);

const NoHeightContext = createContext<number | undefined>(undefined);
let HeaderHeightContext: typeof NoHeightContext | undefined;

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

/** Height of the native title bar above this screen, or 0 if it shouldn't be changed */
function useTitleHeight(route: string) {
    HeaderHeightContext ??= findByProps("HeaderHeightContext")?.HeaderHeightContext ?? NoHeightContext;
    const height = useContext(HeaderHeightContext!) ?? 0;
    // Android can report 0 once the bar is transparent
    const [highest, setHighest] = useState(height);
    if (height > highest) setHighest(height);

    // Other navigators could have their own kind of title bar
    return NavigationNative.useRoute()?.name === route ? Math.max(height, highest) : 0;
}

function GlassScreen({ route, children }: { route: string; children: ReactNode; }) {
    const active = useIsTabActive();
    const navigation = NavigationNative.useNavigation();
    const titleHeight = useTitleHeight(route);
    const hasTitle = titleHeight > 0;
    const [size, setSize] = useState<{ width: number; height: number; } | null>(null);

    // Done here instead of in the navigator, so that the bar is only transparent if there is space left for it
    useLayoutEffect(() => {
        if (!hasTitle) return;
        const setTransparent = (headerTransparent: boolean) => navigation.setOptions({
            headerTransparent,
            headerStyle: TRANSPARENT,
        });
        setTransparent(true);
        return () => setTransparent(false);
    }, [navigation, hasTitle]);

    return <GlassScreenContext.Provider value={true}>
        <View
            style={{ flex: 1, paddingTop: titleHeight }}
            onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
        >
            <GlassBackground active={active} />
            {hasTitle && <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: titleHeight }}>
                <Glass color={_colorRef.current?.semantic.BACKGROUND_BASE_LOW?.value ?? "#000000"} size={size} />
            </View>}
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
    return safeAfter("ThemedNotifications", Notifications, (_, ret) => {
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
    return afterComponent("ThemedNotificationsModal", Notifications, (_, ret) => {
        if (hasEffect() && ret?.type) ret.type = Notifications.ThemedNotifications;
    });
}

const patchFriendScreen = (route: string, screen: any) => () => afterComponent("default", screen, (_, ret) => {
    // Some screens close themselves instead of being empty
    if (!hasEffect() || !ret) return;

    clearBackgrounds(ret);
    return <GlassScreen route={route}>{ret}</GlassScreen>;
});

const patchList = (name: string, list: any) => () => afterComponent(name, list, (_, ret) => {
    const isGlass = useContext(GlassScreenContext);
    if (isGlass) clearBackgrounds(ret);
});

export default function patchScreens() {
    // Separate, as each of these can be missing on some versions of Discord
    const patches = [
        patchNotifications,
        patchNotificationsModal,
        ...FRIEND_SCREENS.map(([route, screen]) => patchFriendScreen(route, screen)),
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
