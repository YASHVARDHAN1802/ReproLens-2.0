
// ============================================
// ReproLens 2.0 - Page Monitor
// Runs in the webpage's MAIN JavaScript world
// ============================================

(() => {
    "use strict";

    // Prevent duplicate initialization
    if (window.__REPROLENS_MONITOR_ACTIVE__) {
        return;
    }

    window.__REPROLENS_MONITOR_ACTIVE__ = true;

    const MESSAGE_SOURCE = "__REPROLENS_MONITOR__";
    const MAX_MESSAGE_LENGTH = 500;
    const MAX_CONSOLE_CACHE = 100;
    const CONSOLE_DUPLICATE_WINDOW = 2000;

    // ----------------------------------------
    // Privacy utilities
    // ----------------------------------------

    function sanitizeURL(value) {
        if (typeof value !== "string" || !value.trim()) {
            return "";
        }

        try {
            const parsed = new URL(value, window.location.href);

            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
                return "";
            }

            return `${parsed.origin}${parsed.pathname}`;
        } catch {
            return "";
        }
    }

    function sanitizeMessage(value) {
        let message = String(value ?? "");

        message = message.replace(
            /https?:\/\/[^\s"'<>]+/gi,
            (url) => sanitizeURL(url) || "[redacted-url]"
        );

        message = message.replace(
            /\b(password|passwd|token|access_token|refresh_token|authorization|api[_-]?key|secret)\s*[:=]\s*([^\s,;]+)/gi,
            "$1=[REDACTED]"
        );

        message = message.replace(
            /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
            "[REDACTED_EMAIL]"
        );

        return message.slice(0, MAX_MESSAGE_LENGTH);
    }

    function safeErrorMessage(reason) {
        if (reason instanceof Error) {
            return sanitizeMessage(reason.message || reason.name || "Unknown error");
        }

        if (typeof reason === "string") {
            return sanitizeMessage(reason);
        }

        if (
            typeof reason === "number" ||
            typeof reason === "boolean" ||
            reason === null ||
            reason === undefined
        ) {
            return sanitizeMessage(String(reason));
        }

        // Do not stringify arbitrary objects; custom conversion can execute page code.
        return "An unhandled rejection occurred";
    }

    function safeMethod(method) {
        if (typeof method !== "string") {
            return "GET";
        }

        const normalized = method.trim().toUpperCase();

        return /^[A-Z]{1,20}$/.test(normalized) ? normalized : "GET";
    }

    function safeResourceType(target) {
        if (!target || !target.tagName) {
            return "unknown";
        }

        return String(target.tagName).toLowerCase().slice(0, 30);
    }

    // ----------------------------------------
    // Event bridge
    // ----------------------------------------

    function reportEvent(type, details = {}) {
        try {
            window.postMessage(
                {
                    source: MESSAGE_SOURCE,
                    type,
                    timestamp: Date.now(),
                    details
                },
                window.location.origin
            );
        } catch {
            // Monitoring must never interrupt the webpage.
        }
    }

    // ----------------------------------------
    // Runtime JavaScript errors
    // ----------------------------------------

    window.addEventListener(
        "error",
        (event) => {
            try {
                if (event.target && event.target !== window) {
                    const resourceURL = sanitizeURL(
                        event.target.src ||
                        event.target.href ||
                        ""
                    );

                    reportEvent("resource_error", {
                        filename: resourceURL,
                        resourceType: safeResourceType(event.target),
                        message: "A page resource failed to load"
                    });

                    return;
                }

                reportEvent("runtime_error", {
                    message: sanitizeMessage(event.message || "JavaScript runtime error"),
                    filename: sanitizeURL(event.filename || ""),
                    line: Number.isFinite(event.lineno) ? event.lineno : 0,
                    column: Number.isFinite(event.colno) ? event.colno : 0
                });
            } catch {
                // Ignore monitoring errors.
            }
        },
        true
    );

    // ----------------------------------------
    // Unhandled promise rejections
    // ----------------------------------------

    window.addEventListener("unhandledrejection", (event) => {
        try {
            reportEvent("unhandled_rejection", {
                message: safeErrorMessage(event.reason)
            });
        } catch {
            // Ignore monitoring errors.
        }
    });

    // ----------------------------------------
    // Fetch monitoring
    // ----------------------------------------

    if (typeof window.fetch === "function") {
        const originalFetch = window.fetch;

        window.fetch = function (...args) {
            let requestURL = "";
            let requestMethod = "GET";

            try {
                const request = args[0];
                const options = args[1];

                if (typeof request === "string") {
                    requestURL = sanitizeURL(request);
                } else if (request instanceof URL) {
                    requestURL = sanitizeURL(request.href);
                } else if (request instanceof Request) {
                    requestURL = sanitizeURL(request.url);
                    requestMethod = safeMethod(request.method);
                }

                if (options && typeof options.method === "string") {
                    requestMethod = safeMethod(options.method);
                }
            } catch {
                // Keep request monitoring failures isolated.
            }

            return originalFetch.apply(this, args).then(
                (response) => {
                    try {
                        if (response.status >= 400) {
                            reportEvent("network_error", {
                                message: "Fetch request returned an unsuccessful HTTP status",
                                filename: requestURL,
                                method: requestMethod,
                                status: response.status,
                                resourceType: "fetch"
                            });
                        }
                    } catch {
                        // Do not affect the original response.
                    }

                    return response;
                },
                (error) => {
                    try {
                        reportEvent("network_error", {
                            message: safeErrorMessage(error),
                            filename: requestURL,
                            method: requestMethod,
                            status: 0,
                            resourceType: "fetch"
                        });
                    } catch {
                        // Do not affect the original rejection.
                    }

                    throw error;
                }
            );
        };
    }

    // ----------------------------------------
    // XMLHttpRequest monitoring
    // ----------------------------------------

    if (
        typeof window.XMLHttpRequest === "function" &&
        window.XMLHttpRequest.prototype
    ) {
        const originalOpen = XMLHttpRequest.prototype.open;
        const originalSend = XMLHttpRequest.prototype.send;

        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
            try {
                this.__reprolens_method__ = safeMethod(method);
                this.__reprolens_url__ = sanitizeURL(
                    typeof url === "string" ? url : ""
                );
            } catch {
                this.__reprolens_method__ = "GET";
                this.__reprolens_url__ = "";
            }

            return originalOpen.call(this, method, url, ...rest);
        };

        XMLHttpRequest.prototype.send = function (...args) {
            let reported = false;

            const reportFailure = (status, message) => {
                if (reported) {
                    return;
                }

                reported = true;

                reportEvent("network_error", {
                    message,
                    filename: this.__reprolens_url__ || "",
                    method: this.__reprolens_method__ || "GET",
                    status,
                    resourceType: "xhr"
                });
            };

            this.addEventListener("loadend", () => {
                try {
                    if (this.status >= 400) {
                        reportFailure(
                            this.status,
                            "XMLHttpRequest returned an unsuccessful HTTP status"
                        );
                    } else if (this.status === 0) {
                        reportFailure(
                            0,
                            "XMLHttpRequest did not complete successfully"
                        );
                    }
                } catch {
                    // Ignore monitoring errors.
                }
            });

            this.addEventListener("error", () => {
                reportFailure(0, "XMLHttpRequest network error");
            });

            this.addEventListener("timeout", () => {
                reportFailure(0, "XMLHttpRequest timed out");
            });

            return originalSend.apply(this, args);
        };
    }

    // ----------------------------------------
    // Console error monitoring
    // ----------------------------------------

    if (typeof console.error === "function") {
        const originalConsoleError = console.error;
        const recentConsoleErrors = new Map();

        function extractConsoleMessage(args) {
            const parts = [];

            for (const value of args) {
                if (value instanceof Error) {
                    parts.push(value.message || value.name || "Error");
                } else if (
                    typeof value === "string" ||
                    typeof value === "number" ||
                    typeof value === "boolean"
                ) {
                    parts.push(String(value));
                } else if (value === null) {
                    parts.push("null");
                }
            }

            return sanitizeMessage(parts.join(" ").trim() || "Console error");
        }

        console.error = function (...args) {
            try {
                const message = extractConsoleMessage(args);

                if (!message.startsWith("[ReproLens]")) {
                    const now = Date.now();
                    const previous = recentConsoleErrors.get(message);

                    if (
                        !previous ||
                        now - previous >= CONSOLE_DUPLICATE_WINDOW
                    ) {
                        recentConsoleErrors.set(message, now);

                        if (recentConsoleErrors.size > MAX_CONSOLE_CACHE) {
                            const oldestKey = recentConsoleErrors.keys().next().value;
                            recentConsoleErrors.delete(oldestKey);
                        }

                        reportEvent("console_error", {
                            message
                        });
                    }
                }
            } catch {
                // Monitoring must not interfere with console.error.
            }

            return originalConsoleError.apply(this, args);
        };
    }

})();
