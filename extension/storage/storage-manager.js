
/* ==========================================
   ReproLens 2.0 - Storage Manager
   Retrieves, manages and exports incidents
   ========================================== */

(function () {
    "use strict";

    const EVENTS_KEY = "reprolens_events";
    const INCIDENTS_KEY = "reprolens_incidents";

    // ----------------------------------------
    // Retrieve all incidents
    // ----------------------------------------

    async function getIncidents() {

        const result = await chrome.storage.local.get(
            INCIDENTS_KEY
        );

        return Array.isArray(result[INCIDENTS_KEY])
            ? result[INCIDENTS_KEY]
            : [];
    }

    // ----------------------------------------
    // Retrieve a particular incident
    // ----------------------------------------

    async function getIncident(incidentId) {

        const incidents = await getIncidents();

        return incidents.find(
            report =>
                report.incident?.incidentId === incidentId
        ) || null;
    }

    // ----------------------------------------
    // Retrieve recent browser events
    // ----------------------------------------

    async function getEvents() {

        const result = await chrome.storage.local.get(
            EVENTS_KEY
        );

        return Array.isArray(result[EVENTS_KEY])
            ? result[EVENTS_KEY]
            : [];
    }

    // ----------------------------------------
    // Delete all incidents
    // ----------------------------------------

    async function clearIncidents() {

        await chrome.storage.local.set({
            [INCIDENTS_KEY]: []
        });

        return true;
    }

    // ----------------------------------------
    // Export incident as JSON
    // ----------------------------------------

    async function exportIncident(incidentId) {

        const report = await getIncident(incidentId);

        if (!report) {
            throw new Error("Incident not found.");
        }

        return JSON.stringify(report, null, 2);
    }

    // ----------------------------------------
    // Export all incidents as JSON
    // ----------------------------------------

    async function exportAllIncidents() {

        const incidents = await getIncidents();

        return JSON.stringify(
            {
                product: "ReproLens 2.0",
                exportedAt: new Date().toISOString(),
                totalIncidents: incidents.length,
                incidents
            },
            null,
            2
        );
    }

    // ----------------------------------------
    // Expose storage functions
    // ----------------------------------------

    self.ReproLensStorageManager = {
        getIncidents,
        getIncident,
        getEvents,
        clearIncidents,
        exportIncident,
        exportAllIncidents
    };

})();
