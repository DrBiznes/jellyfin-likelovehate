(function () {
    'use strict';

    // Reaction definitions (colors updated from server config)
    var REACTIONS = {
        1: { name: 'Like', icon: 'thumb_up', color: '#4fc3f7' },
        2: { name: 'Love', color: '#e040fb' }, // drawn below: Jellyfin's icon font has no double thumb
        3: { name: 'Hate', icon: 'thumb_down', color: '#ef5350' }
    };

    // Two thumbs on the icon font's 24x24 grid: Material's thumb_up in front, and
    // the part of a second one that shows behind it.
    var LOVE_SVG = '<svg class="llh-love-svg" viewBox="0 0 24 24" fill="currentColor" focusable="false">' +
        '<path transform="translate(0 6.5) scale(.75)" d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/>' +
        '<path d="M16.63 1.75l.8.8c.2.2.33.49.33.79l-.02.24L17.02 7h4.73c.83 0 1.5.67 1.5 1.5V10c0 .2-.04.38-.1.55l-2.27 5.29c-.23.54-.76.91-1.38.91h-1V14c0-1.52-1.23-2.75-2.75-2.75h-3.2l.46-2.2.03-.4c0-.6-.24-1.15-.64-1.55l-.71-.41z"/>' +
        '</svg>';

    // The drawn icon sits in the same span as a font icon, so it takes the size
    // and color Jellyfin gives its own icons
    function getIconHTML(type, className) {
        return '<span class="material-icons' + (className ? ' ' + className : '') + '" aria-hidden="true">' +
            (REACTIONS[type].icon || LOVE_SVG) + '</span>';
    }

    // Shared state. Reactions are cached per item; every button, count and list
    // carries the item it belongs to, so cached (hidden) pages never cross over.
    var stateByItem = {};    // itemId -> { reactions, likes, loves, hates }
    var resolvedIds = {};    // raw item id -> Promise of the id reactions are stored under
    var pendingClicks = {};  // itemId -> true while a reaction is being saved
    var settingsPromise = null;
    var reactOnCollections = false;

    function authHeaders() {
        return { 'Authorization': 'MediaBrowser Token="' + ApiClient.accessToken() + '"' };
    }

    function normalizeId(id) {
        return String(id || '').replace(/-/g, '').toLowerCase();
    }

    // Fetch configured colors and options from server (once)
    function fetchSettings() {
        if (!settingsPromise) {
            settingsPromise = fetch(ApiClient.getUrl('LikeLoveHate/Colors'))
                .then(function (response) { return response.json(); })
                .then(function (settings) {
                    if (settings.likeColor) REACTIONS[1].color = settings.likeColor;
                    if (settings.loveColor) REACTIONS[2].color = settings.loveColor;
                    if (settings.hateColor) REACTIONS[3].color = settings.hateColor;
                    reactOnCollections = settings.reactOnCollections === true;
                })
                .catch(function () { /* keep the defaults */ });
        }
        return settingsPromise;
    }

    // Episodes share their series' reactions
    function resolveItem(rawId) {
        if (!resolvedIds[rawId]) {
            resolvedIds[rawId] = ApiClient.getItem(ApiClient.getCurrentUserId(), rawId)
                .then(function (item) {
                    return {
                        id: item.Type === 'Episode' && item.SeriesId ? item.SeriesId : rawId,
                        type: item.Type
                    };
                })
                .catch(function () {
                    delete resolvedIds[rawId];
                    return { id: rawId, type: null };
                });
        }
        return resolvedIds[rawId];
    }

    // Only media pages get reactions, not people, artists, genres, studios or
    // folders. Collections and playlists hold media rather than being media, so
    // they get reactions only when the server option allows it.
    var MEDIA_TYPES = ['Movie', 'Series', 'Season', 'Episode', 'Video', 'MusicVideo', 'Trailer',
        'Audio', 'MusicAlbum', 'AudioBook', 'Book', 'Photo'];
    var LIST_TYPES = ['BoxSet', 'Playlist'];

    // An item that could not be looked up gets none: Jellyfin cannot show its page either
    function canReact(item) {
        if (LIST_TYPES.indexOf(item.type) !== -1) return reactOnCollections;
        return MEDIA_TYPES.indexOf(item.type) !== -1;
    }

    // ─── CSS ───────────────────────────────────────────────────────────────
    var style = document.createElement('style');
    style.textContent = [
        /* ── Detail page header icon buttons ─────────────────── */
        /* Three more buttons can push the row off both edges of a phone */
        '.layout-mobile .mainDetailButtons {',
        '    flex-wrap: wrap;',
        '}',
        '.llh-header-btn {',
        '    position: relative;',
        '    transition: all 0.2s ease;',
        '}',
        '.llh-header-btn .detailButton-icon {',
        '    transition: color 0.2s ease;',
        '}',
        '.llh-header-btn.llh-active .detailButton-icon {',
        '    color: var(--llh-color) !important;',
        '}',
        /* The TV layout fills the focused button with blue, which a reaction
           color can disappear into, so a selected icon keeps a plain backing */
        '.llh-header-btn.llh-active.show-focus:focus .detailButton-icon {',
        '    border-radius: 50%;',
        '    background: var(--jf-palette-background-paper, #202020);',
        '    box-shadow: 0 0 0 0.2em var(--jf-palette-background-paper, #202020);',
        '}',
        '@media (hover: hover) {',
        '    .llh-header-btn:hover .detailButton-icon {',
        '        color: var(--llh-color) !important;',
        '        opacity: 0.8;',
        '    }',
        '}',
        /* Drawn Love icon, one font-size square like the font icons */
        '.llh-love-svg {',
        '    display: block;',
        '    width: 1em;',
        '    height: 1em;',
        '}',

        /* ── Video player OSD icon buttons ───────────────────── */
        '.llh-osd-btn {',
        '    transition: all 0.2s ease;',
        '}',
        '.llh-osd-btn .material-icons {',
        '    transition: color 0.2s ease;',
        '}',
        '.llh-osd-btn.llh-active .material-icons {',
        '    color: var(--llh-color) !important;',
        '}',
        '.llh-osd-btn:hover .material-icons {',
        '    color: var(--llh-color) !important;',
        '    opacity: 0.85;',
        '}',

        /* Outside the TV layout (show-focus) Jellyfin draws no focus mark here */
        '.llh-header-btn:focus-visible:not(.show-focus),',
        '.llh-osd-btn:focus-visible:not(.show-focus) {',
        '    outline: 2px solid var(--jf-palette-primary-main, #00a4dc) !important;', /* beats Jellyfin's "none" */
        '    outline-offset: -2px;',
        '}',

        /* ── Detail page summary section ─────────────────────── */
        /* Colors come from Jellyfin's theme; the fallbacks are its Dark values */
        '.llh-container {',
        '    position: relative;',
        '}',
        '.llh-section-buttons {',
        '    display: flex;',
        '    margin: 0 -0.75em;', /* line the icons up with the heading */
        '}',
        '.llh-counts {',
        '    display: flex;',
        '    flex-wrap: wrap;',
        '    gap: 1.5em;',
        '    margin: 0.5em 0 1em;',
        '    color: var(--jf-palette-text-secondary, currentColor);',
        '}',
        '.llh-count-item {',
        '    display: inline-flex;',
        '    align-items: center;',
        '    gap: 0.5em;',
        '}',
        '.llh-icon {',
        '    display: inline-flex;',
        '    color: var(--llh-color);',
        '}',
        '.llh-icon .material-icons {',
        '    font-size: 1.25em;',
        '}',
        '.llh-people {',
        '    display: flex;',
        '    flex-wrap: wrap;',
        '    gap: 0.8em;',
        '}',
        '.llh-person {',
        '    position: relative;',
        '    width: 2.75em;',
        '    height: 2.75em;',
        '    margin: 0;',
        '    padding: 0;',
        '    border: 0;',
        '    border-radius: 50%;',
        '    background: none;',
        '    color: inherit;',
        '    font: inherit;',
        '    cursor: pointer;',
        '}',
        '.llh-person:focus {',
        '    outline: 2px solid var(--jf-palette-primary-main, #00a4dc);',
        '    outline-offset: 2px;',
        '}',
        '.llh-person:focus:not(:focus-visible) {',
        '    outline: none;',
        '}',
        '.llh-avatar {',
        '    display: flex;',
        '    align-items: center;',
        '    justify-content: center;',
        '    width: 100%;',
        '    height: 100%;',
        '    overflow: hidden;',
        '    border-radius: 50%;',
        '    background: var(--jf-palette-Avatar-defaultBg, #757575);',
        '    color: var(--jf-palette-text-primary, #fff);',
        '    font-size: 1.1em;',
        '    font-weight: 500;',
        '}',
        '.llh-avatar img {',
        '    width: 100%;',
        '    height: 100%;',
        '    object-fit: cover;',
        '}',
        '.llh-badge {',
        '    position: absolute;',
        '    right: -0.35em;',
        '    bottom: -0.25em;',
        '    display: flex;',
        '    align-items: center;',
        '    justify-content: center;',
        '    width: 1.45em;',
        '    height: 1.45em;',
        '    border-radius: 50%;',
        '    background: var(--jf-palette-background-paper, #202020);',
        '}',
        '.llh-badge .llh-icon {',
        '    font-size: 0.65em;',
        '}',
        '.llh-tip {',
        '    position: absolute;',
        '    z-index: 1;',
        '    box-sizing: border-box;',
        '    max-width: 100%;',
        '    padding: 0.5em 0.75em;',
        '    border: 1px solid var(--jf-palette-divider, rgba(255, 255, 255, 0.12));',
        '    border-radius: var(--jf-shape-borderRadius, 4px);',
        '    background: var(--jf-palette-background-paper, #202020);',
        '    color: var(--jf-palette-text-primary, #fff);',
        '    box-shadow: var(--jf-shadows-8, 0 5px 10px rgba(0, 0, 0, 0.3));',
        '    font-size: 0.875em;',
        '    white-space: nowrap;',
        '    pointer-events: none;',
        '}',
        '.llh-tip-name {',
        '    overflow: hidden;',
        '    text-overflow: ellipsis;',
        '    font-weight: 600;',
        '}',
        '.llh-tip-detail {',
        '    color: var(--jf-palette-text-secondary, currentColor);',
        '}',
        '.llh-sr-only {',
        '    position: absolute;',
        '    width: 1px;',
        '    height: 1px;',
        '    overflow: hidden;',
        '    clip: rect(0 0 0 0);',
        '    white-space: nowrap;',
        '}'
    ].join('\n');
    document.head.appendChild(style);

    // ─── DOM helpers ───────────────────────────────────────────────────────

    function createElement(tag, className, text) {
        var el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function createReactionIcon(reactionType) {
        var icon = createElement('span', 'llh-icon');
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = getIconHTML(reactionType);
        return icon;
    }

    // ─── API helpers ───────────────────────────────────────────────────────

    async function requestJson(path, method) {
        var response = await fetch(ApiClient.getUrl(path), {
            method: method || 'GET',
            headers: authHeaders()
        });
        if (!response.ok) throw new Error(path + ' returned ' + response.status);
        return response.json();
    }

    async function loadState(itemId) {
        try {
            var data = await requestJson('LikeLoveHate/Item/' + itemId);
            stateByItem[itemId] = data;
            render(itemId);
        } catch (error) {
            console.error('[LikeLoveHate] Error loading reactions:', error);
        }
    }

    // The server takes the user from the login token
    async function sendReaction(itemId, reactionType) {
        await requestJson('LikeLoveHate/React?itemId=' + itemId + '&reaction=' + reactionType, 'POST');
    }

    async function removeReaction(itemId) {
        await requestJson('LikeLoveHate/Reaction?itemId=' + itemId, 'DELETE');
    }

    // ─── State and rendering ───────────────────────────────────────────────

    function getMyReaction(itemId) {
        var data = stateByItem[itemId];
        if (!data) return 0;
        var userId = normalizeId(ApiClient.getCurrentUserId());
        var mine = (data.reactions || []).find(function (r) {
            return normalizeId(r.userId) === userId;
        });
        return mine ? mine.reaction : 0;
    }

    // Update every control on the page that belongs to this item
    function render(itemId) {
        var data = stateByItem[itemId];
        if (!data) return;

        var mine = getMyReaction(itemId);
        var selector = '[data-llh-item="' + itemId + '"]';

        document.querySelectorAll('button' + selector).forEach(function (btn) {
            var active = Number(btn.dataset.llhType) === mine;
            btn.classList.toggle('llh-active', active);
            btn.setAttribute('aria-pressed', active);
        });

        document.querySelectorAll('.llh-container' + selector).forEach(function (section) {
            renderSummary(section, data);
        });
    }

    async function onReactionClick(event) {
        event.preventDefault();
        event.stopPropagation();

        var itemId = event.currentTarget.dataset.llhItem;
        var type = Number(event.currentTarget.dataset.llhType);
        if (pendingClicks[itemId]) return;
        pendingClicks[itemId] = true;

        try {
            if (!stateByItem[itemId]) await loadState(itemId);
            if (getMyReaction(itemId) === type) {
                await removeReaction(itemId);
            } else {
                await sendReaction(itemId, type);
            }
            await loadState(itemId);
        } catch (error) {
            console.error('[LikeLoveHate] Error saving reaction:', error);
        } finally {
            delete pendingClicks[itemId];
        }
    }

    function bindReactionButton(btn, itemId, type) {
        btn.dataset.llhItem = itemId;
        btn.dataset.llhType = type;
        btn.addEventListener('click', onReactionClick);
    }

    // ─── Header buttons (detail page, next to favorite/trailer) ────────────
    // Uses insertAdjacentHTML for proper custom element registration

    function getHeaderButtonHTML(type) {
        var def = REACTIONS[type];

        return '<button is="emby-button" type="button" class="button-flat detailButton llh-header-btn llh-header-' + type + '" ' +
            'style="--llh-color:' + def.color + '" title="' + def.name + '" aria-pressed="false">' +
            '<div class="detailButton-content">' + getIconHTML(type, 'detailButton-icon') + '</div>' +
            '</button>';
    }

    // Love, Like, Hate, in front of `before` or at the end of the container
    function addHeaderButtons(container, before, itemId) {
        [2, 1, 3].forEach(function (type) {
            if (before) {
                before.insertAdjacentHTML('beforebegin', getHeaderButtonHTML(type));
            } else {
                container.insertAdjacentHTML('beforeend', getHeaderButtonHTML(type));
            }
            bindReactionButton(container.querySelector('.llh-header-' + type), itemId, type);
        });
    }

    // ─── OSD buttons (video player bottom bar) ─────────────────────────────
    // Uses insertAdjacentHTML approach from InPlayerEpisodePreview plugin

    function getOsdButtonHTML(type) {
        var def = REACTIONS[type];
        return '<button is="paper-icon-button-light" type="button" class="llh-osd-btn llh-osd-' + type + ' autoSize" ' +
            'style="--llh-color:' + def.color + '" title="' + def.name + '" aria-pressed="false">' +
            getIconHTML(type, 'xlargePaperIconButton') + '</button>';
    }

    function createOsdButtons(anchor, itemId) {
        // Insert after the favorite button in reverse order, since afterend stacks them.
        // Desired visual order: Love, Like, Hate
        [3, 1, 2].forEach(function (type) {
            anchor.insertAdjacentHTML('afterend', getOsdButtonHTML(type));
            bindReactionButton(anchor.parentNode.querySelector('.llh-osd-' + type), itemId, type);
        });
    }

    // ─── Summary section (detail page) ─────────────────────────────────────
    // The header buttons are the controls; this only shows who reacted how.

    function createReactionsPanel(itemId) {
        var section = createElement('div', 'llh-container verticalSection detailVerticalSection hide');
        section.dataset.llhItem = itemId;
        section.appendChild(createElement('h2', 'sectionTitle sectionTitle-cards', 'Reactions'));

        // Stand-in for the header row on items where Jellyfin hides it
        // (Live TV programs that are not airing right now)
        var standIn = createElement('div', 'llh-section-buttons focuscontainer-x hide');
        section.appendChild(standIn);
        addHeaderButtons(standIn, null, itemId);

        section.appendChild(createElement('div', 'llh-counts'));
        section.appendChild(createElement('div', 'llh-people focuscontainer-x'));

        var tip = createElement('div', 'llh-tip hide');
        tip.setAttribute('aria-hidden', 'true'); // the avatar's label says the same
        tip.appendChild(createElement('div', 'llh-tip-name'));
        tip.appendChild(createElement('div', 'llh-tip-detail'));
        section.appendChild(tip);

        return section;
    }

    // Nothing to show means no section at all, unless it has to hold the buttons.
    // Only touches the DOM when something changes, so the observer settles.
    function updateSectionVisibility(section) {
        var page = section.closest('.itemDetailPage');
        var row = page && page.querySelector('.mainDetailButtons');
        var needsButtons = !!row && row.classList.contains('hide');
        var hasReactions = !!section.querySelector('.llh-person');

        section.querySelector('.llh-section-buttons').classList.toggle('hide', !needsButtons);
        section.classList.toggle('hide', !needsButtons && !hasReactions);
    }

    function renderSummary(section, data) {
        var counts = section.querySelector('.llh-counts');
        var people = section.querySelector('.llh-people');
        var totals = { 1: data.likes || 0, 2: data.loves || 0, 3: data.hates || 0 };

        // The avatars are rebuilt, so remember which one has keyboard or remote focus
        var focused = people.contains(document.activeElement) ? document.activeElement.llhUserId : null;

        hideTip(section.querySelector('.llh-person.llh-tip-open'));
        counts.textContent = '';
        people.textContent = '';

        [2, 1, 3].forEach(function (type) {
            if (!totals[type]) return;
            var def = REACTIONS[type];
            var item = createElement('span', 'llh-count-item');
            item.style.setProperty('--llh-color', def.color);
            item.title = def.name;
            item.appendChild(createReactionIcon(type));
            item.appendChild(createElement('span', '', totals[type]));
            item.appendChild(createElement('span', 'llh-sr-only', def.name));
            counts.appendChild(item);
        });

        (data.reactions || []).forEach(function (reaction) {
            if (REACTIONS[reaction.reaction]) people.appendChild(createPerson(reaction));
        });

        updateSectionVisibility(section);

        if (focused) {
            var again = Array.from(people.children).find(function (person) {
                return person.llhUserId === focused;
            });
            if (again) again.focus();
        }
    }

    function createPerson(reaction) {
        var def = REACTIONS[reaction.reaction];
        var name = reaction.userName || 'User';
        var detail = def.name;
        if (reaction.timestamp) detail += ' · ' + new Date(reaction.timestamp).toLocaleDateString();

        var person = createElement('button', 'llh-person');
        person.type = 'button';
        person.style.setProperty('--llh-color', def.color);
        person.setAttribute('aria-label', name + ', ' + detail);
        person.llhTip = { name: name, detail: detail };
        person.llhUserId = reaction.userId;

        // The initial stays unless the user's profile picture loads
        var avatar = createElement('span', 'llh-avatar', (Array.from(name.trim())[0] || '?').toUpperCase());
        avatar.setAttribute('aria-hidden', 'true');
        if (reaction.userId) {
            var img = new Image();
            img.alt = '';
            img.onload = function () {
                avatar.textContent = '';
                avatar.appendChild(img);
            };
            img.src = ApiClient.getUserImageUrl(reaction.userId, { type: 'Primary', maxWidth: 48 });
        }
        person.appendChild(avatar);

        var badge = createElement('span', 'llh-badge');
        badge.appendChild(createReactionIcon(reaction.reaction));
        person.appendChild(badge);

        // Hover with a mouse, keyboard focus, or tap
        person.addEventListener('pointerenter', function (event) {
            if (event.pointerType === 'mouse') showTip(person);
        });
        person.addEventListener('pointerleave', function (event) {
            if (event.pointerType === 'mouse') hideTip(person);
        });
        person.addEventListener('focus', function () { showTip(person); });
        person.addEventListener('blur', function () { hideTip(person); });
        // Some touch browsers do not focus a button when it is tapped
        person.addEventListener('click', function () { showTip(person); });
        person.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') hideTip(person);
        });

        return person;
    }

    // One tooltip per section, kept inside the section's left and right edges
    var openPerson = null;

    function showTip(person) {
        if (openPerson !== person) hideTip(openPerson);
        var section = person.closest('.llh-container');
        var tip = section.querySelector('.llh-tip');
        tip.querySelector('.llh-tip-name').textContent = person.llhTip.name;
        tip.querySelector('.llh-tip-detail').textContent = person.llhTip.detail;
        tip.classList.remove('hide');

        var left = person.offsetLeft + (person.offsetWidth - tip.offsetWidth) / 2;
        tip.style.left = Math.max(0, Math.min(left, section.clientWidth - tip.offsetWidth)) + 'px';
        tip.style.top = (person.offsetTop - tip.offsetHeight - 8) + 'px';

        person.classList.add('llh-tip-open');
        openPerson = person;
    }

    function hideTip(person) {
        if (!person || !person.classList.contains('llh-tip-open')) return;
        person.classList.remove('llh-tip-open');
        var section = person.closest('.llh-container');
        if (section) section.querySelector('.llh-tip').classList.add('hide');
        if (openPerson === person) openPerson = null;
    }

    // A tap elsewhere closes the tooltip even where it does not move focus
    document.addEventListener('pointerdown', function (event) {
        if (openPerson && !openPerson.contains(event.target)) hideTip(openPerson);
    }, true);

    // ─── Mounting ──────────────────────────────────────────────────────────
    // Jellyfin's web client renders the item page and the video player as cached
    // views inside its React app. Old views stay in the DOM with the .hide class.

    // Item id from the current route, e.g. #/details?id=xxx
    function getRouteItemId() {
        var hash = window.location.hash;
        var query = hash.indexOf('?');
        if (!/^#!?\/details(\?|$)/.test(hash) || query === -1) return null;
        return new URLSearchParams(hash.slice(query + 1)).get('id');
    }

    async function mountDetail(page) {
        // llhRawId is stamped on viewshow; the route is the fallback for a page
        // that was already showing when this script loaded.
        var rawId = page.llhRawId || getRouteItemId();
        if (!rawId || page.llhMounted === rawId) return;

        var buttons = page.querySelector('.mainDetailButtons');
        var section = page.querySelector('.detailPagePrimaryContent .detailSection');
        if (!buttons || !section) return;

        page.llhMounted = rawId;
        var item = await resolveItem(rawId);
        await fetchSettings();
        if (page.llhMounted !== rawId) return;

        page.querySelectorAll('.llh-header-btn, .llh-container').forEach(function (el) { el.remove(); });
        page.llhItemId = null;
        if (!canReact(item)) return;

        var itemId = item.id;
        addHeaderButtons(buttons, buttons.querySelector('.btnMoreCommands'), itemId);
        section.appendChild(createReactionsPanel(itemId));
        page.llhItemId = itemId;
        loadState(itemId);
    }

    async function mountOsd(osd) {
        // Jellyfin keeps the playing item's id on the player's favorite button
        var anchor = osd.querySelector('.buttons .btnUserRating');
        if (!anchor) return;

        var rawId = anchor.getAttribute('data-id');
        if (osd.llhMounted === rawId) return;
        osd.llhMounted = rawId;

        var removeButtons = function () {
            osd.querySelectorAll('.llh-osd-btn').forEach(function (el) { el.remove(); });
        };

        if (!rawId) {
            removeButtons();
            return;
        }

        var itemId = (await resolveItem(rawId)).id;
        await fetchSettings();
        if (osd.llhMounted !== rawId) return;

        removeButtons();
        createOsdButtons(anchor, itemId);
        loadState(itemId);
    }

    function sync() {
        if (!window.ApiClient || !ApiClient.getCurrentUserId()) return;
        document.querySelectorAll('.itemDetailPage:not(.hide)').forEach(mountDetail);
        // Jellyfin shows or hides the header row once the item has loaded
        document.querySelectorAll('.itemDetailPage:not(.hide) .llh-container').forEach(updateSectionVisibility);
        document.querySelectorAll('#videoOsdPage:not(.hide) .videoOsdBottom').forEach(mountOsd);
    }

    // Throttled, not debounced: the player mutates the DOM continuously
    var syncTimer = null;

    function scheduleSync() {
        if (syncTimer) return;
        syncTimer = setTimeout(function () {
            syncTimer = null;
            sync();
        }, 200);
    }

    // ─── Event Listeners ──────────────────────────────────────────────────

    // 1. ViewShow: Jellyfin's navigation event
    document.addEventListener('viewshow', function (event) {
        var page = event.target;
        if (page.classList && page.classList.contains('itemDetailPage')) {
            var params = event.detail && event.detail.params;
            if (params && params.id) page.llhRawId = params.id;
            // Coming back to a cached page: reactions may have changed in the player
            if (page.llhItemId) loadState(page.llhItemId);
        }
        scheduleSync();
    });

    // 2. MutationObserver: catches async rendering and the player changing items
    new MutationObserver(scheduleSync).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-id']
    });

    // Initial load
    scheduleSync();

})();
