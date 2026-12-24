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

    // Left to right in the picker and the counts: Love, Like, Hate
    var ORDER = [2, 1, 3];

    // What goes inside an icon span; type 0 is the Rate button before you react
    function getGlyph(type) {
        return type ? REACTIONS[type].icon || LOVE_SVG : 'thumbs_up_down';
    }

    // The drawn icon sits in the same span as a font icon, so it takes the size
    // and color Jellyfin gives its own icons
    function getIconHTML(type, className) {
        return '<span class="material-icons' + (className ? ' ' + className : '') + '" aria-hidden="true">' +
            getGlyph(type) + '</span>';
    }

    // Shared state. Reactions are cached per item; every button and list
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
        /* ── Rate button: item page header and video player ──── */
        /* One more button can push the row off both edges of a phone */
        '.layout-mobile .mainDetailButtons {',
        '    flex-wrap: wrap;',
        '}',
        '.llh-rate .material-icons {',
        '    transition: color 0.2s ease;',
        '}',
        '.llh-rate.llh-active .material-icons {',
        '    color: var(--llh-color) !important;',
        '}',
        /* The TV layout fills the focused button with blue, which a reaction
           color can disappear into, so a selected icon keeps a plain backing */
        '.llh-rate.llh-active.show-focus:focus .detailButton-icon {',
        '    border-radius: 50%;',
        '    background: var(--jf-palette-background-paper, #202020);',
        '    box-shadow: 0 0 0 0.2em var(--jf-palette-background-paper, #202020);',
        '}',
        /* Drawn Love icon, one font-size square like the font icons */
        '.llh-love-svg {',
        '    display: block;',
        '    width: 1em;',
        '    height: 1em;',
        '}',

        /* ── Picker ──────────────────────────────────────────── */
        '.llh-picker {',
        '    position: absolute;',
        '    display: flex;',
        '    gap: 0.25em;',
        '    padding: 0.4em;',
        '    border: 1px solid var(--jf-palette-divider, rgba(255, 255, 255, 0.12));',
        '    border-radius: var(--jf-shape-borderRadius, 4px);',
        '    background: var(--jf-palette-background-paper, #202020);',
        '    color: var(--jf-palette-text-primary, #fff);',
        '}',
        '.llh-option.emby-button {',
        '    flex-direction: column;',
        '    gap: 0.4em;',
        '    min-width: 4.5em;',
        '    margin: 0;',
        '    padding: 0.6em 0.5em;',
        '    border-radius: var(--jf-shape-borderRadius, 4px);',
        '    font-weight: 500;',
        '}',
        '.llh-option .material-icons {',
        '    font-size: 1.8em;',
        '}',
        '.llh-option.llh-active .material-icons {',
        '    color: var(--llh-color);',
        '}',
        '@media (hover: hover) {',
        '    .llh-option:hover {',
        '        background: var(--jf-palette-action-hover, rgba(255, 255, 255, 0.08));',
        '    }',
        '    .llh-option:hover .material-icons {',
        '        color: var(--llh-color);',
        '    }',
        '}',
        /* Same mark in every layout: Jellyfin's own TV one grows the button
           out of the picker and fills it with blue */
        '.llh-picker .llh-option.show-focus:focus {',
        '    transform: none;',
        '    background: transparent;',
        '    color: inherit;',
        '}',
        /* The current reaction is filled; an outline only ever means focus */
        '.llh-picker .llh-option.llh-active {',
        '    background: var(--jf-palette-action-selected, rgba(255, 255, 255, 0.16)) !important;',
        '}',

        /* Outside the TV layout (show-focus) Jellyfin draws no focus mark here */
        '.llh-option:focus-visible,',
        '.llh-option.show-focus:focus,',
        '.llh-rate:focus-visible:not(.show-focus) {',
        '    outline: 2px solid var(--jf-palette-primary-main, #00a4dc) !important;', /* beats Jellyfin's "none" */
        '    outline-offset: -2px;',
        '}',

        /* ── Detail page summary section ─────────────────────── */
        /* Colors come from Jellyfin's theme; the fallbacks are its Dark values */
        '.llh-container {',
        '    position: relative;',
        '}',
        '.llh-section-button {',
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

        document.querySelectorAll('.llh-rate' + selector).forEach(function (btn) {
            var label = mine ? 'Rated ' + REACTIONS[mine].name : 'Rate';
            btn.classList.toggle('llh-active', mine !== 0);
            btn.style.setProperty('--llh-color', mine ? REACTIONS[mine].color : '');
            btn.title = label;
            btn.setAttribute('aria-label', label);
            btn.querySelector('.material-icons').innerHTML = getGlyph(mine);
        });

        if (picker && picker.itemId === itemId) markOptions();

        document.querySelectorAll('.llh-container' + selector).forEach(function (section) {
            renderSummary(section, data);
        });
    }

    async function saveReaction(itemId, type, remove) {
        if (pendingClicks[itemId]) return;
        pendingClicks[itemId] = true;

        try {
            if (remove) {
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

    // ─── Rate button ───────────────────────────────────────────────────────
    // Uses insertAdjacentHTML for proper custom element registration

    function getRateButtonHTML(is, className, content) {
        return '<button is="' + is + '" type="button" class="llh-rate ' + className + '" title="Rate" ' +
            'aria-label="Rate" aria-haspopup="dialog" aria-expanded="false">' + content + '</button>';
    }

    function bindRateButton(btn, itemId) {
        btn.dataset.llhItem = itemId;
        btn.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            openPicker(btn, itemId);
        });
    }

    // Item page: in front of `before`, or at the end of the container
    function addHeaderButton(container, before, itemId) {
        var html = getRateButtonHTML('emby-button', 'button-flat detailButton',
            '<div class="detailButton-content">' + getIconHTML(0, 'detailButton-icon') + '</div>');
        if (before) {
            before.insertAdjacentHTML('beforebegin', html);
        } else {
            container.insertAdjacentHTML('beforeend', html);
        }
        bindRateButton(container.querySelector('.llh-rate'), itemId);
    }

    // Video player: after the favorite button
    function addOsdButton(anchor, itemId) {
        anchor.insertAdjacentHTML('afterend',
            getRateButtonHTML('paper-icon-button-light', 'autoSize', getIconHTML(0, 'xlargePaperIconButton')));
        bindRateButton(anchor.nextElementSibling, itemId);
    }

    // ─── Picker ────────────────────────────────────────────────────────────
    // Love, Like and Hate in a small popover next to the button that opened it.
    // It has the structure of a Jellyfin dialog (.dialogContainer > .dialog.opened),
    // which is how the player knows to keep its controls up and leave Back alone.

    var picker = null; // { layer, box, anchor, itemId } while open

    function openPicker(anchor, itemId) {
        closePicker();

        var layer = createElement('div', 'dialogContainer');
        var box = createElement('div', 'dialog opened focuscontainer llh-picker');
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'Rate');
        layer.appendChild(box);
        document.body.appendChild(layer);

        // Jellyfin adds the emby-button class too, but only after the picker has been measured
        ORDER.forEach(function (type) {
            box.insertAdjacentHTML('beforeend',
                '<button is="emby-button" type="button" class="emby-button button-flat llh-option" data-llh-type="' + type + '">' +
                getIconHTML(type) + '<span>' + REACTIONS[type].name + '</span></button>');
            var option = box.lastElementChild;
            option.style.setProperty('--llh-color', REACTIONS[type].color);
            option.addEventListener('click', function () {
                // Go by what the picker showed, so the click does what it looked like it would
                var remove = option.classList.contains('llh-active');
                closePicker();
                saveReaction(itemId, type, remove);
            });
        });

        // A click anywhere else only closes it
        layer.addEventListener('click', function (event) {
            if (event.target === layer) closePicker();
        });
        // Back from a remote control app arrives as a command, not a key
        box.addEventListener('command', function (event) {
            if (event.detail.command !== 'back') return;
            event.preventDefault();
            event.stopPropagation();
            closePicker();
        });

        picker = { layer: layer, box: box, anchor: anchor, itemId: itemId };
        anchor.setAttribute('aria-expanded', 'true');
        markOptions();
        placePicker();
        (box.querySelector('.llh-active') || box.firstElementChild).focus({ preventScroll: true });
        wakePlayer(anchor);

        // The browser's or phone's Back closes the picker instead of leaving the page
        history.pushState(Object.assign({}, history.state, { llhPicker: true }), '');
    }

    function closePicker() {
        if (!picker) return;
        var anchor = picker.anchor;
        picker.layer.remove();
        picker = null;

        anchor.setAttribute('aria-expanded', 'false');
        anchor.focus({ preventScroll: true });
        wakePlayer(anchor);

        // Drop the history entry made on opening, unless Back or a new page already has
        if (history.state && history.state.llhPicker) history.back();
    }

    function markOptions() {
        var mine = getMyReaction(picker.itemId);
        picker.box.querySelectorAll('.llh-option').forEach(function (option) {
            var active = Number(option.dataset.llhType) === mine;
            option.classList.toggle('llh-active', active);
            option.setAttribute('aria-pressed', active);
        });
    }

    // Above the button, or below when there is no room, and always on screen
    function placePicker() {
        if (!picker) return;
        var gap = 8;
        var rect = picker.anchor.getBoundingClientRect();
        var box = picker.box;
        var left = rect.left + (rect.width - box.offsetWidth) / 2;
        var top = rect.top - box.offsetHeight - gap;
        if (top < gap) top = rect.bottom + gap;
        box.style.left = Math.max(gap, Math.min(left, window.innerWidth - box.offsetWidth - gap)) + 'px';
        box.style.top = Math.max(gap, Math.min(top, window.innerHeight - box.offsetHeight - gap)) + 'px';
    }

    // The player's hide timer is already running when the picker opens. Any
    // command makes the player check it again: off while a dialog is open, and
    // restarted once it has closed.
    function wakePlayer(anchor) {
        if (anchor.isConnected && anchor.closest('#videoOsdPage:not(.hide)')) {
            window.dispatchEvent(new CustomEvent('command', { detail: { command: 'menu' }, cancelable: true }));
        }
    }

    // Keys as Jellyfin reads them: TV remotes send Back under their own key codes
    // and gamepads send only a key code
    var PICKER_KEYS = {
        9: 'Tab', 27: 'Back', 461: 'Back', 10009: 'Back', 196: 'Back',
        37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down',
        140: 'Left', 138: 'Up', 141: 'Right', 139: 'Down',
        205: 'Left', 203: 'Up', 206: 'Right', 204: 'Down',
        214: 'Left', 211: 'Up', 213: 'Right', 212: 'Down'
    };

    // First in line for every key, or the player would seek, pause or change volume
    window.addEventListener('keydown', function (event) {
        if (!picker) return;

        // Left alone so the browser presses the focused option
        if (event.key === 'Enter' || event.key === ' ') {
            event.stopImmediatePropagation();
            return;
        }

        var key = PICKER_KEYS[event.keyCode];
        if (!key) return;
        event.preventDefault();
        event.stopImmediatePropagation();

        if (key === 'Back') {
            closePicker();
        } else if (key !== 'Up' && key !== 'Down') {
            var options = Array.from(picker.box.children);
            var at = options.indexOf(document.activeElement);
            var forward = key === 'Tab' ? !event.shiftKey :
                (key === 'Right') === (getComputedStyle(picker.box).direction !== 'rtl');
            var next = at === -1 ? 0 : at + (forward ? 1 : -1);
            // Tab goes round, arrows stop at the ends
            if (key === 'Tab') next = (next + options.length) % options.length;
            if (options[next]) options[next].focus();
        }
    }, true);

    window.addEventListener('popstate', closePicker);
    window.addEventListener('resize', placePicker);
    window.addEventListener('scroll', placePicker, true);

    // ─── Summary section (detail page) ─────────────────────────────────────
    // The Rate button is the control; this only shows who reacted how.

    function createReactionsPanel(itemId) {
        var section = createElement('div', 'llh-container verticalSection detailVerticalSection hide');
        section.dataset.llhItem = itemId;
        section.appendChild(createElement('h2', 'sectionTitle sectionTitle-cards', 'Reactions'));

        // Stand-in for the header row on items where Jellyfin hides it
        // (Live TV programs that are not airing right now)
        var standIn = createElement('div', 'llh-section-button focuscontainer-x hide');
        section.appendChild(standIn);
        addHeaderButton(standIn, null, itemId);

        section.appendChild(createElement('div', 'llh-counts'));
        section.appendChild(createElement('div', 'llh-people focuscontainer-x'));

        var tip = createElement('div', 'llh-tip hide');
        tip.setAttribute('aria-hidden', 'true'); // the avatar's label says the same
        tip.appendChild(createElement('div', 'llh-tip-name'));
        tip.appendChild(createElement('div', 'llh-tip-detail'));
        section.appendChild(tip);

        return section;
    }

    // Nothing to show means no section at all, unless it has to hold the button.
    // Only touches the DOM when something changes, so the observer settles.
    function updateSectionVisibility(section) {
        var page = section.closest('.itemDetailPage');
        var row = page && page.querySelector('.mainDetailButtons');
        var needsButton = !!row && row.classList.contains('hide');
        var hasReactions = !!section.querySelector('.llh-person');

        section.querySelector('.llh-section-button').classList.toggle('hide', !needsButton);
        section.classList.toggle('hide', !needsButton && !hasReactions);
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

        ORDER.forEach(function (type) {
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

        page.querySelectorAll('.llh-rate, .llh-container').forEach(function (el) { el.remove(); });
        page.llhItemId = null;
        if (!canReact(item)) return;

        var itemId = item.id;
        addHeaderButton(buttons, buttons.querySelector('.btnMoreCommands'), itemId);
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

        var removeButton = function () {
            osd.querySelectorAll('.llh-rate').forEach(function (el) { el.remove(); });
        };

        if (!rawId) {
            removeButton();
            return;
        }

        var item = await resolveItem(rawId);
        await fetchSettings();
        if (osd.llhMounted !== rawId) return;

        removeButton();
        // Live TV plays a channel or a guide program, neither of which lasts
        if (!canReact(item)) return;

        var itemId = item.id;
        addOsdButton(anchor, itemId);
        loadState(itemId);
    }

    function sync() {
        if (!window.ApiClient || !ApiClient.getCurrentUserId()) return;
        // Its button is gone, for example because the next episode started
        if (picker && !picker.anchor.isConnected) closePicker();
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
        closePicker();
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
