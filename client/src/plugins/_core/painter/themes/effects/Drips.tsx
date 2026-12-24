import { memo, useEffect, useMemo, useState } from "react";
import { Animated, Easing, Image } from "react-native";

import { RainEffectOptions } from "./options";
import strand from "./strand.png";

// Each group is a single native animation. Uneven durations keep them from moving in step.
const GROUPS = [17000, 21000, 26000, 32000];
const MAX_STRANDS = 28;

interface DripsProps {
    options: RainEffectOptions;
    width: number;
    height: number;
}

interface GroupProps {
    count: number;
    color: string;
    duration: number;
    width: number;
    height: number;
}

const DripGroup = memo(function DripGroup({ count, color, duration, width, height }: GroupProps) {
    // Starts at different points, instead of with an empty screen
    const [progress] = useState(() => new Animated.Value(0));
    const [start] = useState(() => 0.2 + Math.random() * 0.45);
    const strands = useMemo(() => Array.from({ length: count }, () => {
        const near = Math.random() ** 1.5;
        return {
            left: Math.random() * width,
            // Mostly short, with a few reaching far down
            height: height * (0.18 + 0.72 * Math.random() ** 1.7),
            width: 8 + 10 * near,
            opacity: 0.35 + 0.6 * near,
        };
    }), [count, width, height]);

    useEffect(() => {
        const run = (from: number) => {
            progress.setValue(from);
            return Animated.timing(progress, {
                toValue: 1,
                duration: duration * (1 - from),
                easing: Easing.linear,
                useNativeDriver: true,
                isInteraction: false,
            });
        };
        let loop: Animated.CompositeAnimation | undefined;
        const first = run(start);
        first.start(({ finished }) => {
            if (!finished) return;
            progress.setValue(0);
            loop = Animated.loop(run(0));
            loop.start();
        });
        return () => {
            first.stop();
            loop?.stop();
        };
    }, [progress, start, duration]);

    // Runs down slower and slower, hangs for a while and fades
    const translateY = progress.interpolate({
        inputRange: [0, 0.15, 0.35, 0.6, 1],
        outputRange: [-height, -height * 0.5, -height * 0.2, -height * 0.06, 0],
    });
    const opacity = progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });

    return (
        <Animated.View style={{ position: "absolute", top: 0, left: 0, width, height, opacity, transform: [{ translateY }] }}>
            {strands.map((style, i) => (
                <Image
                    key={i}
                    source={{ uri: strand }}
                    resizeMode="stretch"
                    fadeDuration={0}
                    style={{ position: "absolute", top: 0, tintColor: color, ...style }}
                />
            ))}
        </Animated.View>
    );
});

/** Long strands of liquid which slowly run down from the top */
export default memo(function Drips({ options, width, height }: DripsProps) {
    const total = MAX_STRANDS * options.drips / 100;

    return GROUPS.map((duration, i) => (
        <DripGroup
            key={duration}
            count={Math.max(1, Math.round(total / GROUPS.length))}
            color={options.color}
            duration={duration * 100 / options.speed}
            width={width}
            height={height}
        />
    ));
});
