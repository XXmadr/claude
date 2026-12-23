# claude

- `client/`: modified [Rain](https://codeberg.org/raincord/rain) client (MPL-2.0, see `client/LICENSE`), based on upstream commit `1267359794af28f118241555b8b29c8f4b6e3b07`. Adds installing themes from a file or pasted JSON.
- `builds/rain.min.js`: the built client, for Rain's "load from custom URL" setting.
- `themes/`: themes for Rain.

## Building the client

```sh
cd client
bun install --frozen-lockfile
node scripts/build.mjs --release-branch main --build-minify
cp dist/rain.min.js ../builds/
```
