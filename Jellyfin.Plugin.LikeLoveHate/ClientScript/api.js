(function () {
    'use strict';

    window.LLH = window.LLH || {};

    // Shared state
    window.LLH.state = {
        currentItemId: null,
        currentReaction: 0,
        isInjecting: false,
        colorsLoaded: false,
        headerButtons: {},
        osdButtons: {},
        panelButtons: {},
        idResolutionCache: {}
    };

    // Reaction definitions (initial)
    window.LLH.reactions = {
        1: { name: 'Like', icon: 'thumb_up', color: '#4fc3f7' },
        2: { name: 'Love', icon: 'thumb_up', color: '#e040fb', double: true },
        3: { name: 'Hate', icon: 'thumb_down', color: '#ef5350' }
    };

    // API Methods
    window.LLH.api = {
        async fetchColors() {
            if (window.LLH.state.colorsLoaded) return;
            try {
                var response = await fetch(ApiClient.getUrl('LikeLoveHate/Colors'), {
                    headers: { 'X-Emby-Token': ApiClient.accessToken() }
                });
                var colors = await response.json();
                if (colors.likeColor) window.LLH.reactions[1].color = colors.likeColor;
                if (colors.loveColor) window.LLH.reactions[2].color = colors.loveColor;
                if (colors.hateColor) window.LLH.reactions[3].color = colors.hateColor;
                window.LLH.state.colorsLoaded = true;
            } catch (error) {
                console.error('[LikeLoveHate] Error fetching colors:', error);
                window.LLH.state.colorsLoaded = true; // prevent retry spam
            }
        },

        async fetchReactions(itemId) {
            try {
                var response = await fetch(ApiClient.getUrl('LikeLoveHate/Item/' + itemId), {
                    headers: { 'X-Emby-Token': ApiClient.accessToken() }
                });
                return await response.json();
            } catch (error) {
                console.error('[LikeLoveHate] Error loading reactions:', error);
                return { reactions: [], likes: 0, loves: 0, hates: 0, total: 0 };
            }
        },

        async fetchMyReaction(itemId) {
            try {
                var userId = ApiClient.getCurrentUserId();
                var response = await fetch(ApiClient.getUrl('LikeLoveHate/MyReaction/' + itemId + '?userId=' + userId), {
                    headers: { 'X-Emby-Token': ApiClient.accessToken() }
                });
                return await response.json();
            } catch (error) {
                console.error('[LikeLoveHate] Error loading my reaction:', error);
                return null;
            }
        },

        async sendReaction(itemId, reactionType) {
            try {
                var userId = ApiClient.getCurrentUserId();
                var user = await ApiClient.getCurrentUser();
                var userName = user ? user.Name : 'Unknown';
                var url = ApiClient.getUrl(
                    'LikeLoveHate/React?itemId=' + itemId +
                    '&userId=' + userId +
                    '&reaction=' + reactionType +
                    '&userName=' + encodeURIComponent(userName)
                );
                var response = await fetch(url, {
                    method: 'POST',
                    headers: { 'X-Emby-Token': ApiClient.accessToken() }
                });
                return await response.json();
            } catch (error) {
                console.error('[LikeLoveHate] Error saving reaction:', error);
                return { success: false, message: error.message };
            }
        },

        async removeReaction(itemId) {
            try {
                var userId = ApiClient.getCurrentUserId();
                var url = ApiClient.getUrl('LikeLoveHate/Reaction?itemId=' + itemId + '&userId=' + userId);
                var response = await fetch(url, {
                    method: 'DELETE',
                    headers: { 'X-Emby-Token': ApiClient.accessToken() }
                });
                return await response.json();
            } catch (error) {
                console.error('[LikeLoveHate] Error deleting reaction:', error);
                return { success: false, message: error.message };
            }
        }
    };

    console.log('[LikeLoveHate] API module loaded');
})();
