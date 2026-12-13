
function IncidentList({
    incidents = [],
    onSelectIncident,
    selectedIncident
}) {
    const getSeverityClass = (severity) => {
        const value = String(severity || "medium").toLowerCase();

        if (value === "critical") return "critical";
        if (value === "high") return "high";
        if (value === "low") return "low";

        return "medium";
    };

    // Build a readable title using the actual HTTP status code.
    const getIncidentTitle = (item) => {
        const incident = item.incident || {};
        const diagnosis = item.diagnosis || {};

        const isNetworkIncident =
            String(incident.category || "").toLowerCase().includes("network") ||
            String(incident.type || "").toLowerCase().includes("network") ||
            String(incident.title || "").toLowerCase().includes("network");

        if (!isNetworkIncident) {
            return incident.title || "Browser incident";
        }

        const events = item.correlatedEvents || [];
        const triggerEventId =
            diagnosis.triggerEventId || incident.triggerEventId;

        // Prefer the event that actually triggered this incident.
        const triggerEvent = events.find((event) =>
            triggerEventId &&
            (event.eventId === triggerEventId || event.id === triggerEventId)
        );

        const networkEvent =
            triggerEvent ||
            [...events].reverse().find((event) => {
                const text = `${event.type || ""} ${event.description || ""} ${event.message || ""}`;
                return /network|fetch|http/i.test(text);
            });

        const eventText = networkEvent
            ? `${networkEvent.description || ""} ${networkEvent.message || ""} ${networkEvent.url || ""}`
            : "";

        const statusMatch =
            eventText.match(/\bHTTP\s*(\d{3})\b/i) ||
            eventText.match(/\bstatus(?:\s+code)?[:\s]+(\d{3})\b/i);

        const statusCode =
            statusMatch?.[1] || diagnosis.analyzedHttpStatus;

        return statusCode
            ? `Network Failure (HTTP ${statusCode})`
            : incident.title || "Network Failure";
    };

    return (
        <section className="panel incident-panel">
            <div className="panel-heading">
                <div>
                    <h2>Recent Incidents</h2>
                    <p>Latest detected browser issues</p>
                </div>

                <span className="incident-count">
                    {incidents.length} incidents
                </span>
            </div>

            {incidents.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">◈</div>
                    <h3>No incidents yet</h3>
                    <p>
                        Detected browser errors and failures will appear here.
                    </p>
                </div>
            ) : (
                <div className="incident-list">
                    {incidents.map((item, index) => {
                        const incident = item.incident || {};

                        const isSelected =
                            selectedIncident === item ||
                            (
                                selectedIncident?.incident?.incidentId &&
                                selectedIncident.incident.incidentId ===
                                    incident.incidentId
                            );

                        return (
                            <button
                                type="button"
                                className={`incident-item ${
                                    isSelected ? "selected" : ""
                                }`}
                                key={incident.incidentId || index}
                                onClick={() => onSelectIncident?.(item)}
                            >
                                <div className="incident-main">
                                    <div className="incident-title">
                                        {getIncidentTitle(item)}
                                    </div>

                                    <div className="incident-meta">
                                        {incident.category || "Unknown category"}
                                    </div>
                                </div>

                                <div className="incident-side">
                                    <span
                                        className={`severity-badge ${getSeverityClass(
                                            incident.severity
                                        )}`}
                                    >
                                        {incident.severity || "Medium"}
                                    </span>

                                    <span className="incident-time">
                                        {incident.timestamp
                                            ? new Date(
                                                  incident.timestamp
                                              ).toLocaleString()
                                            : "Time unavailable"}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

export default IncidentList;
