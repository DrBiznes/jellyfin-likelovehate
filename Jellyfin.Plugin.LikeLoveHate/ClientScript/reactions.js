(function () {
    'use strict';



    // Load Google Material Symbols font (filled variant for active states)
    var materialLink = document.createElement('link');
    materialLink.rel = 'stylesheet';
    materialLink.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,1,0';
    document.head.appendChild(materialLink);

    // Reaction definitions (colors updated from server config)
    var REACTIONS = {
        1: { name: 'Like', icon: 'thumb_up', color: '#4fc3f7' },
        2: { name: 'Love', icon: 'thumb_up', color: '#e040fb', double: true },
        3: { name: 'Hate', icon: 'thumb_down', color: '#ef5350' }
    };

    // Shared state. Reactions are cached per item; every button, count and list
    // carries the item it belongs to, so cached (hidden) pages never cross over.
    var stateByItem = {};    // itemId -> { reactions, likes, loves, hates }
    var resolvedIds = {};    // raw item id -> Promise of the id reactions are stored under
    var pendingClicks = {};  // itemId -> true while a reaction is being saved
    var colorsPromise = null;

    function authHeaders() {
        return { 'Authorization': 'MediaBrowser Token="' + ApiClient.accessToken() + '"' };
    }

    function normalizeId(id) {
        return String(id || '').replace(/-/g, '').toLowerCase();
    }

    // Fetch configured colors from server (once)
    function fetchColors() {
        if (!colorsPromise) {
            colorsPromise = fetch(ApiClient.getUrl('LikeLoveHate/Colors'))
                .then(function (response) { return response.json(); })
                .then(function (colors) {
                    if (colors.likeColor) REACTIONS[1].color = colors.likeColor;
                    if (colors.loveColor) REACTIONS[2].color = colors.loveColor;
                    if (colors.hateColor) REACTIONS[3].color = colors.hateColor;
                })
                .catch(function () { /* keep the default colors */ });
        }
        return colorsPromise;
    }

    // Episodes share their series' reactions
    function resolveItemId(rawId) {
        if (!resolvedIds[rawId]) {
            resolvedIds[rawId] = ApiClient.getItem(ApiClient.getCurrentUserId(), rawId)
                .then(function (item) {
                    return item.Type === 'Episode' && item.SeriesId ? item.SeriesId : rawId;
                })
                .catch(function () {
                    delete resolvedIds[rawId];
                    return rawId;
                });
        }
        return resolvedIds[rawId];
    }

    // ─── CSS ───────────────────────────────────────────────────────────────
    var style = document.createElement('style');
    style.textContent = [
        /* ── Detail page header icon buttons ─────────────────── */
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
        '.llh-header-btn:hover .detailButton-icon {',
        '    color: var(--llh-color) !important;',
        '    opacity: 0.8;',
        '}',
        /* Love double-icon for header */
        '.llh-header-love {',
        '    display: inline-flex;',
        '    position: relative;',
        '    width: 24px;',
        '    height: 24px;',
        '}',
        '.llh-header-love .detailButton-icon {',
        '    font-size: 18px !important;',
        '    position: absolute !important;',
        '}',
        '.llh-header-love .detailButton-icon:first-child {',
        '    top: 3px;',
        '    left: -2px;',
        '}',
        '.llh-header-love .detailButton-icon:last-child {',
        '    top: -1px;',
        '    left: 5px;',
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
        /* Love double-icon for OSD */
        '.llh-osd-love {',
        '    display: inline-flex;',
        '    position: relative;',
        '    width: 30px;',
        '    height: 30px;',
        '}',
        '.llh-osd-love .material-icons {',
        '    font-size: 22px !important;',
        '    position: absolute !important;',
        '}',
        '.llh-osd-love .material-icons:first-child {',
        '    top: 6px;',
        '    left: 0;',
        '}',
        '.llh-osd-love .material-icons:last-child {',
        '    top: 1px;',
        '    left: 7px;',
        '}',

        /* ── Detail panel ────────────────────────────────────── */
        '.llh-container {',
        '    background: rgba(0, 0, 0, 0.15);',
        '    backdrop-filter: blur(10px);',
        '    border-radius: 10px;',
        '    padding: 1.5em 2em;',
        '    margin-top: 2em;',
        '    margin-bottom: 2em;',
        '    border: 1px solid rgba(255, 255, 255, 0.08);',
        '    box-sizing: border-box;',
        '}',
        '.llh-container * { box-sizing: border-box; }',
        '.llh-header {',
        '    font-size: 1.3em;',
        '    font-weight: 500;',
        '    margin-bottom: 1em;',
        '    color: #ffffff;',
        '    display: flex;',
        '    align-items: center;',
        '    gap: 0.5em;',
        '}',
        '.llh-buttons {',
        '    display: flex;',
        '    gap: 0.75em;',
        '    flex-wrap: wrap;',
        '    margin-bottom: 1em;',
        '}',
        '.llh-btn {',
        '    display: inline-flex;',
        '    align-items: center;',
        '    gap: 0.5em;',
        '    padding: 0.6em 1.2em;',
        '    border-radius: 8px;',
        '    border: 2px solid rgba(255, 255, 255, 0.15);',
        '    background: rgba(255, 255, 255, 0.05);',
        '    color: rgba(255, 255, 255, 0.7);',
        '    cursor: pointer;',
        '    transition: all 0.2s ease;',
        '    font-family: inherit;',
        '    font-size: 0.95em;',
        '    font-weight: 500;',
        '    user-select: none;',
        '    outline: none;',
        '}',
        '.llh-btn:hover {',
        '    background: rgba(255, 255, 255, 0.1);',
        '    border-color: rgba(255, 255, 255, 0.3);',
        '    transform: translateY(-1px);',
        '}',
        '.llh-btn:active {',
        '    transform: translateY(0);',
        '}',
        '.llh-btn.active {',
        '    border-color: var(--llh-color);',
        '    background: color-mix(in srgb, var(--llh-color) 15%, transparent);',
        '    color: var(--llh-color);',
        '}',
        '.llh-btn .material-symbols-outlined {',
        '    font-size: 1.3em;',
        '    transition: color 0.2s;',
        '}',
        '.llh-btn.active .material-symbols-outlined {',
        '    color: var(--llh-color);',
        '}',
        '.llh-btn .llh-count {',
        '    font-size: 0.9em;',
        '    opacity: 0.7;',
        '}',
        '.llh-btn.active .llh-count {',
        '    opacity: 1;',
        '}',
        '.llh-love-icon {',
        '    display: inline-flex;',
        '    position: relative;',
        '    width: 1.3em;',
        '    height: 1.3em;',
        '}',
        '.llh-love-icon .material-symbols-outlined {',
        '    font-size: 1.1em !important;',
        '    position: absolute;',
        '}',
        '.llh-love-icon .material-symbols-outlined:first-child {',
        '    top: 2px;',
        '    left: 0;',
        '}',
        '.llh-love-icon .material-symbols-outlined:last-child {',
        '    top: -2px;',
        '    left: 5px;',
        '}',
        '.llh-reactions-list {',
        '    margin-top: 1em;',
        '    padding-top: 1em;',
        '    border-top: 1px solid rgba(255, 255, 255, 0.08);',
        '}',
        '.llh-reactions-title {',
        '    font-size: 1em;',
        '    font-weight: 600;',
        '    color: #ffffff;',
        '    margin-bottom: 0.75em;',
        '}',
        '.llh-reactions-grid {',
        '    display: flex;',
        '    flex-wrap: wrap;',
        '    gap: 0.4em;',
        '}',
        '.llh-reaction-chip {',
        '    display: inline-flex;',
        '    align-items: center;',
        '    gap: 0.4em;',
        '    padding: 0.3em 0.65em 0.3em 0.3em;',
        '    background: rgba(0, 0, 0, 0.18);',
        '    border-radius: 20px;',
        '    border: 1.5px solid var(--llh-chip-color, rgba(255, 255, 255, 0.1));',
        '    color: #ffffff;',
        '    font-size: 0.82em;',
        '    transition: background 0.15s ease;',
        '}',
        '.llh-reaction-chip:hover {',
        '    background: rgba(255, 255, 255, 0.06);',
        '}',
        '.llh-avatar {',
        '    width: 22px;',
        '    height: 22px;',
        '    border-radius: 50%;',
        '    object-fit: cover;',
        '    flex-shrink: 0;',
        '}',
        '.llh-avatar-fallback {',
        '    width: 22px;',
        '    height: 22px;',
        '    border-radius: 50%;',
        '    background: rgba(255, 255, 255, 0.12);',
        '    display: inline-flex;',
        '    align-items: center;',
        '    justify-content: center;',
        '    flex-shrink: 0;',
        '}',
        '.llh-avatar-fallback .material-symbols-outlined {',
        '    font-size: 14px;',
        '    color: rgba(255, 255, 255, 0.5);',
        '}',
        '.llh-chip-user {',
        '    font-weight: 500;',
        '    white-space: nowrap;',
        '}',
        '.llh-chip-icon .material-symbols-outlined {',
        '    font-size: 0.95em;',
        '}',
        '.llh-chip-label {',
        '    color: var(--llh-chip-color);',
        '    font-weight: 500;',
        '    white-space: nowrap;',
        '}',
        '.llh-chip-date {',
        '    font-size: 0.85em;',
        '    color: rgba(255, 255, 255, 0.4);',
        '    white-space: nowrap;',
        '}'
    ].join('\n');
    document.head.appendChild(style);

    // ─── Icon helpers ──────────────────────────────────────────────────────

    function createMaterialIcon(iconName) {
        var span = document.createElement('span');
        span.className = 'material-symbols-outlined';
        span.textContent = iconName;
        return span;
    }

    function createLoveIcon() {
        var container = document.createElement('span');
        container.className = 'llh-love-icon';
        container.appendChild(createMaterialIcon('thumb_up'));
        container.appendChild(createMaterialIcon('thumb_up'));
        return container;
    }

    function createReactionIcon(reactionType) {
        var def = REACTIONS[reactionType];
        if (!def) return document.createTextNode('');
        if (def.double) return createLoveIcon();
        return createMaterialIcon(def.icon);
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
        var counts = { 1: data.likes || 0, 2: data.loves || 0, 3: data.hates || 0 };
        var selector = '[data-llh-item="' + itemId + '"]';

        document.querySelectorAll('button' + selector).forEach(function (btn) {
            var type = Number(btn.dataset.llhType);
            var active = type === mine;
            btn.classList.toggle('llh-active', active);
            if (btn.classList.contains('llh-btn')) {
                btn.classList.toggle('active', active);
                btn.querySelector('.llh-count').textContent = counts[type] > 0 ? counts[type] : '';
            }
        });

        document.querySelectorAll('.llh-reactions-list' + selector).forEach(function (list) {
            renderReactionsList(list, data.reactions || []);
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

        var iconHTML;
        if (def.double) {
            iconHTML = '<span class="llh-header-love">' +
                '<span class="material-icons detailButton-icon" aria-hidden="true">thumb_up</span>' +
                '<span class="material-icons detailButton-icon" aria-hidden="true">thumb_up</span>' +
                '</span>';
        } else {
            iconHTML = '<span class="material-icons detailButton-icon" aria-hidden="true">' + def.icon + '</span>';
        }

        return '<button is="emby-button" type="button" class="button-flat detailButton llh-header-btn llh-header-' + type + '" ' +
            'style="--llh-color:' + def.color + '" title="' + def.name + '">' +
            '<div class="detailButton-content">' + iconHTML + '</div>' +
            '</button>';
    }

    function createHeaderButtons(page, itemId) {
        var container = page.querySelector('.mainDetailButtons');
        if (!container) return;

        // Find the More button (three-dot menu) to insert before
        var moreBtn = container.querySelector('.btnMoreCommands');

        // Insert buttons in desired order: Love, Like, Hate
        [2, 1, 3].forEach(function (type) {
            if (moreBtn) {
                moreBtn.insertAdjacentHTML('beforebegin', getHeaderButtonHTML(type));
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
        var iconHTML;

        if (def.double) {
            iconHTML = '<span class="llh-osd-love">' +
                '<span class="xlargePaperIconButton material-icons" aria-hidden="true">thumb_up</span>' +
                '<span class="xlargePaperIconButton material-icons" aria-hidden="true">thumb_up</span>' +
                '</span>';
        } else {
            iconHTML = '<span class="xlargePaperIconButton material-icons" aria-hidden="true">' + def.icon + '</span>';
        }

        return '<button is="paper-icon-button-light" type="button" class="llh-osd-btn llh-osd-' + type + ' autoSize" ' +
            'style="--llh-color:' + def.color + '" title="' + def.name + '">' + iconHTML + '</button>';
    }

    function createOsdButtons(anchor, itemId) {
        // Insert after the favorite button in reverse order, since afterend stacks them.
        // Desired visual order: Love, Like, Hate
        [3, 1, 2].forEach(function (type) {
            anchor.insertAdjacentHTML('afterend', getOsdButtonHTML(type));
            bindReactionButton(anchor.parentNode.querySelector('.llh-osd-' + type), itemId, type);
        });
    }

    // ─── Detail panel (Reactions section on movie/show page) ───────────────

    function createReactionsPanel(itemId) {
        var container = document.createElement('div');
        container.className = 'llh-container';

        // Header
        var header = document.createElement('div');
        header.className = 'llh-header';
        header.textContent = 'Reactions';
        container.appendChild(header);

        // Buttons row
        var buttonsRow = document.createElement('div');
        buttonsRow.className = 'llh-buttons';

        // Create 3 buttons
        [2, 1, 3].forEach(function (type) {
            var def = REACTIONS[type];
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'llh-btn';
            btn.style.setProperty('--llh-color', def.color);

            btn.appendChild(createReactionIcon(type));

            var label = document.createElement('span');
            label.textContent = def.name;
            btn.appendChild(label);

            var count = document.createElement('span');
            count.className = 'llh-count';
            btn.appendChild(count);

            bindReactionButton(btn, itemId, type);
            buttonsRow.appendChild(btn);
        });

        container.appendChild(buttonsRow);

        // Reactions list
        var listSection = document.createElement('div');
        listSection.className = 'llh-reactions-list';
        listSection.dataset.llhItem = itemId;
        container.appendChild(listSection);

        return container;
    }

    function renderReactionsList(listSection, reactions) {
        listSection.innerHTML = '';

        if (reactions.length === 0) return;

        var title = document.createElement('div');
        title.className = 'llh-reactions-title';
        title.textContent = 'Community Reactions';
        listSection.appendChild(title);

        var grid = document.createElement('div');
        grid.className = 'llh-reactions-grid';
        listSection.appendChild(grid);

        reactions.forEach(function (r) {
            var type = r.reaction || r.Reaction || 0;
            var def = REACTIONS[type];
            if (!def) return;

            var chip = document.createElement('div');
            chip.className = 'llh-reaction-chip';
            chip.style.setProperty('--llh-chip-color', def.color);

            // Avatar — fetched live from Jellyfin API (always in sync with profile pic)
            var userId = r.userId || r.UserId || '';
            if (userId) {
                var img = document.createElement('img');
                img.className = 'llh-avatar';
                img.alt = '';
                img.src = ApiClient.getUrl('Users/' + userId + '/Images/Primary', { quality: 90, maxWidth: 44 });
                img.onerror = function () {
                    // Replace with fallback icon on error
                    var fallback = document.createElement('span');
                    fallback.className = 'llh-avatar-fallback';
                    fallback.appendChild(createMaterialIcon('person'));
                    chip.replaceChild(fallback, img);
                };
                chip.appendChild(img);
            } else {
                var fallback = document.createElement('span');
                fallback.className = 'llh-avatar-fallback';
                fallback.appendChild(createMaterialIcon('person'));
                chip.appendChild(fallback);
            }

            // Username
            var userName = document.createElement('span');
            userName.className = 'llh-chip-user';
            userName.textContent = r.userName || r.UserName || 'User';
            chip.appendChild(userName);

            // Reaction icon + label
            var iconWrap = document.createElement('span');
            iconWrap.className = 'llh-chip-icon';
            var icon = createReactionIcon(type);
            icon.style.color = def.color;
            iconWrap.appendChild(icon);
            chip.appendChild(iconWrap);

            var label = document.createElement('span');
            label.className = 'llh-chip-label';
            label.textContent = def.name;
            chip.appendChild(label);

            // Date
            var timestamp = r.timestamp || r.Timestamp;
            if (timestamp) {
                var dateEl = document.createElement('span');
                dateEl.className = 'llh-chip-date';
                dateEl.textContent = new Date(timestamp).toLocaleDateString();
                chip.appendChild(dateEl);
            }

            grid.appendChild(chip);
        });
    }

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
        var itemId = await resolveItemId(rawId);
        await fetchColors();
        if (page.llhMounted !== rawId) return;

        page.querySelectorAll('.llh-header-btn, .llh-container').forEach(function (el) { el.remove(); });
        createHeaderButtons(page, itemId);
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

        var itemId = await resolveItemId(rawId);
        await fetchColors();
        if (osd.llhMounted !== rawId) return;

        removeButtons();
        createOsdButtons(anchor, itemId);
        loadState(itemId);
    }

    function sync() {
        if (!window.ApiClient || !ApiClient.getCurrentUserId()) return;
        document.querySelectorAll('.itemDetailPage:not(.hide)').forEach(mountDetail);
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
