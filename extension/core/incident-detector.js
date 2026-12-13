
// ==========================================
// ReproLens 2.0 - Incident Detector
// Identifies important browser failures
// ==========================================

(function () {
    "use strict";

    const INCIDENT_TYPES = new Set([
        "runtime_error",
        "unhandled_rejection",
        "network_error",
        "resource_error",
        "console_error"
    ]);

    // --------------------------------------
    // Validate event timestamp
    // --------------------------------------

    function getValidTimestamp(timestamp) {
        const now = Date.now();

        if (
            !Number.isFinite(timestamp) ||
            timestamp <= 0 ||
            timestamp > now + 5000 ||
            timestamp < now - 60 * 1000
        ) {
            return null;
        }

        return timestamp;
    }

    // --------------------------------------
    // Validate HTTP status
    // --------------------------------------

    function getHttpStatus(event) {
        const rawStatus = event?.details?.status;

        if (
            typeof rawStatus === "number" &&
            Number.isInteger(rawStatus) &&
            rawStatus >= 0 &&
            rawStatus <= 599
        ) {
            return rawStatus;
        }

        if (
            typeof rawStatus === "string" &&
            /^(0|[1-5]\d{2})$/.test(rawStatus.trim())
        ) {
            return Number(rawStatus);
        }

        return null;
    }

    // --------------------------------------
    // Determine incident severity
    // --------------------------------------

    function determineSeverity(event) {
        if (
            event.type === "runtime_error" ||
            event.type === "unhandled_rejection"
        ) {
            return "high";
        }

        if (event.type === "console_error") {
            return "medium";
        }

        if (event.type === "network_error") {
            const status = getHttpStatus(event);

            if (status !== null && status >= 500) {
                return "high";
            }

            if (
                status === 401 ||
                status === 403 ||
                status === 404
            ) {
                return "medium";
            }

            // Status zero may indicate a network failure,
            // cancellation, CORS restriction or another browser-level issue.
            if (status === 0) {
                return "medium";
            }

            return "medium";
        }

        if (event.type === "resource_error") {
            return "low";
        }

        return "low";
    }

    // --------------------------------------
    // Generate incident title
    // --------------------------------------

    function generateTitle(event) {
        switch (event.type) {
            case "runtime_error":
                return "JavaScript Runtime Error";

            case "unhandled_rejection":
                return "Unhandled Promise Rejection";

            case "network_error":
                return "Network Request Failure";

            case "resource_error":
                return "Page Resource Loading Failure";

            case "console_error":
                return "Browser Console Error";

            default:
                return "Browser Incident";
        }
    }

    // --------------------------------------
    // Generate incident summary
    // --------------------------------------

    function generateSummary(event) {
        const details =
            event.details && typeof event.details === "object"
                ? event.details
                : {};

        switch (event.type) {
            case "runtime_error":
                return details.message ||
                    "A JavaScript runtime error occurred.";

            case "unhandled_rejection":
                return details.message ||
                    "An unhandled Promise rejection occurred.";

            case "network_error":
                return details.message ||
                    "A network request failed.";

            case "resource_error":
                return details.message ||
                    "A page resource failed to load.";

            case "console_error":
                return details.message ||
                    "An application error was reported through the browser console.";

            default:
                return "An unexpected browser event occurred.";
        }
    }

    // --------------------------------------
    // Detect whether an event is an incident
    // --------------------------------------

    function detectIncident(event) {
        if (
            !event ||
            typeof event !== "object" ||
            Array.isArray(event)
        ) {
            return null;
        }

        if (!INCIDENT_TYPES.has(event.type)) {
            return null;
        }

        const timestamp = getValidTimestamp(event.timestamp);

        if (timestamp === null) {
            return null;
        }

        const severity = determineSeverity(event);

        return {
            incidentId: crypto.randomUUID(),

            title: generateTitle(event),

            category: event.type,

            severity,

            summary: generateSummary(event),

            timestamp,

            tabId: event.tabId,

            pageUrl: event.pageUrl || "",

            triggerEventId: event.id || "",

            status: "detected"
        };
    }

    // --------------------------------------
    // Expose detector to service worker
    // --------------------------------------

    self.ReproLensIncidentDetector = {
        detectIncident,
        determineSeverity,
        generateTitle,
        generateSummary
    };

})();
