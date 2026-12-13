
// ==========================================
// ReproLens 2.0 - Smart Event Correlator
// Incident-Specific Interaction Correlation
// ==========================================

(function () {
    "use strict";

    const CORRELATION_WINDOW_MS = 60 * 1000;

    const ERROR_EVENT_TYPES = new Set([
        "network_error",
        "runtime_error",
        "unhandled_rejection",
        "resource_error",
        "console_error"
    ]);

    const INTERACTIVE_ELEMENTS = new Set([
        "button",
        "a",
        "input",
        "select",
        "textarea",
        "submit",
        "checkbox",
        "radio"
    ]);

    // --------------------------------------
    // Validate event context
    // --------------------------------------

    function isSamePage(event, incident) {
        return (
            typeof event.pageUrl === "string" &&
            typeof incident.pageUrl === "string" &&
            event.pageUrl === incident.pageUrl
        );
    }

    function isSameTab(event, incident) {
        return (
            Number.isInteger(event.tabId) &&
            Number.isInteger(incident.tabId) &&
            event.tabId === incident.tabId
        );
    }

    // --------------------------------------
    // Identify relevant interactions
    // --------------------------------------

    function isRelevantInteraction(event) {
        const type = String(event.type || "").toLowerCase();
        const details = event.details || {};

        if (type === "form_interaction") {
            return true;
        }

        if (type !== "user_click") {
            return false;
        }

        const element = String(
            details.element || ""
        ).toLowerCase();

        return INTERACTIVE_ELEMENTS.has(element);
    }

    // --------------------------------------
    // Correlate events with an incident
    // --------------------------------------

    function correlateEvents(events, incident) {
        if (
            !Array.isArray(events) ||
            !incident ||
            !Number.isFinite(incident.timestamp) ||
            !Number.isInteger(incident.tabId)
        ) {
            return [];
        }

        const triggerEventId =
            incident.triggerEventId ||
            incident.incident?.triggerEventId ||
            null;

        const cutoff =
            incident.timestamp - CORRELATION_WINDOW_MS;

        const candidates = events.filter(event => {
            if (!event || typeof event !== "object") {
                return false;
            }

            if (!isSameTab(event, incident)) {
                return false;
            }

            if (!Number.isFinite(event.timestamp)) {
                return false;
            }

            if (
                event.timestamp < cutoff ||
                event.timestamp > incident.timestamp
            ) {
                return false;
            }

            if (!isSamePage(event, incident)) {
                return false;
            }

            const eventType = String(
                event.type || ""
            ).toLowerCase();

            const isTrigger =
                Boolean(triggerEventId) &&
                (event.id || event.eventId) === triggerEventId;

            // Always preserve the exact triggering event.
            if (isTrigger) {
                return true;
            }

            // Exclude unrelated errors from the reproduction path.
            if (ERROR_EVENT_TYPES.has(eventType)) {
                return false;
            }

            return isRelevantInteraction(event);
        });

        candidates.sort(
            (a, b) => a.timestamp - b.timestamp
        );

        const clicks = candidates.filter(event =>
            String(event.type || "").toLowerCase() === "user_click"
        );

        const formInteractions = candidates.filter(event =>
            String(event.type || "").toLowerCase() === "form_interaction"
        );

        const selectedInteractions = [];

        // Retain form interactions that occurred before the latest click.
        const latestClick =
            clicks.length > 0
                ? clicks[clicks.length - 1]
                : null;

        const relevantForms = latestClick
            ? formInteractions.filter(event =>
                event.timestamp <= latestClick.timestamp
            )
            : formInteractions;

        selectedInteractions.push(...relevantForms);

        // Retain only the latest relevant click.
        if (latestClick) {
            selectedInteractions.push(latestClick);
        }

        // Preserve the exact triggering error event.
        const triggerEvent = candidates.find(event =>
            Boolean(triggerEventId) &&
            (event.id || event.eventId) === triggerEventId
        );

        if (triggerEvent) {
            selectedInteractions.push(triggerEvent);
        }

        selectedInteractions.sort(
            (a, b) => a.timestamp - b.timestamp
        );

        return selectedInteractions.map(event => ({
            eventId: event.id || event.eventId || "",
            type: event.type,
            timestamp: event.timestamp,
            tabId: event.tabId,
            pageUrl: event.pageUrl || "",
            details: event.details || {}
        }));
    }

    // --------------------------------------
    // Generate reproduction timeline
    // --------------------------------------

    function generateTimeline(correlatedEvents) {
        if (!Array.isArray(correlatedEvents)) {
            return [];
        }

        return correlatedEvents.map((event, index) => {
            let description = "Browser activity recorded";

            switch (event.type) {
                case "user_click":
                    description =
                        "User clicked " +
                        (event.details?.element || "an element");
                    break;

                case "form_interaction":
                    description =
                        "User interacted with a form element";
                    break;

                case "network_error": {
                    const status =
                        event.details?.status ??
                        event.details?.statusCode;

                    description =
                        "Network request failed" +
                        (
                            status !== undefined &&
                            status !== null
                                ? " (HTTP " + status + ")"
                                : ""
                        );
                    break;
                }

                case "runtime_error":
                    description =
                        "JavaScript runtime error occurred";
                    break;

                case "unhandled_rejection":
                    description =
                        "Unhandled Promise rejection occurred";
                    break;

                case "resource_error":
                    description =
                        "Page resource failed to load";
                    break;

                case "console_error":
                    description =
                        "Console error occurred";
                    break;
            }

            return {
                step: index + 1,
                eventId: event.eventId || event.id || "",
                type: event.type || event.eventType || "unknown",
                eventType: event.type || event.eventType || "unknown",
                timestamp: event.timestamp,
                description
            };
        });
    }

    // --------------------------------------
    // Expose correlator
    // --------------------------------------

    self.ReproLensEventCorrelator = {
        correlateEvents,
        generateTimeline,
        CORRELATION_WINDOW_MS
    };

})();
