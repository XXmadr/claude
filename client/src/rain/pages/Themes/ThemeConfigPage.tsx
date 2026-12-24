import { getDebugInfo } from "@api/debug";
import { semanticColors } from "@api/ui/components/color";
import { SliderRow } from "@api/ui/components/SliderRow";
import { Strings } from "@i18n";
import { Button, Card, Stack, TableRadioGroup, TableRadioRow, TableRow, TableRowGroup, TableSwitchRow, TextInput } from "@metro/common/components";
import { configureTheme, resolveTheme, useThemes } from "@plugins/_core/painter/themes";
import { ThemeConfig, useThemeConfigs } from "@plugins/_core/painter/themes/config";
import { EffectDefinition, normalizeEffect, RAIN_LIMITS, RainNumberOption } from "@plugins/_core/painter/themes/effects/options";
import RainEffect from "@plugins/_core/painter/themes/effects/RainEffect";
import { getStatuses, GLASS_BUILD } from "@plugins/_core/painter/themes/status";
import chroma from "chroma-js";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";

const PREVIEW_HEIGHT = 180;
const DEFAULT_VARIANT = "";

const SLIDERS: { key: RainNumberOption; label: keyof typeof Strings; suffix: string; }[] = [
    { key: "amount", label: "THEME_EFFECT_AMOUNT", suffix: "" },
    { key: "speed", label: "THEME_EFFECT_SPEED", suffix: "%" },
    { key: "length", label: "THEME_EFFECT_LENGTH", suffix: "px" },
    { key: "thickness", label: "THEME_EFFECT_THICKNESS", suffix: "px" },
    { key: "slant", label: "THEME_EFFECT_SLANT", suffix: "°" },
    { key: "opacity", label: "THEME_EFFECT_OPACITY", suffix: "%" },
    { key: "wind", label: "THEME_EFFECT_WIND", suffix: "%" },
    { key: "drips", label: "THEME_EFFECT_DRIPS", suffix: "%" },
    { key: "droplets", label: "THEME_EFFECT_DROPLETS", suffix: "%" },
    { key: "dropletSize", label: "THEME_EFFECT_DROPLET_SIZE", suffix: "%" },
    { key: "dropletGlow", label: "THEME_EFFECT_DROPLET_GLOW", suffix: "%" },
];

/** Dragging a slider changes the config many times per second, so only apply it after a short pause */
function useDebouncedConfig(id: string) {
    const [config, setConfig] = useState<ThemeConfig>(() => useThemeConfigs.getState().configs[id] ?? {});
    const pending = useRef<{ config: ThemeConfig; timeout: ReturnType<typeof setTimeout>; } | null>(null);

    const flush = () => {
        if (!pending.current) return;
        clearTimeout(pending.current.timeout);
        configureTheme(id, pending.current.config).catch(e => console.error("Failed to configure theme", e));
        pending.current = null;
    };

    useEffect(() => flush, []);

    const update = (next: ThemeConfig) => {
        setConfig(next);
        if (pending.current) clearTimeout(pending.current.timeout);
        pending.current = { config: next, timeout: setTimeout(flush, 200) };
    };

    return [config, update] as const;
}

export default function ThemeConfigPage({ id }: { id: string; }) {
    const theme = useThemes(state => state.themes[id]);
    const savedConfig = useThemeConfigs(state => state.configs[id]);
    const [config, updateConfig] = useDebouncedConfig(id);
    const [colorInput, setColorInput] = useState<string | null>(null);
    const [previewWidth, setPreviewWidth] = useState(0);

    const resolved = useMemo(() => theme && resolveTheme(theme, config), [theme, config]);
    // Uses the saved config so that the drops don't get recreated on every slider step
    const previewEffect = useMemo(() => theme && normalizeEffect(resolveTheme(theme, savedConfig).effect), [theme, savedConfig]);

    if (!theme || !resolved) return null;

    const effect = normalizeEffect(resolved.effect);
    const { discord } = getDebugInfo();
    const updateEffect = (change: EffectDefinition) => updateConfig({ ...config, effect: { ...config.effect, ...change } });

    const color = colorInput ?? effect?.color ?? "";
    const isColorValid = chroma.valid(color);

    return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 38 }}>
            <Stack style={{ paddingVertical: 24, paddingHorizontal: 12 }} spacing={24}>
                {effect && previewEffect && <View
                    onLayout={e => setPreviewWidth(e.nativeEvent.layout.width)}
                    style={{
                        height: PREVIEW_HEIGHT, borderRadius: 16, overflow: "hidden",
                        backgroundColor: resolved.semanticColors?.CHAT_BACKGROUND?.[0] || semanticColors.BACKGROUND_PRIMARY,
                    }}
                >
                    {previewWidth > 0 && <RainEffect options={previewEffect} image={resolved.background?.url} width={previewWidth} height={PREVIEW_HEIGHT} />}
                </View>}

                {!!theme.data.variants?.length && <TableRadioGroup
                    title={Strings.THEME_COLORS}
                    value={config.variant ?? DEFAULT_VARIANT}
                    onChange={(value: string) => {
                        setColorInput(null);
                        // Variants bring their own effect color
                        updateConfig({
                            variant: value === DEFAULT_VARIANT ? undefined : value,
                            effect: config.effect && { ...config.effect, color: undefined },
                        });
                    }}
                >
                    <TableRadioRow label={Strings.THEME_COLORS_DEFAULT} value={DEFAULT_VARIANT} />
                    {theme.data.variants.map(({ name }) => <TableRadioRow key={name} label={name} value={name} />)}
                </TableRadioGroup>}

                {theme.data.icons && <TableRowGroup title={Strings.THEME_ICONS}>
                    <TableSwitchRow
                        label={theme.data.icons.name}
                        subLabel={Strings.THEME_ICONS_HINT}
                        value={config.icons === true}
                        onValueChange={(icons: boolean) => updateConfig({ ...config, icons })}
                    />
                </TableRowGroup>}

                {effect && <TableRowGroup title={Strings.THEME_EFFECT_RAIN}>
                    <TableSwitchRow
                        label={Strings.THEME_EFFECT_RAIN}
                        subLabel={Strings.THEME_EFFECT_HINT}
                        value={effect.enabled}
                        onValueChange={(enabled: boolean) => updateEffect({ enabled })}
                    />
                </TableRowGroup>}

                {effect?.enabled && <Card style={{ gap: 16 }}>
                    {SLIDERS.map(({ key, label, suffix }) => <SliderRow
                        key={key}
                        label={Strings[label]}
                        value={effect[key]}
                        minimumValue={RAIN_LIMITS[key].min}
                        maximumValue={RAIN_LIMITS[key].max}
                        suffix={suffix}
                        onChange={value => updateEffect({ [key]: value })}
                    />)}
                    <TextInput
                        label={Strings.THEME_EFFECT_COLOR}
                        placeholder="#a5d8f0"
                        value={color}
                        onChange={(value: string) => {
                            setColorInput(value);
                            if (chroma.valid(value)) updateEffect({ color: value });
                        }}
                        state={isColorValid ? undefined : "error"}
                        errorMessage={isColorValid ? undefined : Strings.THEME_EFFECT_COLOR_INVALID}
                    />
                    <Button
                        size="md"
                        variant="secondary"
                        text={Strings.THEME_EFFECT_RESET}
                        onPress={() => {
                            setColorInput(null);
                            updateConfig({ ...config, effect: undefined });
                        }}
                    />
                </Card>}

                {effect && <TableRowGroup title={Strings.THEME_GLASS_STATUS}>
                    <TableRow label={Strings.THEME_GLASS_BUILD} subLabel={String(GLASS_BUILD)} />
                    <TableRow label={Strings.DISCORD} subLabel={`${discord.version} (${discord.build})`} />
                    {getStatuses().map(([name, status]) => <TableRow key={name} label={name} subLabel={status} />)}
                </TableRowGroup>}
            </Stack>
        </ScrollView>
    );
}
