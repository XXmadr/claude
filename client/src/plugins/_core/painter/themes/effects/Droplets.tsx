import { findByProps } from "@metro";
import { memo, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import dropletsHtml from "./droplets.html";
import { RainEffectOptions } from "./options";
import { WIND_PERIOD } from "./wind";

interface DropletsProps {
    options: RainEffectOptions;
    /** From getWindAngles */
    angles: number[];
    /** Picture behind the glass, which the drops refract */
    image?: string;
    width: number;
    height: number;
}

/** Simulated water drops on glass. Runs in a web view, as neither the physics nor the liquid look are possible with views */
export default memo(function Droplets({ options, angles, image, width, height }: DropletsProps) {
    const [WebView] = useState(() => findByProps("WebView")?.WebView);
    const [crashed, setCrashed] = useState(false);
    const { droplets, dropletSize, dropletGlow, speed, color } = options;

    const html = useMemo(() => {
        const props = JSON.stringify({
            amount: droplets,
            size: dropletSize,
            glow: dropletGlow,
            speed,
            angles,
            period: WIND_PERIOD,
            color,
            image: image && /^https?:\/\//.test(image) ? image : null,
        });
        // The theme controls these values, so they must not be able to end the script
        return dropletsHtml.replace("$$props", () => props.replace(/</g, "\\u003c"));
    }, [droplets, dropletSize, dropletGlow, speed, angles, color, image]);

    if (!WebView || crashed) return null;

    return (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, width, height }}>
            <WebView
                source={{ html }}
                javaScriptEnabled
                scrollEnabled={false}
                overScrollMode="never"
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                onRenderProcessGone={() => setCrashed(true)}
                style={[StyleSheet.absoluteFill, { backgroundColor: "transparent" }]}
            />
        </View>
    );
});
