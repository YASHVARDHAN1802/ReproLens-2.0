
import { useEffect, useState } from "react";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import StatsCards from "./components/StatsCards";
import IncidentList from "./components/IncidentList";
import IncidentDetails from "./components/IncidentDetails";
import ReproductionTimeline from "./components/ReproductionTimeline";

const EXTENSION_ID = "keblboleddheconclmdhmeajdlokljlm";

const INITIAL_STATS = {
    totalIncidents: 0,
    highSeverity: 0,
    diagnosed: 0,
    pendingReview: 0
};

function normalizeStats(rawStats) {
    const stats = rawStats && typeof rawStats === "object"
        ? rawStats
        : {};

    const safeNumber = value =>
        Number.isFinite(value) && value >= 0
            ? Math.floor(value)
            : 0;

    return {
        totalIncidents: safeNumber(stats.totalIncidents),
        highSeverity: safeNumber(stats.highSeverity),
        diagnosed: safeNumber(stats.diagnosed),
        pendingReview: safeNumber(stats.pendingReview)
    };
}

function App() {
    const [activePage, setActivePage] = useState("dashboard");

    const [dashboardData, setDashboardData] = useState({
        incidents: [],
        stats: INITIAL_STATS,
        connected: false
    });

    const [selectedIncident, setSelectedIncident] = useState(null);

    useEffect(() => {
        if (!window.chrome?.runtime?.sendMessage) {
            return;
        }

        let isMounted = true;
        let isLoading = false;

        const loadDashboardData = () => {
            if (isLoading || !isMounted) {
                return;
            }

            isLoading = true;

            chrome.runtime.sendMessage(
                EXTENSION_ID,
                { type: "REPROLENS_GET_DASHBOARD_DATA" },
                response => {
                    isLoading = false;

                    if (!isMounted) {
                        return;
                    }

                    if (
                        chrome.runtime.lastError ||
                        !response?.success
                    ) {
                        setDashboardData(previous => ({
                            ...previous,
                            connected: false
                        }));

                        return;
                    }

                    const incidents = Array.isArray(response.incidents)
                        ? response.incidents
                        : [];

                    const stats = normalizeStats(response.stats);

                    setDashboardData({
                        incidents,
                        stats,
                        totalEvents: Number.isFinite(response.totalEvents)
                            ? Math.max(0, response.totalEvents)
                            : 0,
                        connected: true
                    });

                    // Keep the selected incident synchronized with fresh data.
                    setSelectedIncident(previous => {
                        if (!previous) {
                            return null;
                        }

                        const previousId =
                            previous.incident?.incidentId ||
                            previous.incidentId;

                        if (!previousId) {
                            return previous;
                        }

                        const refreshedIncident = incidents.find(item => {
                            const currentId =
                                item?.incident?.incidentId ||
                                item?.incidentId;

                            return currentId === previousId;
                        });

                        return refreshedIncident || null;
                    });
                }
            );
        };

        loadDashboardData();

        const interval = setInterval(loadDashboardData, 3000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, []);

    const renderPage = () => {
        switch (activePage) {
            case "dashboard":
                return (
                    <>
                        <div className="welcome-section">
                            <div>
                                <h1>Dashboard Overview</h1>
                                <p>
                                    Monitor, investigate and diagnose browser incidents.
                                </p>
                            </div>

                            <div className="live-indicator">
                                <span
                                    className="status-dot"
                                    style={{
                                        background: dashboardData.connected
                                            ? "#22c55e"
                                            : "#f59e0b"
                                    }}
                                ></span>

                                {dashboardData.connected
                                    ? "Extension Connected"
                                    : "Connecting to Extension"}
                            </div>
                        </div>

                        <StatsCards stats={dashboardData.stats} />

                        <div className="dashboard-grid">
                            <IncidentList
                                incidents={dashboardData.incidents}
                                onSelectIncident={setSelectedIncident}
                                selectedIncident={selectedIncident}
                            />

                            <IncidentDetails
                                incident={selectedIncident}
                            />
                        </div>
                    </>
                );

            case "incidents":
                return (
                    <>
                        <div className="welcome-section">
                            <div>
                                <h1>Incidents</h1>
                                <p>
                                    View and investigate all detected browser issues.
                                </p>
                            </div>
                        </div>

                        <div className="dashboard-grid">
                            <IncidentList
                                incidents={dashboardData.incidents}
                                onSelectIncident={setSelectedIncident}
                                selectedIncident={selectedIncident}
                            />

                            <IncidentDetails
                                incident={selectedIncident}
                            />
                        </div>
                    </>
                );

            case "timeline":
                return (
                    <>
                        <div className="welcome-section">
                            <div>
                                <h1>Reproduction Timeline</h1>
                                <p>
                                    Explore the sequence of browser events
                                    that led to an incident.
                                </p>
                            </div>
                        </div>

                        <div className="dashboard-grid">
                            <IncidentList
                                incidents={dashboardData.incidents}
                                onSelectIncident={setSelectedIncident}
                                selectedIncident={selectedIncident}
                            />

                            <ReproductionTimeline
                                incident={selectedIncident}
                            />
                        </div>
                    </>
                );

            case "settings":
                return (
                    <>
                        <div className="welcome-section">
                            <div>
                                <h1>Settings</h1>
                                <p>
                                    ReproLens extension and system information.
                                </p>
                            </div>
                        </div>

                        <div className="panel">
                            <div className="panel-heading">
                                <div>
                                    <h2>System Configuration</h2>
                                    <p>Current ReproLens status</p>
                                </div>
                            </div>

                            <div className="analysis-section">
                                <h4>Extension Connection</h4>
                                <p>
                                    {dashboardData.connected
                                        ? "Connected successfully"
                                        : "Not connected"}
                                </p>
                            </div>

                            <div className="analysis-section">
                                <h4>Incident Monitoring</h4>
                                <p>
                                    Automatic browser incident monitoring is enabled.
                                </p>
                            </div>

                            <div className="analysis-section">
                                <h4>Privacy Protection</h4>
                                <p>
                                    ReproLens applies URL sanitization and removes
                                    sensitive information from captured reports.
                                </p>
                            </div>

                            <div className="analysis-section">
                                <h4>Stored Incidents</h4>
                                <p>
                                    {dashboardData.stats.totalIncidents} incidents
                                </p>
                            </div>

                            <div className="analysis-section">
                                <h4>Application Version</h4>
                                <p>ReproLens 2.0 — Version 1.0.0</p>
                            </div>
                        </div>
                    </>
                );

            default:
                return null;
        }
    };

    return (
        <div className="app-container">
            <Sidebar
                activePage={activePage}
                onNavigate={setActivePage}
            />

            <main className="main-content">
                <Header />

                <div className="dashboard-content">
                    {renderPage()}
                </div>
            </main>
        </div>
    );
}

export default App;
