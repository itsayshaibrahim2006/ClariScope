const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const previousUser = process.env.DB_USER;
const previousDatabase = process.env.DB_NAME;
process.env.DB_USER = process.env.DB_USER || "route-test";
process.env.DB_NAME = process.env.DB_NAME || "route_test";

const db = require("../config/db");
const compareService = require("../services/compareService");
const originalCompare = compareService.compareRequirements;
const compareCalls = [];
const serviceResult = { testResult: "returned by comparison service" };
compareService.compareRequirements = async (original, updated, approvedChanges) => {
    compareCalls.push({ original, updated, approvedChanges });
    return serviceResult;
};

const routerPath = require.resolve("../routes/analysisRoutes");
delete require.cache[routerPath];
const analysisRoutes = require("../routes/analysisRoutes");
compareService.compareRequirements = originalCompare;

if (previousUser === undefined) delete process.env.DB_USER;
else process.env.DB_USER = previousUser;
if (previousDatabase === undefined) delete process.env.DB_NAME;
else process.env.DB_NAME = previousDatabase;

const originalBrief = "Customers can browse a product catalog and view product details.";
const savedUpdatedBrief = "Customers can browse a product catalog and purchase products.";
const customOriginalBrief = "Staff can manage inventory and review stock levels.";
const customUpdatedBrief = "Staff can manage inventory and receive low-stock alerts.";

async function postComparison(t, { userId = 7, analysisOwner = 7, body, analysisId = 12 }) {
    const savedExecute = db.execute;
    const savedGetConnection = db.getConnection;
    const inserted = { versions: [], comparisons: [] };
    const hasAnalysis = userId === analysisOwner;

    db.execute = async (sql, params) => {
        if (sql.includes("FROM analyses WHERE id = ? AND user_id = ?")) {
            return [hasAnalysis ? [{
                id: analysisId,
                project_id: 3,
                requirement_text: originalBrief,
                analysis_result: {},
                created_at: new Date()
            }] : [], []];
        }
        if (sql.includes("FROM analysis_versions") && sql.includes("version_number = ?")) {
            const versions = [
                { versionNumber: 1, requirementText: originalBrief },
                { versionNumber: 2, requirementText: savedUpdatedBrief }
            ];
            return [versions.filter((version) =>
                version.versionNumber === Number(params[1])
            ), []];
        }
        if (sql.includes("FROM analysis_versions") && sql.includes("requirement_text = ?")) {
            const versions = [
                { versionNumber: 1, requirementText: originalBrief },
                { versionNumber: 2, requirementText: savedUpdatedBrief }
            ];
            return [versions.filter((version) =>
                version.requirementText === params[1]
            ).map(({ versionNumber }) => ({ versionNumber })).reverse(), []];
        }
        throw new Error(`Unexpected database query in test: ${sql}`);
    };

    db.getConnection = async () => ({
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {},
        execute: async (sql, params) => {
            if (sql.includes("SELECT id FROM analyses") && sql.includes("FOR UPDATE")) {
                return [[{ id: analysisId }], []];
            }
            if (sql.includes("COALESCE(MAX(version_number), 0)")) {
                return [[{ versionNumber: 2 }], []];
            }
            if (sql.includes("INSERT INTO analysis_versions")) {
                inserted.versions.push(params);
                return [{ insertId: 20 }, []];
            }
            if (sql.includes("INSERT INTO comparisons")) {
                inserted.comparisons.push(params);
                return [{ insertId: 30 }, []];
            }
            throw new Error(`Unexpected connection query in test: ${sql}`);
        }
    });

    compareCalls.length = 0;
    const app = express();
    app.use(express.json());
    app.use("/api/analyses", (req, res, next) => {
        req.user = { id: userId };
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

    const response = await fetch(
        `http://127.0.0.1:${server.address().port}/api/analyses/${analysisId}/compare`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        }
    );
    return { response, inserted };
}

test("compares selected saved versions and persists both source briefs", async (t) => {
    const { response, inserted } = await postComparison(t, {
        body: { originalVersion: 1, updatedVersion: 2 }
    });
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(compareCalls, [{
        original: originalBrief,
        updated: savedUpdatedBrief,
        approvedChanges: []
    }]);
    assert.equal(inserted.versions.length, 0);
    assert.equal(inserted.comparisons.length, 1);
    assert.equal(inserted.comparisons[0][1], originalBrief);
    assert.equal(inserted.comparisons[0][2], savedUpdatedBrief);
    assert.equal(inserted.comparisons[0][4], 1);
    assert.equal(inserted.comparisons[0][5], 2);
    assert.equal(payload.fromVersion, 1);
    assert.equal(payload.toVersion, 2);
});

test("accepts custom briefs and saves a new updated version with the comparison", async (t) => {
    const { response, inserted } = await postComparison(t, {
        body: { original: customOriginalBrief, updated: customUpdatedBrief }
    });
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(compareCalls, [{
        original: customOriginalBrief,
        updated: customUpdatedBrief,
        approvedChanges: []
    }]);
    assert.equal(inserted.versions.length, 1);
    assert.equal(inserted.versions[0][1], 3);
    assert.equal(inserted.versions[0][2], customUpdatedBrief);
    assert.equal(inserted.comparisons[0][1], customOriginalBrief);
    assert.equal(inserted.comparisons[0][2], customUpdatedBrief);
    assert.equal(inserted.comparisons[0][4], null);
    assert.equal(inserted.comparisons[0][5], 3);
    assert.equal(payload.fromVersion, null);
    assert.equal(payload.toVersion, 3);
});

test("returns the saved brief pair and result for the comparison history view", async (t) => {
    const savedExecute = db.execute;
    db.execute = async (sql) => {
        if (sql.includes("FROM analyses WHERE id = ? AND user_id = ?")) {
            return [[{
                id: 12,
                project_id: 3,
                requirement_text: originalBrief,
                analysis_result: {},
                created_at: new Date()
            }], []];
        }
        if (sql.includes("FROM comparisons WHERE analysis_id = ?")) {
            return [[{
                id: 30,
                originalText: customOriginalBrief,
                updatedText: customUpdatedBrief,
                fromVersion: null,
                toVersion: 3,
                comparisonResult: serviceResult,
                reviewStatus: "pending",
                reviewNote: null,
                createdAt: new Date()
            }], []];
        }
        throw new Error(`Unexpected database query in test: ${sql}`);
    };

    const app = express();
    app.use(express.json());
    app.use("/api/analyses", (req, res, next) => {
        req.user = { id: 7 };
        next();
    }, analysisRoutes);
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    t.after(async () => {
        db.execute = savedExecute;
        await new Promise((resolve) => server.close(resolve));
    });

    const response = await fetch(
        `http://127.0.0.1:${server.address().port}/api/analyses/12/comparisons`
    );
    const [savedComparison] = await response.json();

    assert.equal(response.status, 200);
    assert.equal(savedComparison.originalText, customOriginalBrief);
    assert.equal(savedComparison.updatedText, customUpdatedBrief);
    assert.deepEqual(savedComparison.comparisonResult, serviceResult);
});

test("rejects comparisons for another user's analysis before calling AI or saving", async (t) => {
    const { response, inserted } = await postComparison(t, {
        userId: 99,
        body: { originalVersion: 1, updatedVersion: 2 }
    });

    assert.equal(response.status, 404);
    assert.equal(compareCalls.length, 0);
    assert.equal(inserted.versions.length, 0);
    assert.equal(inserted.comparisons.length, 0);
});

test("rejects invalid custom brief lengths before calling AI", async (t) => {
    const { response, inserted } = await postComparison(t, {
        body: { original: "too short", updated: customUpdatedBrief }
    });

    assert.equal(response.status, 400);
    assert.equal(compareCalls.length, 0);
    assert.equal(inserted.versions.length, 0);
    assert.equal(inserted.comparisons.length, 0);
});
