"""Generates rainfall.json. Run it from any folder: python3 rainfall.py"""
import json
from pathlib import Path

ASSETS = "https://raw.githubusercontent.com/XXmadr/rain-custom-settings/main/themes/assets/"
ICONS = "https://raw.githubusercontent.com/XXmadr/rain-custom-settings/main/icons/liquid-glass/"

# bg: darkest to lightest | text: normal, heading, secondary, muted, disabled
# accent: link, highlight, button, button hover, button pressed | mention: normal, hover
PALETTES = {
    None: {
        "bg": ["#0b1118", "#0f1720", "#14202b", "#1a2936", "#223545", "#2c4357"],
        "text": ["#d3dfe8", "#edf4f9", "#b3c5d3", "#8ba1b3", "#4a6073"],
        "accent": ["#7cc4e8", "#a5d8f0", "#2b6f94", "#25617f", "#1f526c"],
        "mention": ["#17313f", "#1c3b4c"],
        "effect": {"color": "#a5d8f0"},
    },
    "Storm": {
        "bg": ["#101014", "#16161b", "#1e1e25", "#282831", "#34343f", "#444452"],
        "text": ["#dcdce4", "#f4f4f8", "#c0c0cc", "#a0a0b0", "#5c5c6c"],
        "accent": ["#b7a6f5", "#d2c7fb", "#6650b8", "#5944a4", "#4b398c"],
        "mention": ["#2a2540", "#332d4e"],
        "effect": {"color": "#c9c6dc", "amount": 120, "length": 75, "slant": 14, "wind": 60},
    },
    "Neon": {
        "bg": ["#0a0714", "#100b1e", "#181029", "#221738", "#2f204b", "#402c63"],
        "text": ["#e4dcf5", "#faf5ff", "#c8bbe2", "#a595c4", "#5f5080"],
        "accent": ["#4de3f0", "#93f1f8", "#a82a86", "#932375", "#7c1c62"],
        "mention": ["#2f1640", "#3a1c4e"],
        "effect": {"color": "#ff5fd2", "opacity": 65},
    },
    "Moss": {
        "bg": ["#0a120d", "#0f1912", "#15231a", "#1c2f23", "#263e2f", "#33523f"],
        "text": ["#d6e5da", "#eff8f1", "#b7ccbd", "#8fa997", "#4d6655"],
        "accent": ["#86d9a0", "#b0eac1", "#2f7549", "#28653f", "#215535"],
        "mention": ["#1a3625", "#20422d"],
        "effect": {"color": "#b0eac1", "amount": 50, "speed": 80, "slant": 4},
    },
    "Abyss": {
        "bg": ["#000000", "#000000", "#0b0f13", "#141a20", "#1e272f", "#2b3843"],
        "text": ["#d3dfe8", "#edf4f9", "#b3c5d3", "#8ba1b3", "#4a6073"],
        "accent": ["#7cc4e8", "#a5d8f0", "#2b6f94", "#25617f", "#1f526c"],
        "mention": ["#0f2632", "#143140"],
        "effect": {"color": "#7cc4e8", "opacity": 45},
    },
    "Glass": {
        "bg": ["#0a1220", "#0e1829", "#152238", "#1d2c46", "#283a58", "#364b6e"],
        "text": ["#e6edf6", "#ffffff", "#d2dde9", "#c0cede", "#5d7089"],
        "accent": ["#8fd3ff", "#c0e6ff", "#2f6fa8", "#285f91", "#214f79"],
        "mention": ["#8fd3ff2e", "#8fd3ff3d"],
        "effect": {"color": "#d8efff", "amount": 50, "opacity": 40, "droplets": 45, "slant": 18, "wind": 60},
        "background": {"url": ASSETS + "glass.jpg", "alpha": 0.4},
        "glass": "#152238e0",
    },
    "Black Glass": {
        "bg": ["#000000", "#000000", "#0c0d10", "#16181c", "#22252b", "#3a3f48"],
        "text": ["#e8ecf1", "#ffffff", "#ced5de", "#a9b2be", "#5b636e"],
        "accent": ["#a8d8ff", "#d6edff", "#2f6791", "#285a80", "#214c6d"],
        "mention": ["#a8d8ff24", "#a8d8ff33"],
        "effect": {"color": "#ffffff", "amount": 55, "opacity": 40, "droplets": 50, "slant": 18, "wind": 60},
        "glass": "#14161ae6",
    },
    "Red City": {
        "bg": ["#050001", "#0a0102", "#170507", "#23090c", "#341014", "#541c21"],
        "text": ["#f3e6e6", "#ffffff", "#ead8d8", "#dec8c8", "#7a5557"],
        "accent": ["#ffb3ae", "#ffd2cf", "#a3222a", "#8b1c23", "#74161c"],
        "mention": ["#ff5a5a2e", "#ff5a5a3d"],
        "effect": {"color": "#ff4a42", "amount": 120, "opacity": 75},
        "background": {"url": ASSETS + "red-city.jpg", "alpha": 0.5},
        "glass": "#1a0709e6",
    },
    "Red Mist": {
        "bg": ["#050001", "#0a0102", "#170507", "#23090c", "#341014", "#541c21"],
        "text": ["#f3e6e6", "#ffffff", "#ead8d8", "#dec8c8", "#7a5557"],
        "accent": ["#ffb3ae", "#ffd2cf", "#a3222a", "#8b1c23", "#74161c"],
        "mention": ["#ff5a5a2e", "#ff5a5a3d"],
        "effect": {"color": "#ff9d8c", "amount": 95, "opacity": 60, "slant": 2},
        "background": {"url": ASSETS + "red-mist.jpg", "alpha": 0.6},
        "glass": "#1a0709e6",
    },
    "Red Harbor": {
        "bg": ["#050001", "#0a0102", "#170507", "#23090c", "#341014", "#541c21"],
        "text": ["#f3e6e6", "#ffffff", "#ead8d8", "#dec8c8", "#7a5557"],
        "accent": ["#ffb3ae", "#ffd2cf", "#a3222a", "#8b1c23", "#74161c"],
        "mention": ["#ff5a5a2e", "#ff5a5a3d"],
        "effect": {"color": "#ff3a3a", "amount": 55, "opacity": 55, "slant": 0, "wind": 10, "drips": 60},
        "background": {"url": ASSETS + "red-harbor.jpg", "alpha": 0.6},
        "glass": "#1a0709e6",
    },
    "Red Drip": {
        "bg": ["#050001", "#0a0102", "#170507", "#23090c", "#341014", "#541c21"],
        "text": ["#f3e6e6", "#ffffff", "#ead8d8", "#dec8c8", "#7a5557"],
        "accent": ["#ffb3ae", "#ffd2cf", "#a3222a", "#8b1c23", "#74161c"],
        "mention": ["#ff5a5a2e", "#ff5a5a3d"],
        "effect": {"color": "#ff2a2a", "amount": 45, "opacity": 45, "slant": 3, "wind": 10, "drips": 100},
        "background": {"url": ASSETS + "red-drip.jpg", "alpha": 0.6},
        "glass": "#1a0709e6",
    },
}

# Set by "glass", which is the color of menus and popups. Translucent white, so surfaces take on whatever is behind them. Menus and popups
# are only slightly translucent, as their content would be unreadable without a real blur.
GLASS = {
    "#ffffff14": "BACKGROUND_MESSAGE_HOVER BACKGROUND_MODIFIER_HOVER BACKGROUND_MODIFIER_ACCENT MESSAGE_BACKGROUND_HOVER",
    "#ffffff17": "INPUT_BACKGROUND_DEFAULT TABLEROW_BACKGROUND_DEFAULT USER_PROFILE_CONTAINER_BACKGROUND GUILD_FOLDER_BACKGROUND",
    "#ffffff1a": "CARD_BACKGROUND_DEFAULT CARD_PRIMARY_BG CARD_SECONDARY_BG CHANNELTEXTAREA_BACKGROUND CHAT_INPUT_BACKGROUND INPUT_BACKGROUND BACKGROUND_MODIFIER_ACTIVE",
    "#ffffff1c": "EMBED_BACKGROUND EMBED_BACKGROUND_ALTERNATE MOBILE_EMBED_BACKGROUND_DEFAULT MOBILE_THREAD_EMBED_BACKGROUND CARD_SECONDARY_BACKGROUND_DEFAULT REACTION_BACKGROUND_DEFAULT",
    "#ffffff21": "MOBILE_CHATINPUT_BACKGROUND_DEFAULT CONTROL_SECONDARY_BACKGROUND_DEFAULT MOBILE_GUILDBAR_ICON_BACKGROUND_DEFAULT",
    "#ffffff24": "REDESIGN_BUTTON_SECONDARY_BACKGROUND BACKGROUND_MODIFIER_SELECTED",
    "#ffffff2e": "MOBILE_CHATINPUT_BACKGROUND_ACTIVE TABLEROW_BACKGROUND_PRESSED",
    "#ffffff33": "REDESIGN_BUTTON_SECONDARY_BACKGROUND_HOVER REDESIGN_BUTTON_SECONDARY_BACKGROUND_ACTIVE CONTROL_SECONDARY_BACKGROUND_ACTIVE BORDER_MUTED BORDER_SUBTLE BORDER_NORMAL APP_FRAME_BORDER CARD_BORDER_DEFAULT REACTION_BORDER_DEFAULT CHAT_BORDER",
    "#ffffff4d": "BORDER_STRONG CHAT_INPUT_BORDER INPUT_BORDER INPUT_BORDER_DEFAULT REDESIGN_BUTTON_SECONDARY_BORDER CONTROL_SECONDARY_BORDER_DEFAULT MOBILE_CHATINPUT_BORDER_DEFAULT MOBILE_CHATINPUT_BORDER_ACTIVE MOBILE_FLOATING_ACCESSORY_BORDER MOBILE_HEADER_BORDER",
    # Discord's icons are solid, so they'd stand out too much in pure white
    "#ffffffe0": "ICON_DEFAULT ICON_INTERACTIVE INTERACTIVE_NORMAL ICON_STRONG INTERACTIVE_ICON_DEFAULT CONTROL_ICON_ONLY_ICON_DEFAULT CHAT_INPUT_ICON_DEFAULT_TINT CHAT_INPUT_ACTION_BUTTON_ICON_DEFAULT_TINT MOBILE_HEADER_ICON_DEFAULT TABLEROW_ICON_COLOR_DEFAULT",
    "#ffffffb3": "CHANNEL_ICON ICON_SUBTLE",
    # Lets the wallpaper continue below the message box
    "#00000000": "MOBILE_KEYBOARD_GAP_BACKGROUND",
}

# Current versions of Discord take most of their colors from this gray scale, from white (1) to black (100).
# These are the points that get the theme's colors, and the ones in between are mixed.
NEUTRALS = {1: "#ffffff", 2: "hd", 5: "tx", 23: "sub", 31: "mut", 45: "dis", 55: "bg5", 66: "bg4", 73: "bg3", 79: "bg2", 86: "bg1", 92: "bg0"}


def neutrals(palette):
    named = {f"bg{i}": color for i, color in enumerate(palette["bg"])}
    named.update(zip(("tx", "hd", "sub", "mut", "dis"), palette["text"]))
    rgb = lambda color: [int(color[i:i + 2], 16) for i in (1, 3, 5)]
    points = [(step, rgb(named.get(color, color))) for step, color in NEUTRALS.items()]
    points.append((100, [channel // 3 for channel in points[-1][1]]))
    result = {}
    for (start, a), (end, b) in zip(points, points[1:]):
        for step in range(start, end + 1):
            t = (step - start) / (end - start)
            result[f"NEUTRAL_{step}"] = "#%02x%02x%02x" % tuple(round(x + (y - x) * t) for x, y in zip(a, b))
    return result


def colors(palette):
    bg0, bg1, bg2, bg3, bg4, bg5 = palette["bg"]
    tx, hd, sub, mut, dis = palette["text"]
    acc, acc2, btn, btnh, btna = palette["accent"]
    mention, mention_hover = palette["mention"]
    red, redb, grn, yel = "#f08a8f", "#b23a48", "#7fd1ae", "#e8c77c"
    g = {}

    def s(color, keys):
        for key in keys.split():
            g[key] = color

    s(hd, "HEADER_PRIMARY MOBILE_TEXT_HEADING_PRIMARY INTERACTIVE_ACTIVE ICON_ACTIVE CHANNEL_ICON_ACTIVE FORM_LABEL REDESIGN_BUTTON_PRIMARY_TEXT")
    s(sub, "HEADER_SECONDARY INTERACTIVE_NORMAL ICON_DEFAULT ICON_INTERACTIVE FORM_HEADER THREADS_HEADER")
    s(tx, "TEXT_NORMAL MOBILE_TEXT_NORMAL FORM_TEXT THREADS_TEXT REDESIGN_BUTTON_SECONDARY_TEXT")
    s(mut, "TEXT_MUTED MOBILE_TEXT_MUTED CHANNELS_DEFAULT CHANNEL_ICON FORM_DESCRIPTION INPUT_PLACEHOLDER_TEXT")
    s(dis, "INTERACTIVE_MUTED ICON_MUTED STATUS_NORMAL")
    s(acc, "TEXT_LINK FOCUS_PRIMARY")
    s(acc2, "INTERACTIVE_HOVER CHANNEL_ICON_HOVER")
    s(bg0, "BACKGROUND_SECONDARY BACKGROUND_BASE_LOWEST BACKGROUND_TERTIARY KEYBOARD BACKGROUND_MOBILE_SECONDARY")
    s(bg1, "BACKGROUND_PRIMARY BACKGROUND_BASE_LOW BACKGROUND_MOBILE_PRIMARY CHAT_BACKGROUND MODAL_BACKGROUND")
    s(bg2, "BACKGROUND_SECONDARY_ALT BACKGROUND_BASE_MID BACKGROUND_SURFACE_HIGH BACKGROUND_FLOATING BACKGROUND_NESTED_FLOATING CARD_BACKGROUND_DEFAULT CARD_PRIMARY_BG DEPRECATED_CARD_BG POPUP_BG POPOUT_GREY MODAL_FOOTER_BACKGROUND CHANNELTEXTAREA_BACKGROUND CHAT_INPUT_BACKGROUND INPUT_BACKGROUND BACKGROUND_MESSAGE_HOVER BACKGROUND_MODIFIER_HOVER SPOILER_REVEALED_BACKGROUND")
    s(bg3, "BACKGROUND_BASE_HIGH BACKGROUND_SURFACE_HIGHEST CARD_SECONDARY_BG BACKGROUND_MODIFIER_ACTIVE BACKGROUND_MODIFIER_ACCENT REDESIGN_BUTTON_SECONDARY_BACKGROUND BORDER_MUTED BORDER_SUBTLE CHAT_INPUT_BORDER INPUT_BORDER SCROLLBAR_AUTO_TRACK")
    s(bg4, "BACKGROUND_MODIFIER_SELECTED REDESIGN_BUTTON_SECONDARY_BACKGROUND_HOVER REDESIGN_BUTTON_SECONDARY_BORDER SPOILER_HIDDEN_BACKGROUND SCROLLBAR_THIN_THUMB THREAD_CHANNEL_SPINE")
    s(bg5, "BACKGROUND_ACCENT REDESIGN_BUTTON_SECONDARY_BACKGROUND_ACTIVE BORDER_STRONG SCROLLBAR_AUTO_THUMB FOCUS_SECONDARY")
    s(mention, "BACKGROUND_MENTIONED MESSAGE_MENTIONED_BACKGROUND_DEFAULT")
    s(mention_hover, "BACKGROUND_MENTIONED_HOVER MESSAGE_MENTIONED_BACKGROUND_HOVER")
    s(btn, "REDESIGN_BUTTON_PRIMARY_BACKGROUND")
    s(btnh, "REDESIGN_BUTTON_PRIMARY_BACKGROUND_HOVER")
    s(btna, "REDESIGN_BUTTON_PRIMARY_BACKGROUND_ACTIVE")
    s(redb, "BUTTON_DANGER_BACKGROUND")
    s("#9c3240", "BUTTON_DANGER_BACKGROUND_HOVER")
    s("#862a37", "BUTTON_DANGER_BACKGROUND_ACTIVE")
    # Names in current versions of Discord, the ones above that no longer exist are for older versions
    s(acc, "TEXT_BRAND ICON_BRAND MENTION_FOREGROUND REACTION_TEXT_REACTED_DEFAULT")
    s(btn, "BACKGROUND_BRAND CONTROL_PRIMARY_BACKGROUND_DEFAULT CHAT_INPUT_SEND_BUTTON_ACTIVE_BACKGROUND SWITCH_BACKGROUND_SELECTED_DEFAULT CHECKBOX_BACKGROUND_SELECTED_DEFAULT SLIDER_INDICATOR_BACKGROUND PROGRESSBAR_INDICATOR_BACKGROUND BADGE_PRIMARY_BACKGROUND INTERACTIVE_ACCENT_BACKGROUND_SELECTED REDESIGN_INPUT_CONTROL_SELECTED")
    s(btna, "CONTROL_PRIMARY_BACKGROUND_ACTIVE INTERACTIVE_ACCENT_BACKGROUND_ACTIVE")
    s(acc, "INPUT_BORDER_ACTIVE BORDER_FOCUS REACTION_BORDER_REACTED_DEFAULT")
    s(mention, "MENTION_BACKGROUND MESSAGE_HIGHLIGHT_BACKGROUND_DEFAULT REACTION_BACKGROUND_REACTED_DEFAULT")
    s(mention_hover, "MESSAGE_HIGHLIGHT_BACKGROUND_HOVER")
    s(red, "TEXT_DANGER STATUS_DANGER")
    s(grn, "TEXT_POSITIVE STATUS_POSITIVE")
    s(yel, "TEXT_WARNING STATUS_WARNING")
    s("transparent", "SCROLLBAR_THIN_TRACK")
    s("#05090DB2", "BG_BACKDROP")

    raw = {
        **neutrals(palette),
        "PRIMARY_100": hd,
        "PRIMARY_200": tx,
        "PRIMARY_300": sub,
        "PRIMARY_360": mut,
        "PRIMARY_400": mut,
        "PRIMARY_500": bg5,
        "PRIMARY_600": bg1,
        "PRIMARY_630": bg0,
        "PRIMARY_660": bg2,
        "PRIMARY_700": bg0,
        "PRIMARY_800": bg0,
        "BLACK_500": "#05090DB2",
        "WHITE_500": hd,
        "BRAND_260": acc2,
        "BRAND_360": acc,
        "BRAND_500": btn,
        "BRAND_560": btnh,
        "RED_400": redb,
        "GREEN_360": grn,
        "GREEN_600": '#2f7d5f',
        "YELLOW_300": yel,
        "PLUM_3": hd,
        "PLUM_9": sub,
        "PLUM_10": sub,
        "PLUM_13": mut,
        "PLUM_16": bg5,
        "PLUM_17": bg3,
        "PLUM_18": bg2,
        "PLUM_20": bg1,
        "PLUM_23": bg0,
    }
    if palette.get("glass"):
        for color, keys in GLASS.items():
            s(color, keys)
        s(palette["glass"], "BACKGROUND_FLOATING BACKGROUND_NESTED_FLOATING POPUP_BG POPOUT_GREY MOBILE_ACTIONSHEET_BACKGROUND MOBILE_ACTIONSHEET_GRADIENT_BACKGROUND_DEFAULT MOBILE_FLOATINGBAR_BACKGROUND MOBILE_FLOATING_ACCESSORY_BACKGROUND MOBILE_ALERT_BACKGROUND_DEFAULT MOBILE_TOAST_BACKGROUND_DEFAULT MOBILE_COACHMARK_BACKGROUND_DEFAULT")

    return {"semanticColors": {key: [g[key]] for key in sorted(g)}, "rawColors": raw}


def variant(name, palette):
    """Only keeps what differs from the default palette"""
    result = {"name": name}
    base = colors(PALETTES[None])
    for group, values in colors(palette).items():
        result[group] = {k: v for k, v in values.items() if v != base[group].get(k)}
    for key in ("effect", "background"):
        if key in palette:
            result[key] = palette[key]
    return result


theme = {
    "name": "Rainfall",
    "description": "Rainy night slate with soft sky-blue accents",
    "authors": [{"name": "XXmadr"}],
    **colors(PALETTES[None]),
    "effect": {"type": "rain", **PALETTES[None]["effect"]},
    "icons": {"name": "Liquid Glass", "url": ICONS},
    "variants": [variant(name, palette) for name, palette in PALETTES.items() if name],
    "spec": 2,
}

if __name__ == "__main__":
    Path(__file__).with_name("rainfall.json").write_text(json.dumps(theme, indent=2) + "\n")
