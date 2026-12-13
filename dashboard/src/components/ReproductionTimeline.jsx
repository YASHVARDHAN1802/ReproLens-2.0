
function ReproductionTimeline({ incident }) {
    if (!incident) {
        return (
            <section className="panel reproduction-timeline-panel">
                <div className="panel-heading">
                    <div>
                        <h2>Event Timeline</h2>
                        <p>Chronological browser activity</p>
                    </div>
                </div>

                <div className="empty-state">
                    <div className="empty-icon">⌁</div>
                    <h3>No incident selected</h3>
                    <p>Select an incident to inspect its reproduction timeline.</p>
                </div>
            </section>
        );
    }

    const details = incident.incident || {};
    const diagnosis = incident.diagnosis || {};

    const timeline = Array.isArray(incident.reproduction?.timeline)
        ? incident.reproduction.timeline
        : [];

    const triggerEventId =
        diagnosis.triggerEventId ||
        details.triggerEventId ||
        incident.triggerEventId ||
        null;

    const getEventKind = (event) => {
        const type = String(
            event.type || event.eventType || ""
        ).toLowerCase();

        const description = String(
            event.description || event.message || ""
        ).toLowerCase();

        const typeKinds = {
            user_click: "interaction",
            form_interaction: "form",
            network_error: "network",
            runtime_error: "runtime",
            unhandled_rejection: "promise",
            resource_error: "resource",
            console_error: "console"
        };

        if (typeKinds[type]) return typeKinds[type];

        const combined = `${type} ${description}`;

        if (combined.includes("form")) return "form";

        if (
            combined.includes("click") ||
            combined.includes("interaction")
        ) {
            return "interaction";
        }

        if (
            combined.includes("network") ||
            combined.includes("fetch") ||
            combined.includes("http") ||
            combined.includes("request")
        ) {
            return "network";
        }

        if (
            combined.includes("promise") ||
            combined.includes("rejection")
        ) {
            return "promise";
        }

        if (
            combined.includes("runtime") ||
            combined.includes("javascript") ||
            combined.includes("uncaught")
        ) {
            return "runtime";
        }

        if (combined.includes("resource")) return "resource";
        if (combined.includes("console")) return "console";

        return "general";
    };

    const getEventInfo = (event) => {
        const kind = getEventKind(event);

        const descriptions = {
            interaction: { label: "User Interaction", icon: "👆" },
            network: { label: "Network Failure", icon: "🌐" },
            promise: { label: "Promise Rejection", icon: "⚠️" },
            runtime: { label: "JavaScript Error", icon: "🐞" },
            resource: { label: "Resource Loading Error", icon: "📦" },
            console: { label: "Console Error", icon: "🔴" },
            form: { label: "Form Interaction", icon: "📝" },
            general: { label: "Browser Event", icon: "◈" }
        };

        return { kind, ...descriptions[kind] };
    };

    const isFailedEvent = (event) => {
        const type = String(
            event.type || event.eventType || ""
        ).toLowerCase();

        const description = String(
            event.description || event.message || ""
        ).toLowerCase();

        const failedTypes = [
            "network_error",
            "runtime_error",
            "unhandled_rejection",
            "resource_error",
            "console_error"
        ];

        return (
            failedTypes.includes(type) ||
            description.includes("failed") ||
            description.includes("error")
        );
    };

    const formatTime = (timestamp) => {
        if (!Number.isFinite(timestamp)) {
            return "Time unavailable";
        }

        return new Date(timestamp).toLocaleTimeString();
    };

    const sortedTimeline = [...timeline].sort(
        (a, b) => (a.timestamp || 0) - (b.timestamp || 0)
    );

    return (
        <section className="panel reproduction-timeline-panel">
            <div className="panel-heading">
                <div>
                    <h2>Event Timeline</h2>
                    <p>Browser activity leading to the incident</p>
                </div>

                <span className="incident-count">
                    {sortedTimeline.length} events
                </span>
            </div>

            <div className="timeline-incident-info">
                <h3>{details.title || "Browser Incident"}</h3>
                <p>{details.summary || "Incident reproduction evidence"}</p>

                <span className="severity-badge">
                    {details.severity || "Unknown"} Severity
                </span>
            </div>

            {sortedTimeline.length === 0 ? (
                <div className="empty-state">
                    <h3>No timeline events available</h3>
                    <p>No reproduction events were recorded for this incident.</p>
                </div>
            ) : (
                <div className="reproduction-event-list">
                    {sortedTimeline.map((event, index) => {
                        const info = getEventInfo(event);

                        const eventId = String(
                            event.eventId || event.id || ""
                        ).trim();

                        const isTrigger =
                            Boolean(triggerEventId) &&
                            eventId === String(triggerEventId).trim();

                        const failed = isFailedEvent(event);

                        return (
                            <div
                                className={`reproduction-event ${info.kind}-event ${
                                    failed ? "failed-event" : ""
                                } ${isTrigger ? "trigger-event" : ""}`}
                                key={eventId || `${event.timestamp}-${index}`}
                            >
                                <div className="event-marker">
                                    {info.icon}
                                </div>

                                <div className="event-content">
                                    <div className="event-topline">
                                        <h4>{info.label}</h4>

                                        <span className="event-time">
                                            {formatTime(event.timestamp)}
                                        </span>
                                    </div>

                                    <p>
                                        {event.description ||
                                            event.message ||
                                            event.url ||
                                            "Browser event recorded"}
                                    </p>

                                    {isTrigger && (
                                        <span className="trigger-label">
                                            Incident Trigger
                                        </span>
                                    )}

                                    {failed && !isTrigger && (
                                        <span className="failure-label">
                                            Failure Event
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

export default ReproductionTimeline;
