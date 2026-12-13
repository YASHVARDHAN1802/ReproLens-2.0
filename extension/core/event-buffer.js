
/* ==========================================
   ReproLens 2.0 - Rolling Event Buffer
   ========================================== */

(function () {
    "use strict";

    const BUFFER_WINDOW_MS = 60 * 1000;
    const MAX_EVENTS_PER_TAB = 100;

    function prune(events, currentTime = Date.now()) {
        const cutoff = currentTime - BUFFER_WINDOW_MS;

        return events
            .filter(event =>
                event.timestamp >= cutoff &&
                event.timestamp <= currentTime + 5000
            )
            .sort((a, b) => a.timestamp - b.timestamp);
    }

    function addEvent(events, newEvent) {
        const updated = prune([
            ...events,
            newEvent
        ]);

        const tabEvents = updated.filter(
            event => event.tabId === newEvent.tabId
        );

        if (tabEvents.length > MAX_EVENTS_PER_TAB) {
            const excess = tabEvents.length - MAX_EVENTS_PER_TAB;

            const removeIds = new Set(
                tabEvents
                    .slice(0, excess)
                    .map(event => event.id)
            );

            return updated.filter(
                event => !removeIds.has(event.id)
            );
        }

        return updated;
    }

    function getRecentEvents(events, tabId, errorTime = Date.now()) {
        const cutoff = errorTime - BUFFER_WINDOW_MS;

        return events
            .filter(event =>
                event.tabId === tabId &&
                event.timestamp >= cutoff &&
                event.timestamp <= errorTime
            )
            .sort((a, b) => a.timestamp - b.timestamp);
    }

    // Expose functions to the background service worker
    self.ReproLensEventBuffer = {
        prune,
        addEvent,
        getRecentEvents,
        BUFFER_WINDOW_MS,
        MAX_EVENTS_PER_TAB
    };

})();
