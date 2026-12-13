
/* ==========================================
   ReproLens 2.0 - Privacy Sanitizer
   Layered Privacy Sanitization
   ========================================== */

(function () {
    "use strict";

    const REDACTED = "[REDACTED]";
    const SAFE_HOST = "redacted-host.invalid";

    const MAX_TEXT_LENGTH = 500;
    const MAX_DEPTH = 8;
    const MAX_ARRAY_LENGTH = 100;
    const MAX_OBJECT_PROPERTIES = 200;

    const SENSITIVE_KEYS = [
        "password",
        "passwd",
        "token",
        "authorization",
        "api_key",
        "apikey",
        "secret",
        "email",
        "phone",
        "mobile",
        "username",
        "address",
        "dateofbirth",
        "birthdate",
        "credit_card",
        "card_number",
        "cvv",
        "ssn",
        "cookie",
        "session",
        "formvalue",
        "fieldvalue",
        "typedvalue"
    ];

    // ----------------------------------------
    // Sensitive key detection
    // ----------------------------------------

    function isSensitiveKey(key) {
        const normalized = String(key)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");

        return SENSITIVE_KEYS.some(item =>
            normalized.includes(
                item.replace(/[^a-z0-9]/g, "")
            )
        );
    }

    // ----------------------------------------
    // Private IPv4 detection
    // ----------------------------------------

    function isPrivateIPv4(hostname) {
        const parts = hostname.split(".").map(Number);

        if (
            parts.length !== 4 ||
            parts.some(part =>
                !Number.isInteger(part) ||
                part < 0 ||
                part > 255
            )
        ) {
            return false;
        }

        const [a, b] = parts;

        return (
            a === 10 ||
            a === 127 ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            (a === 169 && b === 254) ||
            a === 0
        );
    }

    // ----------------------------------------
    // Private IPv6 and local hostname detection
    // ----------------------------------------

    function isPrivateIPv6(hostname) {
        const host = hostname
            .toLowerCase()
            .replace(/^\[/, "")
            .replace(/\]$/, "");

        return (
            host === "::" ||
            host === "::1" ||
            host.startsWith("fc") ||
            host.startsWith("fd") ||
            /^fe[89ab]/.test(host)
        );
    }

    function isLocalHostname(hostname) {
        const host = hostname.toLowerCase();

        return (
            host === "localhost" ||
            host.endsWith(".localhost") ||
            host === "0.0.0.0"
        );
    }

    // ----------------------------------------
    // URL sanitization
    // ----------------------------------------

    function sanitizeURL(value) {
        if (!value || typeof value !== "string") {
            return "";
        }

        try {
            const url = new URL(value);

            // Only retain ordinary web URLs.
            if (
                url.protocol !== "http:" &&
                url.protocol !== "https:"
            ) {
                return "";
            }

            // Remove query parameters and fragments.
            url.search = "";
            url.hash = "";

            // Remove embedded credentials.
            url.username = "";
            url.password = "";

            // Mask private and local addresses.
            if (
                isPrivateIPv4(url.hostname) ||
                isPrivateIPv6(url.hostname) ||
                isLocalHostname(url.hostname)
            ) {
                url.hostname = SAFE_HOST;
            }

            // Sanitize path segments.
            url.pathname = url.pathname
                .split("/")
                .map(segment => {
                    let decoded;

                    try {
                        decoded = decodeURIComponent(segment);
                    } catch {
                        return REDACTED;
                    }

                    if (
                        decoded.length > 24 ||
                        /^[0-9a-f]{24,}$/i.test(decoded) ||
                        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(decoded) ||
                        /^\d{8,}$/.test(decoded)
                    ) {
                        return REDACTED;
                    }

                    return segment;
                })
                .join("/");

            return url.origin + url.pathname;

        } catch {
            return "";
        }
    }

    // ----------------------------------------
    // Text sanitization
    // ----------------------------------------

    function sanitizeText(value, maxLength = MAX_TEXT_LENGTH) {
        if (typeof value !== "string") {
            return "";
        }

        let safe = value;
        const savedUUIDs = [];

        // Preserve UUIDs while redacting numeric sequences.
        safe = safe.replace(
            /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
            uuid => {
                const marker = `RLUUID${savedUUIDs.length}END`;
                savedUUIDs.push(uuid);
                return marker;
            }
        );

        // Sanitize embedded HTTP(S) URLs.
        safe = safe.replace(
            /https?:\/\/[^\s"'<>]+/gi,
            url => {
                const trailing = url.match(/[),.;!?]+$/)?.[0] || "";
                const cleanURL = trailing
                    ? url.slice(0, -trailing.length)
                    : url;

                return sanitizeURL(cleanURL) + trailing;
            }
        );

        // Redact common credential assignments.
        safe = safe.replace(
            /\b(password|passwd|token|access_token|refresh_token|authorization|api[_-]?key|secret)\s*[:=]\s*[^,\s]+/gi,
            "$1=[REDACTED]"
        );

        // Redact email addresses.
        safe = safe.replace(
            /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
            REDACTED
        );

        // Redact card-number-like sequences.
        safe = safe.replace(
            /\b(?:\d[ -]?){13,19}\b/g,
            REDACTED
        );

        // Redact recognizable phone-number patterns.
        safe = safe.replace(
            /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)\d{3,5}[\s.-]?\d{3,5}/g,
            REDACTED
        );

        // Restore protected UUIDs.
        savedUUIDs.forEach((uuid, index) => {
            safe = safe.replace(`RLUUID${index}END`, uuid);
        });

        const limit = Number.isFinite(maxLength)
            ? Math.max(0, Math.min(maxLength, MAX_TEXT_LENGTH))
            : MAX_TEXT_LENGTH;

        return safe.slice(0, limit);
    }

    // ----------------------------------------
    // URL field detection
    // ----------------------------------------

    function isURLField(key) {
        return /^(url|pageurl|filename|href|src|uri)$/i.test(
            String(key)
        );
    }

    function sanitizeURLField(key, value) {
        // Preserve useful relative source filenames.
        if (
            String(key).toLowerCase() === "filename" &&
            !/^[a-z][a-z0-9+.-]*:/i.test(value) &&
            !value.startsWith("//")
        ) {
            return sanitizeText(value);
        }

        return sanitizeURL(value);
    }

    // ----------------------------------------
    // Recursive object sanitization
    // ----------------------------------------

    function sanitizeObject(value, depth = 0, ancestors = new WeakSet()) {
        if (depth > MAX_DEPTH) {
            return REDACTED;
        }

        if (typeof value === "string") {
            return sanitizeText(value);
        }

        if (
            value === null ||
            typeof value === "number" ||
            typeof value === "boolean"
        ) {
            return value;
        }

        if (typeof value !== "object") {
            return REDACTED;
        }

        if (ancestors.has(value)) {
            return REDACTED;
        }

        ancestors.add(value);

        try {
            if (Array.isArray(value)) {
                return value
                    .slice(0, MAX_ARRAY_LENGTH)
                    .map(item =>
                        sanitizeObject(item, depth + 1, ancestors)
                    );
            }

            const safeObject = {};
            const keys = Object.keys(value).slice(
                0,
                MAX_OBJECT_PROPERTIES
            );

            for (const key of keys) {
                try {
                    const item = value[key];

                    if (isSensitiveKey(key)) {
                        safeObject[key] = REDACTED;
                        continue;
                    }

                    if (typeof item === "string") {
                        safeObject[key] = isURLField(key)
                            ? sanitizeURLField(key, item)
                            : sanitizeText(item);

                    } else if (
                        typeof item === "number" ||
                        typeof item === "boolean" ||
                        item === null
                    ) {
                        safeObject[key] = item;

                    } else if (typeof item === "object") {
                        safeObject[key] = sanitizeObject(
                            item,
                            depth + 1,
                            ancestors
                        );

                    } else {
                        safeObject[key] = REDACTED;
                    }
                } catch {
                    safeObject[key] = REDACTED;
                }
            }

            return safeObject;

        } finally {
            ancestors.delete(value);
        }
    }

    // ----------------------------------------
    // Sanitize complete incident report
    // ----------------------------------------

    function sanitizeReport(report) {
        if (
            !report ||
            typeof report !== "object" ||
            Array.isArray(report)
        ) {
            throw new Error("Invalid incident report.");
        }

        return sanitizeObject(report);
    }

    // ----------------------------------------
    // Expose public API
    // ----------------------------------------

    self.ReproLensPrivacySanitizer = {
        sanitizeURL,
        sanitizeText,
        sanitizeObject,
        sanitizeReport
    };

})();
