import { findByStoreNameLazy } from "@metro";
import { memo, useEffect, useMemo, useState } from "react";
import { Animated, AppState, Easing, StyleSheet, useWindowDimensions, View } from "react-native";

import { RainEffectOptions } from "./options";

const AccessibilityStore = findByStoreNameLazy("AccessibilityStore");

const BASE_SPEED = 900; // dp per second
const MAX_DROPS = 200;

// Further layers are slower, smaller and fainter
const LAYERS = [
    { share: 0.5, speed: 0.6, scale: 0.6, opacity: 0.45 },
    { share: 0.3, speed: 0.8, scale: 0.8, opacity: 0.7 },
    { share: 0.2, speed: 1, scale: 1, opacity: 1 },
];

interface LayerProps {
    options: RainEffectOptions;
    layer: typeof LAYERS[number];
    count: number;
    width: number;
    height: number;
}

/**
 * A strip with two identical halves that moves down by one half in a loop. This way the
 * whole layer needs a single native animation, no matter how many drops it has.
 */
const RainLayer = memo(function RainLayer({ options, layer, count, width, height }: LayerProps) {
    const { color, speed, thickness } = options;
    const length = options.length * layer.scale;

    const [progress] = useState(() => new Animated.Value(0));
    const drops = useMemo(
        // Drops must not cross the seam between both halves
        () => Array.from({ length: count }, () => ({ left: Math.random() * width, top: Math.random() * (height - length) })),
        [count, width, height, length]
    );

    useEffect(() => {
        progress.setValue(0);
        const animation = Animated.loop(
            Animated.timing(progress, {
                toValue: 1,
                duration: height / (BASE_SPEED * layer.speed * speed / 100) * 1000,
                easing: Easing.linear,
                useNativeDriver: true,
                // Otherwise this counts as a never ending interaction, which holds back other work
                isInteraction: false,
            })
        );
        animation.start();
        return () => animation.stop();
    }, [progress, height, speed, layer]);

    const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] });

    return (
        <Animated.View
            style={{
                position: "absolute", top: 0, left: 0, width, height: height * 2,
                opacity: options.opacity / 100 * layer.opacity,
                transform: [{ translateY }],
            }}
        >
            {[0, height].flatMap(offset => drops.map(({ left, top }, i) => (
                <View
                    key={`${offset}-${i}`}
                    style={{
                        position: "absolute", left, top: top + offset,
                        width: thickness, height: length,
                        borderRadius: thickness / 2, backgroundColor: color,
                    }}
                />
            )))}
        </Animated.View>
    );
});

function useIsAppActive() {
    const [active, setActive] = useState(AppState.currentState === "active");

    useEffect(() => {
        const subscription = AppState.addEventListener("change", state => setActive(state === "active"));
        return () => subscription.remove();
    }, []);

    return active;
}

interface RainEffectProps {
    options: RainEffectOptions;
    /** Defaults to the window size, which unlike the chat size doesn't change when the keyboard opens */
    width?: number;
    height?: number;
}

export default memo(function RainEffect({ options, ...size }: RainEffectProps) {
    const active = useIsAppActive();
    const window = useWindowDimensions();

    // Nothing stays mounted while the app is in the background
    if (!active || !options.enabled || AccessibilityStore?.useReducedMotion) return null;

    const width = size.width ?? window.width;
    const height = size.height ?? window.height;

    // The rotated area has to be larger to still cover the corners
    const angle = Math.abs(options.slant) * Math.PI / 180;
    const areaWidth = width * Math.cos(angle) + height * Math.sin(angle);
    const areaHeight = height * Math.cos(angle) + width * Math.sin(angle) + options.length;

    const density = options.amount / (window.width * window.height);
    const total = Math.min(MAX_DROPS, density * areaWidth * areaHeight);

    return (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
            <View
                style={{
                    position: "absolute",
                    left: (width - areaWidth) / 2, top: (height - areaHeight) / 2,
                    width: areaWidth, height: areaHeight,
                    transform: [{ rotate: `${options.slant}deg` }],
                }}
            >
                {LAYERS.map((layer, i) => (
                    <RainLayer
                        key={i}
                        options={options}
                        layer={layer}
                        count={Math.max(1, Math.round(total * layer.share))}
                        width={areaWidth}
                        height={areaHeight}
                    />
                ))}
            </View>
        </View>
    );
});
