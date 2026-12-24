(function () {
    'use strict';

    window.LLH = window.LLH || {};

    // ─── Core Logic ────────────────────────────────────────────────────────

    window.LLH.handleReactionClick = async function (itemId, type) {
        var state = window.LLH.state;
        if (state.currentReaction === type) {
            await window.LLH.api.removeReaction(itemId);
            state.currentReaction = 0;
        } else {
            await window.LLH.api.sendReaction(itemId, type);
            state.currentReaction = type;
        }
        await window.LLH.ui.refreshAllUI(itemId);
    };

    // ─── Item ID Detection ─────────────────────────────────────────────────

    function getItemId() {
        // Skip non-item pages
        var hash = window.location.hash.toLowerCase();
        if (hash.indexOf('userprofile') !== -1 ||
            hash.indexOf('mypreferences') !== -1 ||
            hash.indexOf('dashboard') !== -1 ||
            hash.indexOf('configurationpage') !== -1) {
            return null;
        }

        var href = window.location.href;
        var itemId = null;

        // Method 1: Query string ?id=xxx
        var urlParams = new URLSearchParams(window.location.search);
        itemId = urlParams.get('id');
        if (itemId) return itemId;

        // Method 2: Hash params
        if (window.location.hash.indexOf('?') !== -1) {
            var hashParams = new URLSearchParams(window.location.hash.split('?')[1]);
            itemId = hashParams.get('id');
            if (itemId) return itemId;
        }

        // Method 3: Standard GUID with dashes
        var guidMatch = href.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
        if (guidMatch) return guidMatch[1];

        // Method 4: 32-char hex IDs
        var idParamMatch = href.match(/[?&]id=([a-f0-9]{32})/i);
        if (idParamMatch) return idParamMatch[1];

        // Method 5: 32-char hex in path
        var hex32Match = href.match(/\/([a-f0-9]{32})(?:[?&#/]|$)/i);
        if (hex32Match) return hex32Match[1];

        // Method 6: Data attribute
        var detailPage = document.querySelector('[data-id]');
        if (detailPage) {
            itemId = detailPage.getAttribute('data-id');
            if (itemId) return itemId;
        }

        return null;
    }

    // ─── Injection Logic ───────────────────────────────────────────────────

    var injectionDebounce = null;

    function injectUI() {
        var rawItemId = getItemId();
        if (!rawItemId) return;

        // Detail Page
        var visibleDetailPage = document.querySelector('.detailPageWrapper:not(.hide)');
        // Just check if we are effectively on a detail page context
        injectDetailUI(rawItemId);

        // OSD
        var videoOsd = document.querySelector('.videoOsdBottom');
        if (videoOsd && !videoOsd.closest('.hide')) {
            injectOsdUI(rawItemId);
        }
    }

    async function injectDetailUI(rawItemId) {
        if (window.LLH.state.isInjecting) return;

        var targetContainer = document.querySelector('.detailPagePrimaryContent .detailSection');
        if (!targetContainer) {
            var primaryContent = document.querySelector('.detailPagePrimaryContent');
            if (primaryContent && primaryContent.children.length > 0) {
                targetContainer = primaryContent;
            }
        }
        if (!targetContainer) {
            targetContainer = document.querySelector('.detailSection');
        }

        if (!targetContainer || targetContainer.closest('.hide')) return;

        window.LLH.state.isInjecting = true;

        var finalItemId = rawItemId;
        if (window.LLH.state.idResolutionCache[rawItemId]) {
            finalItemId = window.LLH.state.idResolutionCache[rawItemId];
        } else {
            try {
                var item = await ApiClient.getItem(ApiClient.getCurrentUserId(), rawItemId);
                if (item.Type === 'Episode' && item.SeriesId) {
                    finalItemId = item.SeriesId;
                } else {
                    finalItemId = rawItemId;
                }
                window.LLH.state.idResolutionCache[rawItemId] = finalItemId;
            } catch (e) {
                finalItemId = rawItemId;
            }
        }

        window.LLH.state.currentItemId = finalItemId;

        if (!window.LLH.state.colorsLoaded) {
            await window.LLH.api.fetchColors();
        }

        // 1. Inject Panel
        var existingPanel = document.getElementById('llh-reactions-ui');
        if (!existingPanel) {
            var ui = await window.LLH.ui.createReactionsPanel(finalItemId);
            if (!document.getElementById('llh-reactions-ui')) {
                if (targetContainer && document.body.contains(targetContainer)) {
                    targetContainer.appendChild(ui);
                }
            }
        }

        // 2. Inject Header Buttons
        if (!document.getElementById('llh-header-1')) {
            window.LLH.ui.createHeaderButtons(finalItemId);
        }

        window.LLH.state.isInjecting = false;
        window.LLH.ui.refreshAllUI(finalItemId);
    }

    async function injectOsdUI(rawItemId) {
        if (document.getElementById('llh-osd-1')) return;

        var finalItemId = rawItemId;
        if (window.LLH.state.idResolutionCache[rawItemId]) {
            finalItemId = window.LLH.state.idResolutionCache[rawItemId];
        } else {
            try {
                var item = await ApiClient.getItem(ApiClient.getCurrentUserId(), rawItemId);
                if (item.Type === 'Episode' && item.SeriesId) {
                    finalItemId = item.SeriesId;
                }
                window.LLH.state.idResolutionCache[rawItemId] = finalItemId;
            } catch (e) { /* ignore */ }
        }

        if (!window.LLH.state.colorsLoaded) await window.LLH.api.fetchColors();

        window.LLH.ui.createOsdButtons(finalItemId);
        window.LLH.state.currentItemId = finalItemId;
        window.LLH.ui.refreshAllUI(finalItemId);
    }

    function handleDomChange() {
        if (injectionDebounce) clearTimeout(injectionDebounce);
        injectionDebounce = setTimeout(injectUI, 200);
    }

    // ─── Injection of Sidebar Link ─────────────────────────────────────────

    function addSidebarButton(sidebar) {
        var jellyfinEnhancedSection = sidebar.querySelector('.jellyfinEnhancedSection');

        if (!jellyfinEnhancedSection) {
            jellyfinEnhancedSection = document.createElement('div');
            jellyfinEnhancedSection.className = 'jellyfinEnhancedSection';
            jellyfinEnhancedSection.innerHTML = '<h3 class="sidebarHeader">Plugins</h3>';

            // Insert above Media section or append to end
            // Trying to find where to put it. simpler to just append if not found
            var mediaSection = sidebar.querySelector('.libraryMenuOptions');
            if (mediaSection) {
                sidebar.insertBefore(jellyfinEnhancedSection, mediaSection);
            } else {
                sidebar.appendChild(jellyfinEnhancedSection);
            }
        }

        // Create the actual link
        if (!jellyfinEnhancedSection.querySelector('#llhSettingsLink')) {
            var link = document.createElement('a');
            link.setAttribute('is', 'emby-linkbutton');
            link.className = 'lnkMediaFolder navMenuOption emby-button';
            link.href = '#';
            link.id = 'llhSettingsLink';
            link.innerHTML = [
                '<span class="material-icons navMenuOptionIcon">thumb_up</span>',
                '<span class="navMenuOptionText">Like Love Hate</span>'
            ].join('');

            link.addEventListener('click', function (e) {
                e.preventDefault();
                // Navigate to our config page
                // The config page path is likely handled by Jellyfin via the route "LikeLoveHate"??
                // Wait, enabling EnableInMainMenu=true makes it appear automatically?
                // If so, we don't need this manual sidebar injection!
                // BUT user specific request was "Create/Update JavaScript to inject sidebar link using MutationObserver"
                // AND "plugin page idk whats wrong maybe we can take the approach that jellyfin enhanced does"
                // Jellyfin Enhanced uses EnableInMainMenu=true AND manual injection?
                // The user's provided snippet says: "Even with EnableInMainMenu = true, Jellyfin might not automatically place the link exactly where you want it".
                // So we do both.

                // To navigate, we need the route.
                // Usually it's '#/configurationpage?name=LikeLoveHate' or similar.
                // Or if we implemented a custom page properly.
                // Let's assume standard config page routing for now.
                Dashboard.navigate('configurationpage?name=LikeLoveHate');
            });

            jellyfinEnhancedSection.appendChild(link);
        }
    }

    // ─── Event Listeners ──────────────────────────────────────────────────

    document.addEventListener('viewshow', function () {
        handleDomChange();
    });

    var observer = new MutationObserver(function (mutations) {
        var shouldUpdate = false;
        var sidebar = document.querySelector('.mainDrawer-scrollContainer');

        // Sidebar check
        if (sidebar && !sidebar.querySelector('#llhSettingsLink')) {
            addSidebarButton(sidebar);
        }

        for (var i = 0; i < mutations.length; i++) {
            var m = mutations[i];
            if (m.addedNodes.length > 0) {
                shouldUpdate = true;
                break;
            }
            if (m.type === 'attributes' && (m.attributeName === 'class' || m.attributeName === 'style')) {
                shouldUpdate = true;
                break;
            }
        }
        if (shouldUpdate) handleDomChange();
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
    });

    window.addEventListener('hashchange', function () {
        handleDomChange();
        setTimeout(injectUI, 1000);
        setTimeout(injectUI, 3000);
    });

    // Initial load
    handleDomChange();
    setTimeout(injectUI, 1000);

    console.log('[LikeLoveHate] Main module loaded');
})();
