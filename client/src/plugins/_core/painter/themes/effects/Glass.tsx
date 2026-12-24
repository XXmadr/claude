import { findByName } from "@metro";
import { useColorsPref } from "@plugins/_core/painter/themes/preferences";
import { _colorRef } from "@plugins/_core/painter/themes/updater";
import chroma from "chroma-js";
import { Image, StyleSheet, View } from "react-native";

const BLUR = 14;

let LinearGradient: any;

interface GlassProps {
    color: string;
    /** Size of the wallpaper behind the glass. The blurred copy has to be as big, so that the two line up. */
    size?: { width: number; height: number; } | null;
    /** How much of the color covers what is behind, which keeps the text readable */
    veil?: number;
    /** Strength of the light reflection */
    shine?: number;
    /** Whether to draw a light line at the bottom */
    edge?: boolean;
}

/** Fills its parent with frosted glass */
export default function Glass({ color, size, veil = 0.35, shine = 1, edge = true }: GlassProps) {
    const customBackground = useColorsPref(state => state.customBackground);
    const url = customBackground === "hidden" ? undefined : _colorRef.current?.background?.url;
    LinearGradient ??= findByName("LinearGradient") ?? null;

    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        {url && size && <Image
            source={{ uri: url }}
            blurRadius={BLUR}
            style={{ position: "absolute", top: 0, left: 0, width: size.width, height: size.height, opacity: 0.55 }}
        />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: chroma(color).alpha(veil).hex() }]} />
        {LinearGradient
            ? <LinearGradient
                style={[StyleSheet.absoluteFill, { opacity: shine }]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.35, y: 1 }}
                colors={["#ffffff2e", "#ffffff0d", "#ffffff1f"]}
                locations={[0, 0.55, 1]}
            />
            : <View style={[StyleSheet.absoluteFill, { backgroundColor: "#ffffff17", opacity: shine }]} />}
        {edge && <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, backgroundColor: "#ffffff4d" }} />}
    </View>;
}
