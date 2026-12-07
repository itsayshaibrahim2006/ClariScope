require("./config/env");

const path = require("node:path");
const express = require("express");
const cors = require("cors");
const db = require("./config/db");
const { initializeSchema } = require("./db/migrate");

const analysisRoutes = require("./routes/analysisRoutes");
const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");
const { requireAuth } = require("./middleware/requireAuth");

const app = express();
const frontendBuildPath = path.resolve(__dirname, "..", "dist");

app.disable("x-powered-by");

if (process.env.NODE_ENV === "production" && !process.env.FRONTEND_ORIGIN) {
    throw new Error("FRONTEND_ORIGIN must be set in production.");
}

const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        const error = new Error("Origin is not allowed by CORS.");
        error.statusCode = 403;
        return callback(error);
    },
    credentials: true
}));

app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "DENY");
    next();
});

if (process.env.NODE_ENV === "production") {
    app.use(express.static(frontendBuildPath));
}

app.get("/", (req, res) => {
    if (process.env.NODE_ENV === "production") {
        return res.sendFile(path.join(frontendBuildPath, "index.html"));
    }
    res.json({
        message: "ClariScope Backend Running"
    });
});

app.get("/api/health", async (req, res) => {
    try {
        await db.query("SELECT 1");

        res.json({
            backend: "Connected",
            database: "Connected"
        });

    } catch (error) {
        console.error("Health check failed:", error.message);
        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", requireAuth, projectRoutes);
app.use("/api/analyses", requireAuth, analysisRoutes);

if (process.env.NODE_ENV === "production") {
    app.get(/^\/(?!api(?:\/|$)).*/, (req, res, next) => {
        res.sendFile(path.join(frontendBuildPath, "index.html"), (error) => {
            if (error) next(error);
        });
    });
}

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        await initializeSchema();
        await db.query("SELECT 1");

        console.log("MySQL connected; schema migrations completed.");

        app.listen(PORT, () => {
            console.log(
                `Server running on port ${PORT}`
            );
        });

    } catch (error) {
        console.error(
            "Connection failed:",
            error.message
        );

        process.exit(1);
    }
}

app.use((error, req, res, next) => {
    console.error("Request failed:", error.message);
    if (res.headersSent) {
        return next(error);
    }
    const statusCode = error.statusCode || error.status || 500;
    const message = error.type === "entity.parse.failed"
        ? "Request body must contain valid JSON."
        : error.type === "entity.too.large"
            ? "Request body exceeds the 1 MB limit."
            : error.statusCode === 403
                ? "This request origin is not allowed."
                : error.statusCode
                    ? error.message
                    : "The server could not complete this request.";
    return res.status(statusCode).json({ message });
});

startServer();