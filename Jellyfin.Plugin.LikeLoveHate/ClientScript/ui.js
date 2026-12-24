(function () {
    'use strict';

    window.LLH = window.LLH || {};
    window.LLH.ui = window.LLH.ui || {};

    // ─── CSS Injection ─────────────────────────────────────────────────────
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

    // ─── Helpers ───────────────────────────────────────────────────────────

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
        var def = window.LLH.reactions[reactionType];
        if (!def) return document.createTextNode('');
        if (def.double) return createLoveIcon();
        return createMaterialIcon(def.icon);
    }

    // ─── UI Functions ──────────────────────────────────────────────────────

    window.LLH.ui = {
        syncButtonStates: function () {
            var currentReaction = window.LLH.state.currentReaction;

            function updateState(el, type) {
                if (!el) return;
                if (currentReaction === type) {
                    el.classList.add('llh-active');
                    if (el.classList.contains('llh-btn')) el.classList.add('active');
                } else {
                    el.classList.remove('llh-active');
                    if (el.classList.contains('llh-btn')) el.classList.remove('active');
                }
            }

            [1, 2, 3].forEach(function (type) {
                // Header
                var headerBtn = document.getElementById('llh-header-' + type);
                updateState(headerBtn, type);

                // OSD
                var osdBtn = document.getElementById('llh-osd-' + type);
                updateState(osdBtn, type);

                // Panel
                var pBtn = window.LLH.state.panelButtons[type];
                if (pBtn && pBtn.btn && document.contains(pBtn.btn)) {
                    updateState(pBtn.btn, type);
                }
            });
        },

        refreshAllUI: async function (itemId) {
            var data = await window.LLH.api.fetchReactions(itemId);
            var counts = { 1: data.likes || 0, 2: data.loves || 0, 3: data.hates || 0 };

            // Update panel button counts
            [1, 2, 3].forEach(function (type) {
                var b = window.LLH.state.panelButtons[type];
                if (b && b.count && document.contains(b.count)) {
                    b.count.textContent = counts[type] > 0 ? counts[type] : '';
                }
            });

            window.LLH.ui.syncButtonStates();

            // Update reactions list in the panel
            var listSection = document.getElementById('llh-reactions-list');
            if (listSection) {
                window.LLH.ui.renderReactionsList(listSection, data.reactions || []);
            }
        },

        getHeaderButtonHTML: function (type) {
            var def = window.LLH.reactions[type];
            var activeClass = (window.LLH.state.currentReaction === type) ? ' llh-active' : '';
            var id = 'llh-header-' + type;
            var iconHTML;

            if (def.double) {
                iconHTML = '<span class="llh-header-love">' +
                    '<span class="material-icons detailButton-icon" aria-hidden="true">thumb_up</span>' +
                    '<span class="material-icons detailButton-icon" aria-hidden="true">thumb_up</span>' +
                    '</span>';
            } else {
                iconHTML = '<span class="material-icons detailButton-icon" aria-hidden="true">' + def.icon + '</span>';
            }

            return '<button is="emby-button" type="button" class="button-flat detailButton llh-header-btn' + activeClass + '" ' +
                'style="--llh-color:' + def.color + '" title="' + def.name + '" id="' + id + '">' +
                '<div class="detailButton-content">' + iconHTML + '</div>' +
                '</button>';
        },

        createHeaderButtons: function (itemId) {
            var container = document.querySelector('.mainDetailButtons');
            if (!container) return false;
            if (document.getElementById('llh-header-1')) return true;

            var moreBtn = container.querySelector('.btnMoreCommands');
            // Desired order: Love, Like, Hate
            [2, 1, 3].forEach(function (type) {
                var html = window.LLH.ui.getHeaderButtonHTML(type);
                if (moreBtn) {
                    moreBtn.insertAdjacentHTML('beforebegin', html);
                } else {
                    container.insertAdjacentHTML('beforeend', html);
                }
            });

            // Attach handlers
            [1, 2, 3].forEach(function (type) {
                var btn = document.getElementById('llh-header-' + type);
                if (btn) {
                    btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        // Call handler from main logic
                        if (window.LLH.handleReactionClick) {
                            window.LLH.handleReactionClick(itemId, type);
                        }
                    });
                    window.LLH.state.headerButtons[type] = btn;
                }
            });

            return true;
        },

        getOsdButtonHTML: function (type) {
            var def = window.LLH.reactions[type];
            var activeClass = (window.LLH.state.currentReaction === type) ? ' llh-active' : '';
            var id = 'llh-osd-' + type;

            if (def.double) {
                return '<button is="paper-icon-button-light" class="llh-osd-btn autoSize' + activeClass + '" ' +
                    'style="--llh-color:' + def.color + '" title="' + def.name + '" id="' + id + '">' +
                    '<span class="llh-osd-love">' +
                    '<span class="xlargePaperIconButton material-icons" aria-hidden="true">thumb_up</span>' +
                    '<span class="xlargePaperIconButton material-icons" aria-hidden="true">thumb_up</span>' +
                    '</span></button>';
            }

            return '<button is="paper-icon-button-light" class="llh-osd-btn autoSize' + activeClass + '" ' +
                'style="--llh-color:' + def.color + '" title="' + def.name + '" id="' + id + '">' +
                '<span class="xlargePaperIconButton material-icons" aria-hidden="true">' + def.icon + '</span>' +
                '</button>';
        },

        createOsdButtons: function (itemId) {
            var videoOsd = document.querySelector('.videoOsdBottom');
            if (!videoOsd) return false;
            var buttonsContainer = videoOsd.querySelector('.buttons');
            if (!buttonsContainer) return false;
            if (document.getElementById('llh-osd-1')) return true;

            var insertAfterElement = null;
            var anchorSelectors = ['.btnUserRating', '.osdTimeText', '.btnSubtitles', '.btnAudio'];
            for (var i = 0; i < anchorSelectors.length; i++) {
                insertAfterElement = buttonsContainer.querySelector(anchorSelectors[i]);
                if (insertAfterElement) break;
            }
            if (!insertAfterElement) insertAfterElement = buttonsContainer.lastElementChild;

            // Desired visual order: Love, Like, Hate (reverse for afterend) -> Hate, Like, Love
            [3, 1, 2].forEach(function (type) {
                if (insertAfterElement) insertAfterElement.insertAdjacentHTML('afterend', window.LLH.ui.getOsdButtonHTML(type));
            });

            [1, 2, 3].forEach(function (type) {
                var btn = document.getElementById('llh-osd-' + type);
                if (btn) {
                    btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        e.preventDefault();
                        if (window.LLH.handleReactionClick) {
                            window.LLH.handleReactionClick(itemId, type);
                        }
                    });
                    window.LLH.state.osdButtons[type] = btn;
                }
            });

            return true;
        },

        createReactionsPanel: async function (itemId) {
            var container = document.createElement('div');
            container.className = 'llh-container';
            container.id = 'llh-reactions-ui';

            var header = document.createElement('div');
            header.className = 'llh-header';
            header.textContent = 'Reactions';
            container.appendChild(header);

            var buttonsRow = document.createElement('div');
            buttonsRow.className = 'llh-buttons';

            // Load existing
            var myData = await window.LLH.api.fetchMyReaction(itemId);
            if (myData && myData.reaction) {
                window.LLH.state.currentReaction = myData.reaction;
            }

            // Load statss
            var data = await window.LLH.api.fetchReactions(itemId);
            var counts = { 1: data.likes || 0, 2: data.loves || 0, 3: data.hates || 0 };

            // Buttons: Love, Like, Hate
            [2, 1, 3].forEach(function (type) {
                var def = window.LLH.reactions[type];
                var btn = document.createElement('button');
                btn.className = 'llh-btn';
                btn.style.setProperty('--llh-color', def.color);
                if (window.LLH.state.currentReaction === type) btn.classList.add('active');

                btn.appendChild(createReactionIcon(type));

                var label = document.createElement('span');
                label.textContent = def.name;
                btn.appendChild(label);

                var count = document.createElement('span');
                count.className = 'llh-count';
                count.textContent = counts[type] > 0 ? counts[type] : '';
                btn.appendChild(count);

                btn.addEventListener('click', function () {
                    if (window.LLH.handleReactionClick) {
                        window.LLH.handleReactionClick(itemId, type);
                    }
                });

                window.LLH.state.panelButtons[type] = { btn: btn, count: count };
                buttonsRow.appendChild(btn);
            });

            container.appendChild(buttonsRow);

            var listSection = document.createElement('div');
            listSection.className = 'llh-reactions-list';
            listSection.id = 'llh-reactions-list';
            container.appendChild(listSection);

            window.LLH.ui.renderReactionsList(listSection, data.reactions || []);

            return container;
        },

        renderReactionsList: function (listSection, reactions) {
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
                var def = window.LLH.reactions[type];
                if (!def) return;

                var chip = document.createElement('div');
                chip.className = 'llh-reaction-chip';
                chip.style.setProperty('--llh-chip-color', def.color);

                // Avatar
                var userId = r.userId || r.UserId || '';
                if (userId) {
                    var img = document.createElement('img');
                    img.className = 'llh-avatar';
                    img.alt = '';
                    img.src = ApiClient.getUrl('Users/' + userId + '/Images/Primary', { quality: 90, maxWidth: 44 });
                    img.onerror = function () {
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

                // username
                var userName = document.createElement('span');
                userName.className = 'llh-chip-user';
                userName.textContent = r.userName || r.UserName || 'User';
                chip.appendChild(userName);

                // icon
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

                // date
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
    };

    console.log('[LikeLoveHate] UI module loaded');
})();
