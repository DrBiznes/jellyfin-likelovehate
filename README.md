# 👍 LikeLoveHate — Jellyfin Plugin

A Jellyfin plugin that adds **Like**, **Love**, and **Hate** reaction buttons to media item detail pages using Google Material Design icons.

![Jellyfin](https://img.shields.io/badge/Jellyfin-12.4-00a4dc?style=flat-square&logo=jellyfin)
![.NET](https://img.shields.io/badge/.NET-10.0-512bd4?style=flat-square&logo=dotnet)
![License](https://img.shields.io/badge/License-GPL--3.0-blue?style=flat-square)

## Features

- 🎯 **Three reactions** — Like (👍), Love (👍👍), Hate (👎) with Material Design icons
- 💉 **Auto-injected UI** — Reaction buttons appear on every media detail page
- 👥 **Community reactions** — See what other users on your server thought
- 📊 **Aggregate counts** — Like/Love/Hate totals at a glance
- 🔄 **Toggle behavior** — Click again to remove your reaction
- 📦 **JSON export** — Export all reaction data from the config page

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

**Reaction values:** `1` = Like, `2` = Love, `3` = Hate

## Configuration

In the Jellyfin dashboard under **Plugins → LikeLoveHate**:
- **Activity logging** — Toggle whether reactions are logged to the server log
- **Export** — Download all reaction data as a JSON file

## License

This plugin is licensed under the [GNU General Public License v3.0](LICENSE).
