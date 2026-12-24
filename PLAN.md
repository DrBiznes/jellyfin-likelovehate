# LikeLoveHate roadmap

Status as of 2026-12-24. Steps are in priority order.

## Where we are

- **Released:** v1.5.1.0, a small bugfix: no Rate button in the player during Live TV. v1.5.0.0 brought step 2.5 (one Rate button), reactions only on media pages, and seasons counting toward their series in collections. v1.4.0.0 brought Jellyfin 12.4 support, API authorization and safe reaction storage. v1.3.1.0 stays listed for Jellyfin 10.x.
- **Also in 1.4.0.0:** the item page follows Jellyfin's theme. The three buttons appear once, in the header row, and the Reactions section is a summary of counts and avatars. Tested in Dark and Light at desktop and emulated phone widths.
- **Steps 1 (polish) and 2 (reaction collections) are done**, also part of 1.4.0.0.
- **Now:** testing 1.4.0.0 on a live server.
- **Next:** step 3, the "How was it?" prompt.

| Step | What | Depends on |
|------|------|------------|
| 1 ✓ | Polish: Love icon, keyboard and TV, icons, empty state | Nothing |
| 2 ✓ | Reaction collections ("Loved on …") | Nothing |
| 2.5 ✓ | One **Rate** button | Step 1 icon |
| 3 | "How was it?" prompt | Step 2.5 |
| 4 | Reactions page | Library access checks (see step 4) |
| 5 | Admin and privacy features | Step 4 for anonymous mode |

## Step 1: Polish

- [x] **Cleaner Love icon.** One drawn double thumb (inline SVG) in the header row, the player and the summary.
- [x] **Keyboard and TV use.** Tested with the TV layout and arrow keys, and with Tab on desktop:
  - [x] Rating works from the item page and the player.
  - [x] A selected header button stays readable when the TV focus box covers it. Left and Right stay in the avatar row, and avatar focus survives a refresh of the list.
  - [x] Player buttons announce selected state.
  - [x] Keyboard focus is outlined on the header and player buttons.
- [x] **Bundled icons** (done in the theme update): uses Jellyfin's own icons, no Google Fonts.
- [x] **Empty state** (done in the theme update): the section is hidden when there are no reactions.

**Done.** Not tried on a real TV or remote, or with a screen reader. In the player, Space is Jellyfin's play/pause, so Return is what rates.

## Step 2: Reaction collections

Collections that update themselves from reactions. Built on the server, so they also show up in apps that don't run our web script.

- [x] **Setting:** Off, Loved (default), Loved and Hated, or Combined.
- [x] **Rules:** Like and Love count the same. Loved needs more of them than Hates, Hated the opposite, a tie is in neither, and Combined takes anything with a reaction.
- [x] **Names** are editable. Empty means "Loved on", "Hated on" or "Rated on" plus the server name.
- [x] **Updates** a few seconds after reactions or settings change, at startup and daily.
- [x] Collections the setting no longer uses are deleted. Other collections are never touched.
- [x] A show is listed once: episodes count toward their series, and since step 2.5 seasons do too. Collections, people and playlists are left out.
- [x] The plugin's collections have no age rating, so a user with a rating limit sees the titles they are allowed instead of losing the whole collection.

**Done.** Tested on the 12.4 test server: each choice, the settings page, renaming, restart, library scan, metadata refresh, library access and rating limits. Not tried in a TV or mobile app, or with an unreadable reactions file (the code reads reactions before it changes any collection).

Worth knowing:

- The number on a collection's poster is Jellyfin's count of unwatched videos, so a show adds all its unwatched episodes to it. The show is still one entry.
- A collection that runs out of titles stays, empty, to keep its poster and description.
- Uninstalling the plugin leaves the collections. Choose Off first to remove them.
- The test server made no automatic poster for any collection, ours or hand-made.
- Users need access to Jellyfin's Collections library to see them.
- Jellyfin filters what each user sees inside a collection, so the collections need no access checks of their own.
- The plugin recognizes its collections by folder name (`LikeLoveHate loved`, `hated`, `rated`). Changing those names would orphan existing collections.

## Step 2.5: One Rate button

One **Rate** button replaces the three, and opens a small picker with Love, Like and Hate.

- [x] In the item header row and in the player.
- [x] The button shows your current reaction.
- [x] Choosing the current reaction again removes it.
- [x] The picker works with mouse, touch, keyboard and TV remote, and closes on Escape or Back.
- [x] The picker is one reusable piece (`openPicker` in `reactions.js`), because step 3 uses it.

Decided: a popover next to the button, not a Jellyfin-style menu. It takes one step and leaves the page or video visible.

**Done.** Tested on the 12.4 test server in the desktop, TV and emulated phone layouts, on the item page and in the player, in Dark and Light. Not tried on a real TV, remote, gamepad or phone, or with a screen reader.

Worth knowing:

- While open, the picker looks like a Jellyfin dialog to the player, which keeps the controls on screen.
- Opening it adds a browser history entry, so Back closes the picker instead of leaving the page.

## Step 3: "How was it?" prompt

When a movie or episode finishes, show the step 2.5 picker.

- Easy to dismiss, and never blocks the next episode.
- Skip it if you've already rated the title.
- Episodes currently count toward their series, so decide whether to ask after every episode, only after a season or series, or once until answered.
- Let each user turn it off.
- Web client only. Apps with their own interface won't show it.
- Investigate first: a reliable way to detect that playback finished on 12.4.

## Step 4: Reactions page

One page added by the plugin, with two views.

**Getting there**

- Click anyone's name in a reaction, including your own. The page opens filtered to that person.
- Open the page's link directly. It shows everyone's reactions, unfiltered.

**On the page**

- **Person view:** that person's reactions. A clear control removes the filter.
- **Everyone view:** designed to show all reactions well, for example grouped by title with counts and avatars, with sorting and filtering by reaction type.
- Names in both views are clickable and switch the filter.

**Needed to build it**

- A new endpoint that lists reactions for signed-in users, filtered by person and loaded in pages. The current full export is admin only.
- Item titles and posters for each reaction.
- **Library access checks before release.** Without them, the page would show titles from libraries a user can't open. This was listed under privacy (step 5), but this page can't ship safely without it.
- Investigate first: how a plugin adds a page that non-admins can open on 12.4. Start with how Jellyfin Enhanced adds its custom Activity tab and its other custom tabs to the web client,, and use the same method. Note how it registers the tab, handles navigation and back, and copes with Jellyfin's cached pages.

To decide:

- Names now appear in a tooltip on each avatar. Should clicking the avatar open the page, or should the tooltip hold a clickable name? On touch screens a tap currently shows the tooltip.
- Should a copied link to a person view keep the filter?
- How do people reach the page without clicking a name: a menu entry?

## Step 5: Admin and privacy

- [ ] Stats page: most loved, most hated, most active.
- [ ] Anonymous mode: others see counts but not names. Decide how this affects avatars and the reactions page. Collections never show names, but they do reveal that someone reacted.
- [ ] Library access checks everywhere else reactions are returned (built first for step 4).
- [ ] Clean up reactions for deleted users and items. Until then, a deleted user's reactions still count toward collections.

## Fix along the way

- [ ] Show a message when a reaction fails to save. Today the web page shows nothing.
- [ ] "Log reactions to activity log" is saved but never used. Make it work or remove it.
- [ ] The API accepts a reaction with a missing or unknown item ID and stores it. Collections skip these.
- [x] Reaction buttons are hidden on collection and playlist pages unless a setting turns them on. Those reactions never count toward a collection.
- [ ] Check the 1.4.0.0 collections in a TV or mobile app. It was released without this check.
- [x] Publishing keeps earlier versions in the manifest, so 10.x servers can still install 1.3.1.0.
- [ ] 1.3.1.0 still lets anyone use the API without signing in. Decide whether to release a patched 10.x version or warn users.

## Later, not scheduled

- Home screen rows and poster badges
- A "needs at least N people" setting for collections
- Optional sync between Love and Jellyfin's Favorite
- Separate ratings for seasons and episodes
- "People with your taste also loved…"
- Discord or webhook notifications
