import { findByName } from "@metro";
import { useColorsPref } from "@plugins/_core/painter/themes/preferences";
import { _colorRef } from "@plugins/_core/painter/themes/updater";
import chroma from "chroma-js";
import { Image, StyleSheet, View } from "react-native";

const BLUR = 14;

let LinearGradient: any;

/**
 * Frosted glass for the top of a screen. The blurred wallpaper has to be as big as the sharp one
 * behind it, so that the two line up.
 */
export default function HeaderGlass({ color, size }: { color: string; size: { width: number; height: number; } | null; }) {
    const customBackground = useColorsPref(state => state.customBackground);
    const url = customBackground === "hidden" ? undefined : _colorRef.current?.background?.url;
    LinearGradient ??= findByName("LinearGradient") ?? null;

    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        {url && size && <Image
            source={{ uri: url }}
            blurRadius={BLUR}
            style={{ position: "absolute", top: 0, left: 0, width: size.width, height: size.height, opacity: 0.55 }}
        />}
        {/* Keeps the title readable on bright wallpapers */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: chroma(color).alpha(0.35).hex() }]} />
        {LinearGradient
            ? <LinearGradient
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.35, y: 1 }}
                colors={["#ffffff2e", "#ffffff0d", "#ffffff1f"]}
                locations={[0, 0.55, 1]}
            />
            : <View style={[StyleSheet.absoluteFill, { backgroundColor: "#ffffff17" }]} />}
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, backgroundColor: "#ffffff4d" }} />
    </View>;
}
