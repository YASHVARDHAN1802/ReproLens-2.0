
const http = require("http");

const PORT = 9000;

const endpoints = {
    "/api/forbidden": {
        status: 403,
        error: "Forbidden",
        message: "Access denied for this test endpoint"
    },

    "/api/not-found": {
        status: 404,
        error: "Not Found",
        message: "Requested test endpoint does not exist"
    },

    "/api/method-not-allowed": {
        status: 405,
        error: "Method Not Allowed",
        message: "This endpoint does not support the requested method"
    },

    "/api/server-error": {
        status: 500,
        error: "Internal Server Error",
        message: "Simulated server failure"
    },

    "/api/bad-gateway": {
        status: 502,
        error: "Bad Gateway",
        message: "Simulated invalid response from upstream server"
    },

    "/api/service-unavailable": {
        status: 503,
        error: "Service Unavailable",
        message: "Simulated temporary server unavailability"
    },

    "/api/gateway-timeout": {
        status: 504,
        error: "Gateway Timeout",
        message: "Simulated upstream server timeout"
    }
};

const server = http.createServer((req, res) => {

    // CORS configuration
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, OPTIONS, PUT, DELETE"
    );
    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type"
    );

    // Handle preflight requests
    if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
    }

    // Normalize the request path
    const requestPath = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    ).pathname;

    console.log(`[ReproLens Test Server] ${req.method} ${requestPath}`);

    // Find matching endpoint
    const endpoint = endpoints[requestPath];

    if (endpoint) {
        res.writeHead(endpoint.status, {
            "Content-Type": "application/json"
        });

        res.end(JSON.stringify({
            error: endpoint.error,
            message: endpoint.message,
            status: endpoint.status
        }));

        return;
    }

    // Default successful response
    res.writeHead(200, {
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify({
        message: "ReproLens test server running successfully",
        status: 200
    }));
});

server.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------------");
    console.log("ReproLens Test Server Started");
    console.log(`Port: ${PORT}`);
    console.log("--------------------------------------");

    Object.entries(endpoints).forEach(([path, endpoint]) => {
        console.log(`${endpoint.status}: ${path}`);
    });

    console.log("--------------------------------------");
});
