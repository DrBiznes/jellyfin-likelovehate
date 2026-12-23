# LikeLoveHate

Jellyfin 12.4 plugin (.NET 10) adding Like, Love and Hate reactions. `PLAN.md` is the roadmap.

- Web UI: `Jellyfin.Plugin.LikeLoveHate/ClientScript/reactions.js`, plain JavaScript with no build step, embedded in the DLL.
- Server: `Api/ReactionsController.cs`, `Data/ReactionRepository.cs`.
- Reaction collections: `Collections/`. `ReactionCollections.cs` holds the rules; they update about 3 seconds after a reaction or settings change.
- Release notes live in the `changelog` field of `build.yaml`. Publishing steps: `PUBLISHING.md`.

## Build and test

`dotnet` and Docker are not installed on the system. Use the script, which keeps its own SDK, Jellyfin 12.4 server, ffmpeg, File Transformation plugin and test media in the gitignored `dev/local/`:

```bash
dev/testserver.sh start   # build this checkout, install, run (run it in the background)
dev/testserver.sh seed    # sample users and reactions on the test movie
dev/testserver.sh build   # build only; warnings are errors
dev/testserver.sh reset   # fresh server data, keeps downloads
```

There are no unit tests. `node --check` catches syntax errors in `reactions.js`; everything else is checked in the browser.

- Web client: http://127.0.0.1:8196/web/, user `tester`, password in `dev/local/test-password.txt` (generated, local only).
- After any change, stop the server and run `start` again, then reload the page. `curl -s http://127.0.0.1:8196/LikeLoveHate/ClientScript` shows the script being served.
- The first run downloads anything missing (a few hundred MB, checksums pinned in the script). Ask before downloading.
- On "Server Mismatch" in the browser after a `reset`, choose "Connect Anyway".
- Jellyfin skips media under a dot-folder, so test data cannot move into one.
- When scripting the API: the port answers briefly before startup finishes, so wait until sign-in works. Signing in again with the same `DeviceId` revokes the earlier token.

## Testing the web UI

- Layout: `localStorage.setItem('layout', 'tv')` then reload. `localStorage.removeItem('layout')` restores the default. Restore it when done.
- TV remote: arrow keys and Return. Jellyfin's TV focus mark is the `show-focus` class.
- Cover the item page (movie and series), the player, Dark and Light themes, and phone width.
- The player controls hide after a few seconds (not while the Rate picker is open), and keys then seek or pause instead. Send the whole key sequence in one action, and check focus with `document.activeElement`.
- In the player, Space is Jellyfin's play/pause even with a button focused. Return presses the button. Inside the Rate picker both press the focused option.
- CSS transitions can stall while the browser pane is hidden. Take a screenshot before reading computed styles.

## Conventions

- Use Jellyfin's own classes, icons and `--jf-palette-*` theme variables. Load nothing from outside the server.
- Jellyfin caches old pages in the DOM, so scope queries to `:not(.hide)` pages and to `data-llh-item`.
