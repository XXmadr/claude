# Rain custom settings

A modified version of [Rain](https://codeberg.org/raincord/rain), a Discord client mod for mobile. It lets you install themes from a file or by pasting them, not just from a link.

This is an unofficial version and isn't made by the Rain team.

## How to use it

You need Rain installed on your phone first.

1. In Rain's settings, turn on **Developer Settings**.
2. Open **Developer** and turn on **Load from custom URL**.
3. Paste this link into **Custom URL**:
   ```
   https://raw.githubusercontent.com/XXmadr/rain-custom-settings/main/builds/rain.min.js
   ```
4. Go back to the main Rain page and tap **Reload App**.

## Adding a theme

1. Download a theme, such as [Rainfall](themes/rainfall.json), a dark blue rainy night theme.
2. In Rain, open **Themes** and tap **+**.
3. Tap **Choose file** and pick the theme, or paste its contents.
4. Select the theme in the list.

## What's in this repo

- `themes/`: themes
- `builds/`: the ready-to-use client file
- `client/`: the source code

## Building it yourself

```sh
cd client
bun install --frozen-lockfile
node scripts/build.mjs --release-branch main --build-minify
cp dist/rain.min.js ../builds/
```

## Licence

The client is based on Rain (upstream commit `1267359794af28f118241555b8b29c8f4b6e3b07`) and uses the same licence, [MPL-2.0](client/LICENSE).
