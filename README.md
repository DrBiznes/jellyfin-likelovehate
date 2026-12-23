# 👍 LikeLoveHate — Jellyfin Plugin

A Jellyfin plugin that adds a **Rate** button with **Like**, **Love**, and **Hate** to media item detail pages and the video player, and builds collections from what people react to.

![Jellyfin](https://img.shields.io/badge/Jellyfin-12.4-00a4dc?style=flat-square&logo=jellyfin)
![.NET](https://img.shields.io/badge/.NET-10.0-512bd4?style=flat-square&logo=dotnet)
![License](https://img.shields.io/badge/License-GPL--3.0-blue?style=flat-square)

## Features

- 🎯 **Three reactions** — Like (👍), Love (👍👍), Hate (👎), using Jellyfin's own icons and theme
- 💉 **Auto-injected UI** — One Rate button on every detail page and in the video player. It shows your reaction
- 👥 **Community reactions** — Counts and avatars show what others on your server thought
- 🔄 **Toggle behavior** — Choose your reaction again to remove it
- 📺 **Shows** — Reactions on an episode count toward its series, and collections list a show once
- 📚 **Collections** — A "Loved on your server" collection that updates itself from reactions
- 🎨 **Colors** — Set the highlight color of each reaction
- 📦 **Backup** — Export and import reactions as JSON from the settings page

## Requirements

- Jellyfin **12.4** (for Jellyfin 10.x, use [v1.3.1.0](https://github.com/DrBiznes/jellyfin-likelovehate/releases/tag/v1.3.1.0))
- The [File Transformation](https://github.com/IAmParadox27/jellyfin-plugin-file-transformation) plugin, which injects the reaction buttons into the web UI

## Installation

### From Repository (Recommended)

1. In Jellyfin, go to **Dashboard → Plugins → Repositories**
2. Click **Add** and paste:
   ```
   https://jamino.me/jellyfin-likelovehate/manifest.json
   ```
3. Go to **Catalog**, find **LikeLoveHate**, and click **Install**
4. Restart Jellyfin

### Manual Install

1. Download the latest `.zip` from [Releases](https://github.com/DrBiznes/jellyfin-likelovehate/releases)
2. Extract `Jellyfin.Plugin.LikeLoveHate.dll` to:
   ```
   {JellyfinDataDir}/plugins/LikeLoveHate/
   ```
3. Restart Jellyfin

## Building from Source

```bash
# Clone the repo
git clone https://github.com/DrBiznes/jellyfin-likelovehate.git
cd jellyfin-likelovehate

# Build
dotnet build Jellyfin.Plugin.LikeLoveHate.sln --configuration Release
```

The DLL will be at `Jellyfin.Plugin.LikeLoveHate/bin/Release/net10.0/Jellyfin.Plugin.LikeLoveHate.dll`.

On an Apple silicon Mac, `dev/testserver.sh start` builds the plugin and runs it on a local Jellyfin test server.

## API Endpoints

All endpoints are under `/LikeLoveHate/`. Send a Jellyfin token as `Authorization: MediaBrowser Token="..."`. Reactions are always saved for the user the token belongs to.

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| `POST` | `/React` | User | Set your reaction (query: `itemId`, `reaction`) |
| `GET` | `/Item/{itemId}` | User | Get reactions + stats for an item |
| `GET` | `/MyReaction/{itemId}` | User | Get your reaction |
| `DELETE` | `/Reaction?itemId=` | User | Remove your reaction |
| `GET` | `/Export` | Admin | Download all reactions as JSON |
| `POST` | `/Import` | Admin | Merge reactions from a JSON file |
| `DELETE` | `/Wipe` | Admin | Delete all reactions |
| `GET` | `/Colors` | Public | Configured button colors |
| `GET` | `/ClientScript` | Public | The script added to the web client |

**Reaction values:** `1` = Like, `2` = Love, `3` = Hate

## Configuration

In the Jellyfin dashboard under **Plugins → LikeLoveHate**:
- **Collections** — Choose which collections are made from reactions, and name them (see below)
- **Reaction colors** — The highlight color of each reaction, for all users
- **Export / Import** — Download all reactions as a JSON file, or merge one back in
- **Wipe All Reactions** — Permanently delete every reaction
- **Log reactions to activity log** — Has no effect yet. Reactions are always written to the server log

### Collections

| Setting | Collections made | A title is included when |
|---------|------------------|--------------------------|
| Off | None | |
| Loved (default) | Loved | Like + Love outnumber Hate |
| Loved and Hated | Loved, Hated | Loved as above; Hated when Hate outnumbers Like + Love |
| Combined | Rated | It has any reaction |

Leave a name empty to use "Loved on", "Hated on" or "Rated on" followed by your server's name. Collections update a few seconds after a reaction, and the **Update reaction collections** scheduled task also runs at startup and daily.

- A show is listed once, as the series. Reactions to its seasons and episodes count toward it.
- The plugin manages what is in its collections, so titles added or removed by hand are reset. Your own collections are never touched.
- Changing the setting deletes the plugin's collections it no longer uses. Choose **Off** before uninstalling to remove them all.
- Users see only titles they have access to, and need access to Jellyfin's Collections library.

## License

This plugin is licensed under the [GNU General Public License v3.0](LICENSE).
