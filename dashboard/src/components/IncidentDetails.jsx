
function IncidentDetails({ incident }) {
    if (!incident) {
        return (
            <section className="panel details-panel">
                <div className="panel-heading">
                    <div>
                        <h2>Incident Analysis</h2>
                        <p>Diagnosis and reproduction evidence</p>
                    </div>
                </div>

                <div className="empty-state">
                    <div className="empty-icon">⌕</div>
                    <h3>No incident selected</h3>
                    <p>
                        Select an incident to inspect its diagnosis,
                        evidence and reproduction timeline.
                    </p>
                </div>
            </section>
        );
    }

    const details = incident.incident || {};
    const diagnosis = incident.diagnosis || {};
    const timeline = incident.reproduction?.timeline || [];

    // ==========================================
    // EXPORT INCIDENT REPORT AS JSON
    // ==========================================

    const handleExport = () => {
        const report = {
            reportVersion: incident.reportVersion || "1.0",
            incident: details,
            diagnosis: diagnosis,
            reproduction: incident.reproduction || {
                timeline: timeline
            },
            correlatedEvents: incident.correlatedEvents || [],
            exportedAt: new Date().toISOString()
        };

        const blob = new Blob(
            [JSON.stringify(report, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `ReproLens-Incident-${Date.now()}.json`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    // ==========================================
    // RENDER ANALYSIS ITEMS
    // ==========================================

    const renderItems = (items, type) => {
        if (!Array.isArray(items) || items.length === 0) {
            return <p>No information available.</p>;
        }

        return (
            <ul className="analysis-list">
                {items.map((item, index) => {
                    if (typeof item === "string") {
                        return <li key={index}>{item}</li>;
                    }

                    if (type === "causes") {
                        return (
                            <li key={index}>
                                {item.cause ||
                                    item.description ||
                                    "Cause unavailable"}
                            </li>
                        );
                    }

                    if (type === "evidence") {
                        return (
                            <li key={index}>
                                <strong>
                                    {item.description ||
                                        item.type ||
                                        "Evidence"}
                                </strong>

                                {item.status != null && (
                                    <div>HTTP Status: {item.status}</div>
                                )}

                                {item.method && (
                                    <div>Method: {item.method}</div>
                                )}

                                {item.url && (
                                    <div>URL: {item.url}</div>
                                )}

                                {item.filename && (
                                    <div>File: {item.filename}</div>
                                )}

                                {item.line && (
                                    <div>Line: {item.line}</div>
                                )}
                            </li>
                        );
                    }

                    return (
                        <li key={index}>
                            {item.description ||
                                item.message ||
                                item.cause ||
                                JSON.stringify(item)}
                        </li>
                    );
                })}
            </ul>
        );
    };

    // ==========================================
    // INCIDENT ANALYSIS UI
    // ==========================================

    return (
        <section className="panel details-panel">

            <div className="panel-heading">
                <div>
                    <h2>Incident Analysis</h2>
                    <p>Diagnosis and reproduction evidence</p>
                </div>

                <button
                    className="export-button"
                    onClick={handleExport}
                >
                    ↓ Export JSON
                </button>
            </div>

            <div className="incident-analysis-content">

                {/* INCIDENT OVERVIEW */}

                <div className="analysis-section">
                    <h3>{details.title || "Browser Incident"}</h3>

                    <p>
                        {details.summary ||
                            "No incident summary available."}
                    </p>

                    <span className="severity-badge">
                        {details.severity || "Unknown"} Severity
                    </span>
                </div>

                {/* DIAGNOSIS */}

                <div className="analysis-section">
                    <h4>Diagnosis</h4>

                    <p>
                        {diagnosis.diagnosis ||
                            diagnosis.summary ||
                            "No diagnosis available."}
                    </p>

                    <p>
                        <strong>Confidence:</strong>{" "}
                        {diagnosis.confidence != null
                            ? diagnosis.confidence
                            : "Not specified"}
                    </p>
                </div>

                {/* POSSIBLE CAUSES */}

                <div className="analysis-section">
                    <h4>Possible Causes</h4>

                    {renderItems(
                        diagnosis.possibleCauses,
                        "causes"
                    )}
                </div>

                {/* EVIDENCE */}

                <div className="analysis-section">
                    <h4>Evidence</h4>

                    {renderItems(
                        diagnosis.evidence,
                        "evidence"
                    )}
                </div>

                {/* RECOMMENDATIONS */}

                <div className="analysis-section">
                    <h4>Recommendations</h4>

                    {renderItems(
                        diagnosis.recommendations,
                        "recommendations"
                    )}
                </div>

                {/* REPRODUCTION TIMELINE */}

                <div className="analysis-section">
                    <h4>Reproduction Timeline</h4>

                    {timeline.length === 0 ? (
                        <p>No reproduction timeline available.</p>
                    ) : (
                        <ol className="analysis-list timeline-list">
                            {timeline.map((event, index) => (
                                <li key={event.eventId || index}>
                                    {event.description ||
                                        event.message ||
                                        event.type ||
                                        "Recorded browser event"}
                                </li>
                            ))}
                        </ol>
                    )}
                </div>

            </div>
        </section>
    );
}

export default IncidentDetails;
