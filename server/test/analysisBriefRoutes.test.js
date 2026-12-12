const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const previousUser = process.env.DB_USER;
const previousDatabase = process.env.DB_NAME;
process.env.DB_USER = process.env.DB_USER || "brief-route-test";
process.env.DB_NAME = process.env.DB_NAME || "brief_route_test";

const db = require("../config/db");
const analysisRoutes = require("../routes/analysisRoutes");

if (previousUser === undefined) delete process.env.DB_USER;
else process.env.DB_USER = previousUser;
if (previousDatabase === undefined) delete process.env.DB_NAME;
else process.env.DB_NAME = previousDatabase;

test("saves and retrieves a brief for its owner and rejects another user", async (t) => {
    const savedExecute = db.execute;
    const savedBriefs = new Map();
    const analysisId = 18;
    const ownerId = 7;

    db.execute = async (sql, params) => {
        if (sql.includes("FROM analyses WHERE id = ? AND user_id = ?")) {
            return Number(params[0]) === analysisId && Number(params[1]) === ownerId
                ? [[{ id: analysisId, project_id: 3, requirement_text: "Original client requirements.", analysis_result: {}, created_at: new Date() }], []]
                : [[], []];
        }
        if (sql.includes("SELECT content FROM project_briefs")) {
            const content = savedBriefs.get(Number(params[0]));
            return [content ? [{ content }] : [], []];
        }
        if (sql.includes("INSERT INTO project_briefs")) {
            savedBriefs.set(Number(params[0]), params[1]);
            return [{ affectedRows: 1 }, []];
        }
        throw new Error(`Unexpected database query in test: ${sql}`);
    };

    const app = express();
    app.use(express.json());
    app.use("/api/analyses", (request, response, next) => {
        request.user = { id: Number(request.get("x-test-user")) || ownerId };
        next();
    }, analysisRoutes);
    app.use((error, request, response, next) => {
        if (response.headersSent) return next(error);
        response.status(error.statusCode || 500).json({ message: error.message });
    });

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    t.after(async () => {
        db.execute = savedExecute;
        await new Promise((resolve) => server.close(resolve));
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}/api/analyses/${analysisId}/brief`;
    const content = "# Project brief\n\nConfirmed delivery scope.";
    const saved = await fetch(baseUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content })
    });
    assert.equal(saved.status, 200);

    const retrieved = await fetch(baseUrl);
    assert.equal(retrieved.status, 200);
    assert.deepEqual(await retrieved.json(), { content });

    const deniedRead = await fetch(baseUrl, { headers: { "x-test-user": "99" } });
    const deniedWrite = await fetch(baseUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-test-user": "99" },
        body: JSON.stringify({ content: "Unauthorized content." })
    });
    assert.equal(deniedRead.status, 404);
    assert.equal(deniedWrite.status, 404);
    assert.equal(savedBriefs.get(analysisId), content);

    const invalid = await fetch(baseUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: " " })
    });
    assert.equal(invalid.status, 400);
});
