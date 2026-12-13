
// ==========================================
// ReproLens 2.0 - Integrated Incident Pipeline
// ==========================================

// Load all core modules
importScripts(
    "../core/event-buffer.js",
    "../core/incident-detector.js",
    "../core/event-correlator.js",
    "../core/diagnosis-engine.js",
    "../core/privacy-sanitizer.js"
);

const EVENTS_KEY = "reprolens_events";
const INCIDENTS_KEY = "reprolens_incidents";

const MAX_TOTAL_EVENTS = 1000;
const MAX_INCIDENTS = 200;

const MAX_EVENT_SIZE = 8192;
const EVENT_WINDOW_MS = 60 * 1000;
const MAX_FUTURE_TIMESTAMP_MS = 5000;

const MAX_ERROR_EVENTS_PER_TAB = 120;
const MAX_INTERACTION_EVENTS_PER_TAB = 240;
const MAX_TRACKED_TABS = 1000;

const ALLOWED_EVENT_TYPES = new Set([
    "runtime_error",
    "unhandled_rejection",
    "network_error",
    "user_click",
    "form_interaction",
    "resource_error",
    "console_error"
]);

const ERROR_EVENT_TYPES = new Set([
    "runtime_error",
    "unhandled_rejection",
    "network_error",
    "resource_error",
    "console_error"
]);

const ALLOWED_DETAIL_FIELDS = new Set([
    "message",
    "filename",
    "line",
    "column",
    "method",
    "status",
    "resourceType",
    "element",
    "action"
]);

// ------------------------------------------
// Serialize storage operations
// ------------------------------------------

let storageQueue = Promise.resolve();

function queueStorageOperation(operation) {
    const task = storageQueue.then(operation);

    storageQueue = task.catch(error => {
        console.error("[ReproLens] Storage queue error:", error);
    });

    return task;
}

// ------------------------------------------
// Event rate limiting
// ------------------------------------------

const tabRateLimits = new Map();

function allowEventForTab(tabId, eventType) {
    const now = Date.now();
    const isError = ERROR_EVENT_TYPES.has(eventType);

    let tabLimits = tabRateLimits.get(tabId);

    if (!tabLimits) {
        if (tabRateLimits.size >= MAX_TRACKED_TABS) {
            const oldestTab = tabRateLimits.keys().next().value;
            tabRateLimits.delete(oldestTab);
        }

        tabLimits = {
            errors: [],
            interactions: [],
            lastSeen: now
        };

        tabRateLimits.set(tabId, tabLimits);
    }

    tabLimits.lastSeen = now;

    const bucket = isError
        ? tabLimits.errors
        : tabLimits.interactions;

    const maximum = isError
        ? MAX_ERROR_EVENTS_PER_TAB
        : MAX_INTERACTION_EVENTS_PER_TAB;

    while (
        bucket.length > 0 &&
        now - bucket[0] > EVENT_WINDOW_MS
    ) {
        bucket.shift();
    }

    if (bucket.length >= maximum) {
        return false;
    }

    bucket.push(now);

    // Remove inactive tab entries periodically.
    if (tabRateLimits.size > 100) {
        for (const [id, limits] of tabRateLimits) {
            if (now - limits.lastSeen > EVENT_WINDOW_MS * 2) {
                tabRateLimits.delete(id);
            }
        }
    }

    return true;
}

// ------------------------------------------
// Incoming event validation
// ------------------------------------------

function isPlainObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return false;
    }

    try {
        const prototype = Object.getPrototypeOf(value);

        return (
            prototype === Object.prototype ||
            prototype === null
        );
    } catch {
        return false;
    }
}

function sanitizeIncomingDetails(rawDetails) {
    if (!isPlainObject(rawDetails)) {
        throw new Error("Invalid event details.");
    }

    const safeDetails = {};

    for (const key of Object.keys(rawDetails)) {
        if (!ALLOWED_DETAIL_FIELDS.has(key)) {
            continue;
        }

        const value = rawDetails[key];

        if (typeof value === "string") {
            safeDetails[key] = value.slice(0, 500);
            continue;
        }

        if (
            ["line", "column", "status"].includes(key) &&
            Number.isInteger(value) &&
            value >= 0 &&
            value <= 999999
        ) {
            safeDetails[key] = value;
        }
    }

    return safeDetails;
}

function validateIncomingEvent(message, sender) {
    if (!isPlainObject(message) || !isPlainObject(message.event)) {
        throw new Error("Invalid event message.");
    }

    const tabId = sender.tab?.id;

    if (!Number.isInteger(tabId) || tabId < 0) {
        throw new Error("Event does not belong to a browser tab.");
    }

    const incoming = message.event;

    if (!ALLOWED_EVENT_TYPES.has(incoming.type)) {
        throw new Error("Invalid or unsupported event type.");
    }

    const now = Date.now();
    const timestamp = incoming.timestamp;

    if (
        !Number.isFinite(timestamp) ||
        timestamp < now - EVENT_WINDOW_MS ||
        timestamp > now + MAX_FUTURE_TIMESTAMP_MS
    ) {
        throw new Error("Invalid or expired event timestamp.");
    }

    const details = sanitizeIncomingDetails(incoming.details);

    const sanitizer = ReproLensPrivacySanitizer;

    const safeDetails = sanitizer.sanitizeObject(details);

    if (!isPlainObject(safeDetails)) {
        throw new Error("Event details could not be sanitized.");
    }

    const safeEvent = {
        id: crypto.randomUUID(),
        tabId,
        type: incoming.type,
        timestamp,
        pageUrl: sanitizer.sanitizeURL(sender.url || ""),
        details: safeDetails
    };

    let serializedSize;

    try {
        serializedSize = JSON.stringify(safeEvent).length;
    } catch {
        throw new Error("Event could not be serialized.");
    }

    if (serializedSize > MAX_EVENT_SIZE) {
        throw new Error("Event payload exceeds the allowed size.");
    }

    if (!allowEventForTab(tabId, incoming.type)) {
        throw new Error("Event rate limit exceeded.");
    }

    return safeEvent;
}

// ------------------------------------------
// Save event and process incident
// ------------------------------------------

async function processIncomingEvent(message, sender) {
    const safeEvent = validateIncomingEvent(message, sender);

    // Retrieve existing events and incidents.
    const result = await chrome.storage.local.get([
        EVENTS_KEY,
        INCIDENTS_KEY
    ]);

    let events = Array.isArray(result[EVENTS_KEY])
        ? result[EVENTS_KEY]
        : [];

    let incidents = Array.isArray(result[INCIDENTS_KEY])
        ? result[INCIDENTS_KEY]
        : [];

    // Update rolling event buffer.
    events = ReproLensEventBuffer.addEvent(
        events,
        safeEvent
    );

    // Enforce total event limit.
    if (events.length > MAX_TOTAL_EVENTS) {
        events = events.slice(-MAX_TOTAL_EVENTS);
    }

    let newIncident = null;

    // --------------------------------------
    // Detect incident
    // --------------------------------------

    const detectedIncident =
        ReproLensIncidentDetector.detectIncident(
            safeEvent
        );

    if (detectedIncident) {
        // ----------------------------------
        // Correlate preceding browser activity
        // ----------------------------------

        const relatedEvents =
            ReproLensEventCorrelator.correlateEvents(
                events,
                detectedIncident
            );

        // ----------------------------------
        // Generate reproduction timeline
        // ----------------------------------

        const timeline =
            ReproLensEventCorrelator.generateTimeline(
                relatedEvents
            );

        // ----------------------------------
        // Diagnose using collected evidence
        // ----------------------------------

        const diagnosis =
            ReproLensDiagnosisEngine.diagnoseIncident(
                detectedIncident,
                relatedEvents
            );

        // ----------------------------------
        // Build complete incident report
        // ----------------------------------

        const report = {
            reportVersion: "1.0",

            incident: detectedIncident,

            reproduction: {
                eventCount: relatedEvents.length,
                timeline
            },

            correlatedEvents: relatedEvents,

            diagnosis,

            generatedAt: Date.now()
        };

        // Apply final privacy filtering.
       newIncident = ReproLensPrivacySanitizer.sanitizeReport(report);

        incidents.push(newIncident);

        // Keep only latest incidents.
        if (incidents.length > MAX_INCIDENTS) {
            incidents = incidents.slice(-MAX_INCIDENTS);
        }
    }

    // --------------------------------------
    // Persist events and incidents
    // --------------------------------------

    await chrome.storage.local.set({
        [EVENTS_KEY]: events,
        [INCIDENTS_KEY]: incidents
    });

    return {
        eventId: safeEvent.id,
        incidentCreated: Boolean(newIncident),
        incidentId: newIncident?.incident?.incidentId || null
    };
}

// ------------------------------------------
// Receive messages from content scripts
// ------------------------------------------

chrome.runtime.onMessage.addListener(
    (message, sender, sendResponse) => {
        if (message?.type !== "REPROLENS_EVENT") {
            return;
        }

        queueStorageOperation(() =>
            processIncomingEvent(message, sender)
        )
        .then(result => {
            sendResponse({
                success: true,
                ...result
            });
        })
        .catch(error => {
            console.error(
                "[ReproLens] Processing failed:",
                error
            );

            sendResponse({
                success: false,
                error: error.message
            });
        });

        return true;
    }
);

// ------------------------------------------
// Initialize extension storage
// ------------------------------------------

chrome.runtime.onInstalled.addListener(async () => {
    const result = await chrome.storage.local.get([
        EVENTS_KEY,
        INCIDENTS_KEY
    ]);

    const updates = {};

    if (!Array.isArray(result[EVENTS_KEY])) {
        updates[EVENTS_KEY] = [];
    }

    if (!Array.isArray(result[INCIDENTS_KEY])) {
        updates[INCIDENTS_KEY] = [];
    }

    if (Object.keys(updates).length > 0) {
        await chrome.storage.local.set(updates);
    }

    console.log("[ReproLens] Incident pipeline initialized.");
});

// ==========================================
// Dashboard Communication
// ==========================================

// Only allow requests from our local dashboard.
function isAllowedDashboard(sender) {
    try {
        const origin = new URL(sender.url).origin;

        return (
            origin === "http://localhost:5173" ||
            origin === "http://127.0.0.1:5173"
        );
    } catch {
        return false;
    }
}

chrome.runtime.onMessageExternal.addListener(
    (message, sender, sendResponse) => {
        if (!isAllowedDashboard(sender)) {
            sendResponse({
                success: false,
                error: "Unauthorized dashboard origin."
            });

            return;
        }

        if (message?.type !== "REPROLENS_GET_DASHBOARD_DATA") {
            sendResponse({
                success: false,
                error: "Unsupported dashboard request."
            });

            return;
        }

        queueStorageOperation(async () => {
            const result = await chrome.storage.local.get([
                INCIDENTS_KEY,
                EVENTS_KEY
            ]);

            const incidents = Array.isArray(result[INCIDENTS_KEY])
                ? result[INCIDENTS_KEY]
                : [];

            const events = Array.isArray(result[EVENTS_KEY])
                ? result[EVENTS_KEY]
                : [];

            const diagnosed = incidents.filter(item =>
                item?.diagnosis
            ).length;

            const highSeverity = incidents.filter(item => {
                const severity = String(
                    item?.incident?.severity || ""
                ).toLowerCase();

                return severity === "high";
            }).length;

            const pending = incidents.filter(item =>
                !["resolved", "closed"].includes(
                    String(
                        item?.incident?.status || ""
                    ).toLowerCase()
                )
            ).length;

            return {
                incidents: [...incidents].reverse(),

                stats: {
                    totalIncidents: incidents.length,
                    highSeverity,
                    diagnosed,
                    pendingReview: pending
                },

                totalEvents: events.length
            };
        })
        .then(data => {
            sendResponse({
                success: true,
                ...data
            });
        })
        .catch(error => {
            console.error(
                "[ReproLens] Dashboard request failed:",
                error
            );

            sendResponse({
                success: false,
                error: error.message
            });
        });

        return true;
    }
);

console.log("[ReproLens] Background service worker loaded.");
