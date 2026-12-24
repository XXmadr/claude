import { findByStoreNameLazy } from "@metro";
import { memo, ReactNode, useEffect, useMemo, useState } from "react";
import { Animated, AppState, Easing, Image, StyleSheet, useWindowDimensions, View, ViewStyle } from "react-native";

import Drips from "./Drips";
import Droplets from "./Droplets";
import { RainEffectOptions } from "./options";
import streaks1 from "./streaks1.png";
import streaks2 from "./streaks2.png";
import streaks3 from "./streaks3.png";
import { getWindAngles, WIND_PERIOD } from "./wind";

const AccessibilityStore = findByStoreNameLazy("AccessibilityStore");

const BASE_SPEED = 1000; // dp per second
const MAX_CLUSTERS = 90;

// Each image is a cluster of streaks, so dense rain only needs a few views
const CLUSTERS = [streaks1, streaks2, streaks3];
const CLUSTER_WIDTH = 64;
/** Height compared to the length of the streaks inside of it */
const CLUSTER_HEIGHT = 3;

// Further layers are slower, smaller and fainter. Uneven speeds and drifts keep the loop from being noticeable.
const LAYERS = [
    { share: 0.5, speed: 0.72, scale: 0.7, width: 0.85, opacity: 0.5, drift: 7300 },
    { share: 0.35, speed: 1, scale: 1, width: 1, opacity: 0.75, drift: 5900 },
    { share: 0.15, speed: 1.31, scale: 1.45, width: 1.5, opacity: 1, drift: 4700 },
];
const DRIFT = 60;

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
 * whole layer needs a single native animation, no matter how many streaks it has.
 */
const RainLayer = memo(function RainLayer({ options, layer, count, width, height }: LayerProps) {
    const { color, speed, thickness } = options;
    const clusterHeight = Math.min(height, options.length * CLUSTER_HEIGHT * layer.scale);
    const clusterWidth = CLUSTER_WIDTH * thickness * layer.width;

    const [progress] = useState(() => new Animated.Value(0));
    const [drift] = useState(() => new Animated.Value(0));
    const clusters = useMemo(
        // Clusters must not cross the seam between both halves
        () => Array.from({ length: count }, (_, i) => ({
            source: { uri: CLUSTERS[i % CLUSTERS.length] },
            style: {
                left: random(-clusterWidth / 2 - DRIFT, width - clusterWidth / 2),
                top: random(0, height - clusterHeight),
                opacity: random(0.35, 1),
            },
        })),
        [count, width, height, clusterWidth, clusterHeight]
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

    useEffect(() => {
        // Slowly moves sideways, as the same streak would otherwise fall at the same place in each loop
        const driftTo = (toValue: number) => Animated.timing(drift, {
            toValue,
            duration: layer.drift,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
            isInteraction: false,
        });
        const animation = Animated.loop(Animated.sequence([driftTo(DRIFT), driftTo(0)]));
        animation.start();
        return () => animation.stop();
    }, [drift, layer]);

    const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] });

    return (
        <Animated.View
            style={{
                position: "absolute", top: 0, left: 0, width, height: height * 2,
                opacity: options.opacity / 100 * layer.opacity,
                transform: [{ translateX: drift }, { translateY }],
            }}
        >
            {[0, height].flatMap(offset => clusters.map(({ source, style }, i) => (
                <Image
                    key={`${offset}-${i}`}
                    source={source}
                    resizeMode="stretch"
                    fadeDuration={0}
                    style={{
                        position: "absolute", width: clusterWidth, height: clusterHeight,
                        tintColor: color, ...style, top: style.top + offset,
                    }}
                />
            )))}
        </Animated.View>
    );
});

/** Tilts its content with the wind, and fades it in */
function Wind({ angles, style, children }: { angles: number[]; style: ViewStyle; children: ReactNode; }) {
    const [progress] = useState(() => new Animated.Value(0));
    const [opacity] = useState(() => new Animated.Value(0));
    const [start, setStart] = useState(0);

    useEffect(() => {
        // The animation always starts at 0, so the angles are shifted to the current time instead
        setStart((Date.now() % WIND_PERIOD) / WIND_PERIOD);
        progress.setValue(0);
        const animations = [
            Animated.loop(Animated.timing(progress, {
                toValue: 1,
                duration: WIND_PERIOD,
                easing: Easing.linear,
                useNativeDriver: true,
                isInteraction: false,
            })),
            Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true, isInteraction: false }),
        ];
        animations.forEach(a => a.start());
        return () => animations.forEach(a => a.stop());
    }, [angles, progress, opacity]);

    const rotate = useMemo(() => {
        const steps = angles.length - 1;
        const first = Math.round(start * steps);
        return progress.interpolate({
            inputRange: angles.map((_, i) => i / steps),
            outputRange: angles.map((_, i) => `${angles[(first + i) % steps].toFixed(3)}deg`),
        });
    }, [angles, start, progress]);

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
    /** Background image, seen through the droplets */
    image?: string;
    /** Defaults to the window size, which unlike the chat size doesn't change when the keyboard opens */
    width?: number;
    height?: number;
}

export default memo(function RainEffect({ options, image, ...size }: RainEffectProps) {
    const active = useIsAppActive();
    const window = useWindowDimensions();
    const angles = useMemo(() => getWindAngles(options.slant, options.wind), [options.slant, options.wind]);

    // Nothing stays mounted while the app is in the background
    if (!active || !options.enabled || AccessibilityStore?.useReducedMotion) return null;

    const width = size.width ?? window.width;
    const height = size.height ?? window.height;

    // The rotated area has to be larger to still cover the corners
    const angle = Math.max(...angles.map(Math.abs)) * Math.PI / 180;
    const areaWidth = width * Math.cos(angle) + height * Math.sin(angle);
    const areaHeight = height * Math.cos(angle) + width * Math.sin(angle);

    const density = options.amount * 0.4 / (window.width * window.height);
    const total = Math.min(MAX_CLUSTERS, density * areaWidth * areaHeight);

    return (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
            {options.amount > 0 && <Wind
                angles={angles}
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
            </Wind>}
            {options.drips > 0 && <Drips options={options} width={width} height={height} />}
            {options.droplets > 0 && <Droplets options={options} angles={angles} image={image} width={width} height={height} />}
        </View>
    );
});
