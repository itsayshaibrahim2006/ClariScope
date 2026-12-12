const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const previousUser = process.env.DB_USER;
const previousDatabase = process.env.DB_NAME;
process.env.DB_USER = process.env.DB_USER || "traceability-test";
process.env.DB_NAME = process.env.DB_NAME || "traceability_test";

const db = require("../config/db");
const aiService = require("../services/aiService");
const { normalizeAnalysis } = require("../services/analysisValidation");
const brief = "Customers can browse a product catalog. Payments must use a secure payment provider.";
const normalizedResult = normalizeAnalysis({
    title: "Catalog",
    brief: { overview: "A customer product catalog." },
    extraction: {
        features: [{ text: "Customers can browse the catalog.", source: "Customers can browse a product catalog." }],
        nonFunctional: [{ text: "Payments use a secure provider.", source: "Payments must use a secure payment provider." }],
        deliverables: [],
        constraints: []
    },
    classification: { confirmed: [], unclear: [], missing: [] },
    vagueTerms: [],
    conflicts: [],
    traceability: [{
        text: "The service has biometric login.",
        source: "The service supports biometric login.",
        category: "Security"
    }],
    clarifications: [],
    assumptions: [],
    dependencies: [],
    risks: []
}, brief);

const originalAnalyzeRequirements = aiService.analyzeRequirements;
aiService.analyzeRequirements = async () => normalizedResult;
const routerPath = require.resolve("../routes/analysisRoutes");
delete require.cache[routerPath];
const analysisRoutes = require("../routes/analysisRoutes");
aiService.analyzeRequirements = originalAnalyzeRequirements;

if (previousUser === undefined) delete process.env.DB_USER;
else process.env.DB_USER = previousUser;
if (previousDatabase === undefined) delete process.env.DB_NAME;
else process.env.DB_NAME = previousDatabase;

test("persists traceability with globally unique IDs and scopes it to the analysis owner", async (t) => {
    const savedExecute = db.execute;
    const savedGetConnection = db.getConnection;
    const userId = 24;
    const analysisId = 91;
    let storedAnalysis;
    let storedUserId;
    const backfillUpdates = [];

    db.execute = async (sql, params) => {
        if (sql.includes("FROM projects")) return [[{ id: 8 }], []];
        if (sql.includes("FROM analyses WHERE id = ? AND user_id = ?")) {
            return storedAnalysis && Number(params[0]) === analysisId && Number(params[1]) === storedUserId
                ? [[storedAnalysis], []]
                : [[], []];
        }
        if (sql.includes("UPDATE analyses SET analysis_result")) {
            backfillUpdates.push(params);
            storedAnalysis.analysis_result = params[0];
            return [{ affectedRows: 1 }, []];
        }
        if (sql.includes("FROM analysis_decisions")) return [[], []];
        if (sql.includes("FROM analysis_decision_history")) return [[], []];
        throw new Error(`Unexpected database query in test: ${sql}`);
    };

    db.getConnection = async () => ({
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {},
        execute: async (sql, params) => {
            if (sql.includes("INSERT INTO analyses")) {
                storedUserId = params[0];
                storedAnalysis = {
                    id: analysisId,
                    user_id: params[0],
                    project_id: params[1],
                    title: params[2],
                    requirement_text: params[3],
                    analysis_result: params[4],
                    created_at: new Date()
                };
                return [{ insertId: analysisId }, []];
            }
            if (sql.includes("INSERT INTO analysis_versions")) return [{ insertId: 1 }, []];
            throw new Error(`Unexpected transaction query in test: ${sql}`);
        }
    });

    const app = express();
    app.use(express.json());
    app.use("/api/analyses", (req, res, next) => {
        req.user = { id: Number(req.get("x-test-user")) || userId };
        next();
    }, analysisRoutes);
    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        res.status(error.statusCode || 500).json({ message: error.message });
    });

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    t.after(async () => {
        db.execute = savedExecute;
        db.getConnection = savedGetConnection;
        await new Promise((resolve) => server.close(resolve));
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}/api/analyses`;
    const created = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requirements: brief, projectId: 8 })
    });

    assert.equal(created.status, 201);
    assert.equal(storedUserId, userId);
    const persisted = JSON.parse(storedAnalysis.analysis_result);
    assert.equal(persisted.traceability.length, 3);
    const ids = persisted.traceability.map((item) => item.requirementId);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every((id) => /^REQ-[0-9a-f-]{36}$/i.test(id)));
    assert.equal(persisted.traceability.find((item) => item.category === "Feature").source, "Customers can browse a product catalog.");
    assert.equal(persisted.traceability.find((item) => item.category === "Security").source, "");
    assert.equal(persisted.traceability.find((item) => item.category === "Security").evidenceStatus, "unverified");
    assert.equal(
        persisted.extraction.features[0].requirementId,
        persisted.traceability.find((item) => item.category === "Feature").requirementId
    );

    const retrieved = await fetch(`${baseUrl}/${analysisId}`);
    assert.equal(retrieved.status, 200);
    const retrievedAnalysis = await retrieved.json();
    assert.deepEqual(
        retrievedAnalysis.traceability.map((item) => item.requirementId),
        ids
    );

    const denied = await fetch(`${baseUrl}/${analysisId}`, {
        headers: { "x-test-user": "99" }
    });
    assert.equal(denied.status, 404);

    const legacy = JSON.parse(storedAnalysis.analysis_result);
    for (const item of legacy.traceability) delete item.requirementId;
    for (const group of Object.values(legacy.extraction)) {
        for (const item of group) delete item.requirementId;
    }
    legacy.traceability[0].requirementId = `REQ-${analysisId}-001`;
    storedAnalysis.analysis_result = JSON.stringify(legacy);
    const backfilled = await fetch(`${baseUrl}/${analysisId}`);
    const backfilledAnalysis = await backfilled.json();

    assert.equal(backfilled.status, 200);
    assert.ok(backfilledAnalysis.traceability.every((item) => item.requirementId));
    const backfilledIds = backfilledAnalysis.traceability.map((item) => item.requirementId);
    assert.ok(backfilledIds.every((id) =>
        /^REQ-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ));
    assert.equal(backfillUpdates.length, 1);
    assert.equal(backfillUpdates[0][1], analysisId);
    assert.equal(backfillUpdates[0][2], userId);

    const repeatedBackfill = await fetch(`${baseUrl}/${analysisId}`);
    const repeatedAnalysis = await repeatedBackfill.json();
    assert.equal(repeatedBackfill.status, 200);
    assert.deepEqual(
        repeatedAnalysis.traceability.map((item) => item.requirementId),
        backfilledIds
    );
    assert.equal(backfillUpdates.length, 1);
});
