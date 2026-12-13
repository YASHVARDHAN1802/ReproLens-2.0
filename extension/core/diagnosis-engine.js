
// ==========================================
// ReproLens 2.0 - Enhanced Diagnosis Engine
// Incident-Specific Diagnosis Isolation
// ==========================================

(function () {
    "use strict";

    const ReproLensDiagnosisEngine = {

        diagnoseIncident: function (incident, correlatedEvents = []) {

            const events = Array.isArray(correlatedEvents)
                ? correlatedEvents
                : [];

            const incidentData =
                incident?.incident || incident || {};

            const triggerEventId =
                incident?.triggerEventId ||
                incidentData?.triggerEventId ||
                null;

            const incidentCategory =
                String(incidentData?.category || "").toLowerCase();

            const incidentTimestamp = incidentData.timestamp;

            const incidentTabId = incidentData.tabId;
            const incidentPageUrl = incidentData.pageUrl;

            const getEventId = event =>
                event?.id || event?.eventId || null;

            const getEventType = event =>
                String(event?.type || "").toLowerCase();

            const validTimestamp = timestamp =>
                Number.isFinite(timestamp) && timestamp > 0;

            const latestFirst = items =>
                [...items].sort(
                    (a, b) =>
                        (validTimestamp(b.timestamp) ? b.timestamp : 0) -
                        (validTimestamp(a.timestamp) ? a.timestamp : 0)
                );

            // ======================================
            // IDENTIFY THE ACTUAL INCIDENT TRIGGER
            // ======================================

            const categoryEventTypes = {
                network_error: "network_error",
                runtime_error: "runtime_error",
                unhandled_rejection: "unhandled_rejection",
                resource_error: "resource_error",
                console_error: "console_error"
            };

            const expectedEventType =
                categoryEventTypes[incidentCategory] || null;

            const contextMatches = event => {
                if (!event || typeof event !== "object") {
                    return false;
                }

                if (
                    !validTimestamp(event.timestamp) ||
                    !validTimestamp(incidentTimestamp) ||
                    event.timestamp > incidentTimestamp
                ) {
                    return false;
                }

                if (
                    Number.isInteger(incidentTabId) &&
                    event.tabId !== incidentTabId
                ) {
                    return false;
                }

                if (
                    typeof incidentPageUrl === "string" &&
                    event.pageUrl !== incidentPageUrl
                ) {
                    return false;
                }

                return true;
            };

            let selectedEvent = null;

            if (triggerEventId) {
                // Never silently substitute another error for a missing trigger.
                selectedEvent = events.find(event =>
                    contextMatches(event) &&
                    getEventId(event) === triggerEventId &&
                    getEventType(event) === expectedEventType
                ) || null;
            } else if (expectedEventType) {
                selectedEvent = latestFirst(
                    events.filter(event =>
                        contextMatches(event) &&
                        getEventType(event) === expectedEventType
                    )
                )[0] || null;
            }

            const selectedEventType =
                getEventType(selectedEvent);

            const evidence = [];
            const possibleCauses = [];
            const recommendations = [];

            const defaultDiagnosis =
                "Unable to determine the exact cause";

            let diagnosis = defaultDiagnosis;
            let confidence = "low";
            let httpStatusText = null;
            let analyzedHttpStatus = null;

            // ======================================
            // HTTP STATUS DESCRIPTIONS
            // ======================================

            const statusDescriptions = {
                400: "Bad Request",
                401: "Unauthorized",
                403: "Forbidden",
                404: "Not Found",
                405: "Method Not Allowed",
                408: "Request Timeout",
                409: "Conflict",
                413: "Payload Too Large",
                422: "Unprocessable Content",
                429: "Too Many Requests",
                500: "Internal Server Error",
                501: "Not Implemented",
                502: "Bad Gateway",
                503: "Service Unavailable",
                504: "Gateway Timeout",
                505: "HTTP Version Not Supported"
            };

            // ======================================
            // STRICT HTTP STATUS PARSING
            // ======================================

            function parseHttpStatus(rawStatus) {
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
                    return Number(rawStatus.trim());
                }

                return null;
            }

            // ======================================
            // HTTP DIAGNOSIS RULES
            // ======================================

            const httpRules = {

                400: {
                    diagnosis: "Possible invalid HTTP request",
                    cause: "The server rejected the request because its contents may be invalid or incomplete.",
                    recommendation: "Inspect the request payload, parameters, headers and required fields."
                },

                401: {
                    diagnosis: "Possible authentication failure",
                    cause: "The request may be missing valid authentication credentials or the user's session may have expired.",
                    recommendation: "Check the login session, authentication token and authorization headers."
                },

                403: {
                    diagnosis: "Possible authorization or permission issue",
                    cause: "The server understood the request but refused access to the requested resource.",
                    recommendation: "Check user permissions, access policies, role restrictions and server authorization rules."
                },

                404: {
                    diagnosis: "Possible missing API endpoint or resource",
                    cause: "The requested endpoint or resource could not be found on the server.",
                    recommendation: "Verify the API URL, endpoint path, route configuration and resource availability."
                },

                405: {
                    diagnosis: "Possible unsupported HTTP method",
                    cause: "The endpoint may not support the HTTP method used by the browser request.",
                    recommendation: "Compare the request method with the API documentation and verify whether GET, POST, PUT or DELETE is supported."
                },

                408: {
                    diagnosis: "Possible request timeout",
                    cause: "The server did not receive the complete request within the allowed time.",
                    recommendation: "Investigate network stability, request delivery and server timeout configuration."
                },

                409: {
                    diagnosis: "Possible resource state conflict",
                    cause: "The request may conflict with the current state of the resource, such as an existing record or outdated data.",
                    recommendation: "Inspect the server response and verify resource state, duplicate submissions and update conflicts."
                },

                413: {
                    diagnosis: "Possible request payload too large",
                    cause: "The submitted request body may exceed the server's accepted size limit.",
                    recommendation: "Check upload size limits, request body size and server configuration."
                },

                422: {
                    diagnosis: "Possible request data validation failure",
                    cause: "The server understood the request but could not process the supplied data.",
                    recommendation: "Inspect field validation rules, data formats and the server's validation response."
                },

                429: {
                    diagnosis: "Possible API rate limit exceeded",
                    cause: "Too many requests may have been sent within a limited time period.",
                    recommendation: "Check API rate limits and consider request throttling, caching or controlled retry delays."
                },

                500: {
                    diagnosis: "Possible internal server error",
                    cause: "The server encountered an unexpected condition while processing the request.",
                    recommendation: "Inspect server logs, backend exceptions and the failing API operation."
                },

                501: {
                    diagnosis: "Possible unsupported server functionality",
                    cause: "The server may not support the functionality required to process this request.",
                    recommendation: "Verify server capabilities and check whether the requested operation is implemented."
                },

                502: {
                    diagnosis: "Possible bad gateway",
                    cause: "A gateway or proxy may have received an invalid response from an upstream server.",
                    recommendation: "Check the upstream server, reverse proxy, gateway configuration and service connectivity."
                },

                503: {
                    diagnosis: "Possible service temporarily unavailable",
                    cause: "The server is temporarily unable to handle the request, potentially because of maintenance, overload or service downtime.",
                    recommendation: "Check server availability, maintenance status, service health and resource usage. Retry only after confirming the service can accept requests."
                },

                504: {
                    diagnosis: "Possible gateway timeout",
                    cause: "A gateway or proxy did not receive a timely response from an upstream server.",
                    recommendation: "Investigate upstream response times, backend availability and gateway timeout settings."
                },

                505: {
                    diagnosis: "Possible unsupported HTTP version",
                    cause: "The server may not support the HTTP protocol version used in the request.",
                    recommendation: "Check client and server HTTP protocol compatibility."
                }
            };

            // ======================================
            // NETWORK INCIDENT ANALYSIS
            // ======================================

            if (selectedEventType === "network_error") {

                const details = selectedEvent.details || {};

                const rawStatus =
                    details.status ??
                    details.statusCode ??
                    selectedEvent.status ??
                    null;

                const status = parseHttpStatus(rawStatus);

                analyzedHttpStatus = status;

                const method = details.method || "Unknown";

                const url =
                    details.filename ||
                    details.url ||
                    "Unavailable";

                httpStatusText =
                    status !== null
                        ? statusDescriptions[status] || null
                        : null;

                evidence.push({
                    type: "network_error",
                    description: status !== null && status > 0
                        ? `HTTP ${status} ${httpStatusText || "Failure"}`
                        : "Network request failed",
                    status: analyzedHttpStatus,
                    method,
                    url,
                    timestamp: selectedEvent.timestamp
                });

                if (status !== null && httpRules[status]) {

                    const rule = httpRules[status];

                    diagnosis = rule.diagnosis;
                    confidence = "medium";

                    possibleCauses.push({
                        cause: rule.cause,
                        status,
                        statusText: httpStatusText
                    });

                    recommendations.push(rule.recommendation);

                } else if (status === 0) {

                    diagnosis =
                        "Possible network or request-level failure";

                    confidence = "low";

                    possibleCauses.push({
                        cause: "The request may have failed before receiving a valid HTTP response. Possible reasons include connectivity problems, request cancellation, CORS restrictions or browser network restrictions."
                    });

                    recommendations.push(
                        "Check network connectivity, request cancellation, server availability, CORS configuration and browser network restrictions."
                    );

                } else if (
                    status !== null &&
                    status >= 400 &&
                    status <= 599
                ) {

                    diagnosis = "Possible HTTP request failure";
                    confidence = "medium";

                    possibleCauses.push({
                        cause: "The server returned an unsuccessful HTTP response that does not have a specific diagnosis rule yet.",
                        status
                    });

                    recommendations.push(
                        "Inspect the HTTP response, backend logs and API documentation to determine the exact cause."
                    );

                } else {

                    diagnosis = "Possible network request failure";
                    confidence = "low";

                    possibleCauses.push({
                        cause: "A network-related failure was detected, but the available evidence is insufficient to identify its exact cause."
                    });

                    recommendations.push(
                        "Inspect the browser Network panel, request details and server response."
                    );
                }
            }

            // ======================================
            // RUNTIME ERROR ANALYSIS
            // ======================================

            else if (selectedEventType === "runtime_error") {

                const details = selectedEvent.details || {};

                diagnosis = "Possible JavaScript runtime error";
                confidence = "medium";

                evidence.push({
                    type: "runtime_error",
                    description:
                        details.message ||
                        "JavaScript runtime error detected",
                    filename: details.filename || null,
                    line: Number.isFinite(details.line)
                        ? details.line
                        : null,
                    timestamp: selectedEvent.timestamp
                });

                possibleCauses.push({
                    cause: "A JavaScript execution error may have interrupted application behaviour."
                });

                recommendations.push(
                    "Inspect the browser console and review the reported source file, line number and stack trace."
                );
            }

            // ======================================
            // PROMISE REJECTION ANALYSIS
            // ======================================

            else if (selectedEventType === "unhandled_rejection") {

                const details = selectedEvent.details || {};

                diagnosis =
                    "Possible unhandled asynchronous operation failure";

                confidence = "medium";

                evidence.push({
                    type: "unhandled_rejection",
                    description:
                        details.message ||
                        "Unhandled promise rejection detected",
                    timestamp: selectedEvent.timestamp
                });

                possibleCauses.push({
                    cause: "An asynchronous operation may have failed without appropriate error handling."
                });

                recommendations.push(
                    "Inspect the rejected promise, identify the failed asynchronous operation and add appropriate error handling."
                );
            }

            // ======================================
            // RESOURCE ERROR ANALYSIS
            // ======================================

            else if (selectedEventType === "resource_error") {

                const details = selectedEvent.details || {};

                const resourceType = String(
                    details.resourceType ||
                    details.element ||
                    "Unknown resource"
                ).toUpperCase();

                const filename =
                    details.filename ||
                    details.url ||
                    null;

                diagnosis =
                    `Possible ${resourceType} resource loading failure`;

                confidence = "low";

                evidence.push({
                    type: "resource_error",
                    description:
                        details.message ||
                        `${resourceType} resource failed to load`,
                    resourceType,
                    filename,
                    timestamp: selectedEvent.timestamp
                });

                possibleCauses.push({
                    cause: "The browser could not load the requested page resource. Possible reasons include an incorrect resource path, missing file, unavailable server, network connectivity problem or browser security restrictions."
                });

                recommendations.push(
                    "Verify the resource URL and file path, check whether the resource exists on the server, inspect its HTTP response in the browser Network panel and review any browser security or CORS errors."
                );
            }

            // ======================================
            // CONSOLE ERROR ANALYSIS
            // ======================================

            else if (selectedEventType === "console_error") {

                const details = selectedEvent.details || {};

                const message =
                    details.message ||
                    "An application error was reported through the browser console.";

                diagnosis =
                    "Possible application error reported through the browser console";

                confidence = "low";

                evidence.push({
                    type: "console_error",
                    description: message,
                    timestamp: selectedEvent.timestamp
                });

                possibleCauses.push({
                    cause: "The application reported an error through console.error(). The underlying cause cannot be determined from the console message alone."
                });

                recommendations.push(
                    "Inspect the browser console stack trace and identify the source file and line that generated the error. Review the surrounding application logic and reproduce the error."
                );
            }

            // ======================================
            // USER INTERACTION EVIDENCE
            // ======================================

            if (selectedEvent) {

                const triggerTimestamp = selectedEvent.timestamp;

                const userInteractions = events.filter(event => {

                    const type = getEventType(event);

                    if (
                        type !== "user_click" &&
                        type !== "form_interaction"
                    ) {
                        return false;
                    }

                    if (!contextMatches(event)) {
                        return false;
                    }

                    return event.timestamp <= triggerTimestamp;
                });

                userInteractions.forEach(event => {

                    const details = event.details || {};

                    evidence.push({
                        type: getEventType(event),
                        description:
                            details.action ||
                            details.element ||
                            "User interaction detected",
                        timestamp: event.timestamp
                    });
                });
            }

            // ======================================
            // FINAL DIAGNOSIS REPORT
            // ======================================

            return {

                diagnosis,

                confidence,

                possibleCauses,

                evidence,

                recommendations,

                triggerEventId,

                analyzedEventId: selectedEvent
                    ? getEventId(selectedEvent)
                    : null,

                analyzedHttpStatus,

                httpStatusText
            };
        }
    };

    self.ReproLensDiagnosisEngine = ReproLensDiagnosisEngine;

})();
