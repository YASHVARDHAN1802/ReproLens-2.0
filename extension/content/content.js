
// ============================================
// ReproLens 2.0 - Content Script
// Runs in Chrome's isolated extension world
// ============================================

(() => {
    "use strict";

    // Prevent duplicate initialization
    if (window.__REPROLENS_CONTENT_ACTIVE__) {
        return;
    }

    window.__REPROLENS_CONTENT_ACTIVE__ = true;

    const MESSAGE_SOURCE = "__REPROLENS_MONITOR__";

    const ALLOWED_EVENT_TYPES = new Set([
        "runtime_error",
        "unhandled_rejection",
        "network_error",
        "resource_error",
        "console_error",
        "user_click",
        "form_interaction"
    ]);

    const ALLOWED_FIELDS = new Set([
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

    const ERROR_EVENT_TYPES = new Set([
        "runtime_error",
        "unhandled_rejection",
        "network_error",
        "resource_error",
        "console_error"
    ]);

    const MAX_TEXT_LENGTH = 500;
    const MAX_EVENT_SIZE = 8192;
    const RATE_WINDOW_MS = 60 * 1000;
    const MAX_ERROR_EVENTS_PER_WINDOW = 120;
    const MAX_INTERACTION_EVENTS_PER_WINDOW = 240;

    const rateLimits = {
        errors: [],
        interactions: []
    };

    // ----------------------------------------
    // Privacy utilities
    // ----------------------------------------

    function sanitizeURL(value) {
        if (typeof value !== "string" || !value.trim()) {
            return "";
        }

        try {
            const parsed = new URL(value, window.location.href);

            if (
                parsed.protocol !== "http:" &&
                parsed.protocol !== "https:"
            ) {
                return "";
            }

            return `${parsed.origin}${parsed.pathname}`;
        } catch {
            return "";
        }
    }

    function sanitizeText(value) {
        if (typeof value !== "string") {
            return "";
        }

        let text = value;

        text = text.replace(
            /https?:\/\/[^\s"'<>]+/gi,
            (url) => sanitizeURL(url) || "[redacted-url]"
        );

        text = text.replace(
            /\b(password|passwd|token|access_token|refresh_token|authorization|api[_-]?key|secret|cookie|session)\s*[:=]\s*([^\s,;]+)/gi,
            "$1=[REDACTED]"
        );

        text = text.replace(
            /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
            "[REDACTED_EMAIL]"
        );

        return text.slice(0, MAX_TEXT_LENGTH);
    }

    // ----------------------------------------
    // Event validation
    // ----------------------------------------

    function isPlainObject(value) {
        if (!value || typeof value !== "object" || Array.isArray(value)) {
            return false;
        }

        try {
            const prototype = Object.getPrototypeOf(value);
            return prototype === Object.prototype || prototype === null;
        } catch {
            return false;
        }
    }

    function sanitizeDetails(rawDetails) {
        if (!isPlainObject(rawDetails)) {
            return null;
        }

        const details = {};

        try {
            for (const key of Object.keys(rawDetails)) {
                if (!ALLOWED_FIELDS.has(key)) {
                    continue;
                }

                const value = rawDetails[key];

                if (typeof value === "string") {
                    if (key === "filename") {
                        details.filename = sanitizeURL(value);
                    } else {
                        details[key] = sanitizeText(value);
                    }
                } else if (
                    ["line", "column", "status"].includes(key) &&
                    Number.isInteger(value) &&
                    value >= 0 &&
                    value <= 999999
                ) {
                    details[key] = value;
                }
            }
        } catch {
            return null;
        }

        return details;
    }

    function validateEvent(rawEvent) {
        try {
            if (!isPlainObject(rawEvent)) {
                return null;
            }

            if (!ALLOWED_EVENT_TYPES.has(rawEvent.type)) {
                return null;
            }

            const now = Date.now();
            const timestamp = rawEvent.timestamp;

            if (
                !Number.isFinite(timestamp) ||
                timestamp < now - RATE_WINDOW_MS ||
                timestamp > now + 5000
            ) {
                return null;
            }

            const details = sanitizeDetails(rawEvent.details);

            if (!details) {
                return null;
            }

            const safeEvent = {
                type: rawEvent.type,
                timestamp,
                details
            };

            if (JSON.stringify(safeEvent).length > MAX_EVENT_SIZE) {
                return null;
            }

            return safeEvent;
        } catch {
            return null;
        }
    }

    // ----------------------------------------
    // Separate rate limits
    // ----------------------------------------

    function allowEvent(type) {
        const now = Date.now();
        const isError = ERROR_EVENT_TYPES.has(type);

        const bucket = isError
            ? rateLimits.errors
            : rateLimits.interactions;

        const maximum = isError
            ? MAX_ERROR_EVENTS_PER_WINDOW
            : MAX_INTERACTION_EVENTS_PER_WINDOW;

        while (
            bucket.length > 0 &&
            now - bucket[0] > RATE_WINDOW_MS
        ) {
            bucket.shift();
        }

        if (bucket.length >= maximum) {
            return false;
        }

        bucket.push(now);
        return true;
    }

    // ----------------------------------------
    // Send validated events to service worker
    // ----------------------------------------

    function sendEvent(rawEvent) {
        const safeEvent = validateEvent(rawEvent);

        if (!safeEvent || !allowEvent(safeEvent.type)) {
            return;
        }

        try {
            chrome.runtime.sendMessage(
                {
                    type: "REPROLENS_EVENT",
                    event: safeEvent
                },
                () => {
                    // Access lastError to avoid unchecked runtime errors.
                    if (chrome.runtime.lastError) {
                        // Extension may be reloading or unavailable.
                    }
                }
            );
        } catch {
            // Never interrupt webpage functionality.
        }
    }

    // ----------------------------------------
    // Receive events from MAIN-world monitor
    // ----------------------------------------

    window.addEventListener("message", (event) => {
        try {
            if (event.source !== window) {
                return;
            }

            const message = event.data;

            if (!isPlainObject(message)) {
                return;
            }

            if (message.source !== MESSAGE_SOURCE) {
                return;
            }

            sendEvent({
                type: message.type,
                timestamp: message.timestamp,
                details: message.details
            });
        } catch {
            // Ignore invalid bridge messages.
        }
    });

    // ----------------------------------------
    // Normalize interactive element labels
    // ----------------------------------------

    function getElementDescription(element) {
        if (!element || !element.tagName) {
            return "";
        }

        const tag = element.tagName.toLowerCase();
        const role = (
            element.getAttribute("role") || ""
        ).toLowerCase();

        if (tag === "button") {
            return "button";
        }

        if (tag === "a") {
            return "a";
        }

        if (tag === "input") {
            const inputType = (
                element.getAttribute("type") || "text"
            ).toLowerCase();

            if (inputType === "checkbox") {
                return "checkbox";
            }

            if (inputType === "radio") {
                return "radio";
            }

            if (inputType === "submit") {
                return "submit";
            }

            return "input";
        }

        if (tag === "select") {
            return "select";
        }

        if (tag === "textarea") {
            return "textarea";
        }

        if (role === "button") {
            return "button";
        }

        if (role === "checkbox") {
            return "checkbox";
        }

        if (role === "radio") {
            return "radio";
        }

        return "";
    }

    function findInteractiveElement(target) {
        if (!(target instanceof Element)) {
            return null;
        }

        try {
            return target.closest(
                "button, a, input, select, textarea, [role='button'], [role='checkbox'], [role='radio']"
            );
        } catch {
            return null;
        }
    }

    // ----------------------------------------
    // User click tracking
    // ----------------------------------------

    document.addEventListener(
        "click",
        (event) => {
            try {
                const element = findInteractiveElement(event.target);

                if (!element) {
                    return;
                }

                const description = getElementDescription(element);

                if (!description) {
                    return;
                }

                sendEvent({
                    type: "user_click",
                    timestamp: Date.now(),
                    details: {
                        element: description,
                        action: "click"
                    }
                });
            } catch {
                // Ignore interaction tracking errors.
            }
        },
        true
    );

    // ----------------------------------------
    // Form interaction tracking
    // Values are deliberately never collected.
    // ----------------------------------------

    document.addEventListener(
        "change",
        (event) => {
            try {
                const target = event.target;

                if (!(target instanceof Element)) {
                    return;
                }

                const tag = target.tagName.toLowerCase();

                if (
                    tag !== "input" &&
                    tag !== "select" &&
                    tag !== "textarea"
                ) {
                    return;
                }

                const description = getElementDescription(target);

                if (!description) {
                    return;
                }

                sendEvent({
                    type: "form_interaction",
                    timestamp: Date.now(),
                    details: {
                        element: description,
                        action: "change"
                    }
                });
            } catch {
                // Ignore form tracking errors.
            }
        },
        true
    );

})();
