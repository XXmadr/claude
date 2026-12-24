import { findByStoreNameLazy } from "@metro";
import { memo, ReactNode, useEffect, useMemo, useState } from "react";
import { Animated, AppState, Easing, Image, StyleSheet, useWindowDimensions, View, ViewStyle } from "react-native";

import drop from "./drop.png";
import { RainEffectOptions } from "./options";

const AccessibilityStore = findByStoreNameLazy("AccessibilityStore");

const BASE_SPEED = 520; // dp per second
const MAX_DROPS = 200;

// The wind slowly changes the angle by up to this many degrees, back and forth
const SWAY_ANGLE = 1.5;
const SWAY_DURATION = 9000;

// Further layers are slower, smaller and fainter. The closest one has a few large drops which are out of focus.
// Uneven speeds keep the layers from lining up again, so the loop isn't noticeable.
const LAYERS = [
    { share: 0.46, speed: 0.55, scale: 0.5, width: 0.7, opacity: 0.4 },
    { share: 0.3, speed: 0.74, scale: 0.75, width: 0.85, opacity: 0.65 },
    { share: 0.18, speed: 1, scale: 1, width: 1, opacity: 1 },
    { share: 0.06, speed: 1.27, scale: 1.7, width: 2.4, opacity: 0.35 },
];

const random = (min: number, max: number) => min + Math.random() * (max - min);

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
    // The image fades out towards its edges, so it has to be wider than the visible drop
    const dropWidth = (thickness + 1) * layer.width;

    const [progress] = useState(() => new Animated.Value(0));
    const drops = useMemo(
        // Drops must not cross the seam between both halves
        () => Array.from({ length: count }, () => {
            const dropLength = length * random(0.6, 1);
            return {
                left: random(0, width),
                top: random(0, height - dropLength),
                height: dropLength,
                opacity: random(0.45, 1),
            };
        }),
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
            {[0, height].flatMap(offset => drops.map(({ top, ...style }, i) => (
                <Image
                    key={`${offset}-${i}`}
                    source={{ uri: drop }}
                    resizeMode="stretch"
                    fadeDuration={0}
                    style={{ position: "absolute", top: top + offset, width: dropWidth, tintColor: color, ...style }}
                />
            )))}
        </Animated.View>
    );
});

/** Tilts its content to the slant of the rain, fades it in and lets it sway */
function Wind({ slant, style, children }: { slant: number; style: ViewStyle; children: ReactNode; }) {
    const [sway] = useState(() => new Animated.Value(0));
    const [opacity] = useState(() => new Animated.Value(0));

    useEffect(() => {
        const swayTo = (toValue: number) => Animated.timing(sway, {
            toValue,
            duration: SWAY_DURATION,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
            isInteraction: false,
        });
        const animations = [
            Animated.loop(Animated.sequence([swayTo(1), swayTo(0)])),
            Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true, isInteraction: false }),
        ];
        animations.forEach(a => a.start());
        return () => animations.forEach(a => a.stop());
    }, [sway, opacity]);

    const rotate = sway.interpolate({
        inputRange: [0, 1],
        outputRange: [`${slant - SWAY_ANGLE}deg`, `${slant + SWAY_ANGLE}deg`],
    });

    return <Animated.View style={[style, { opacity, transform: [{ rotate }] }]}>{children}</Animated.View>;
}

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
    const angle = (Math.abs(options.slant) + SWAY_ANGLE) * Math.PI / 180;
    const areaWidth = width * Math.cos(angle) + height * Math.sin(angle);
    const areaHeight = height * Math.cos(angle) + width * Math.sin(angle) + options.length * 2;

    const density = options.amount / (window.width * window.height);
    const total = Math.min(MAX_DROPS, density * areaWidth * areaHeight);

    return (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
            <Wind
                slant={options.slant}
                style={{
                    position: "absolute",
                    left: (width - areaWidth) / 2, top: (height - areaHeight) / 2,
                    width: areaWidth, height: areaHeight,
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
            </Wind>
        </View>
    );
});
