import { StyleSheet } from "react-native";

/** Increased whenever the glass panels change, to tell which version is running */
export const GLASS_BUILD = 3;

const statuses = new Map<string, string>();

/** Remembers the last thing that happened to a part of the app. Shown on the theme's page, as this can't be seen from outside. */
export function reportStatus(name: string, status: string) {
    statuses.set(name, status);
}

export const getStatuses = () => [...statuses];

/** The names and backgrounds of an element's children, without anything they contain */
export function describeChildren(element: any): string {
    const children = element?.props?.children;
    if (!Array.isArray(children)) return `no list of children (${typeof children})`;
    return children.map(child => {
        const type = child?.type;
        const name = typeof type === "string" ? type : type?.displayName ?? type?.name ?? type?.type?.name ?? typeof child;
        const color = StyleSheet.flatten(child?.props?.style)?.backgroundColor;
        return color ? `${name}: ${String(color)}` : name;
    }).join(", ");
}
