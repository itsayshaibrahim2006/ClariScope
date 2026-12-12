const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const previousUser = process.env.DB_USER;
const previousDatabase = process.env.DB_NAME;
process.env.DB_USER = process.env.DB_USER || "project-route-test";
process.env.DB_NAME = process.env.DB_NAME || "project_route_test";

const db = require("../config/db");
const projectRoutes = require("../routes/projectRoutes");

if (previousUser === undefined) delete process.env.DB_USER;
else process.env.DB_USER = previousUser;
if (previousDatabase === undefined) delete process.env.DB_NAME;
else process.env.DB_NAME = previousDatabase;

test("lists, creates, updates, and archives only the requesting user's projects", async (t) => {
    const savedExecute = db.execute;
    const projects = [
        { id: 8, userId: 7, name: "Original", description: null, archived: false, analysisCount: 2 },
        { id: 9, userId: 99, name: "Other user's project", description: null, archived: false, analysisCount: 1 }
    ];
    let nextId = 10;

    db.execute = async (sql, params) => {
        const userId = Number(params[0]);
        if (sql.includes("FROM projects p")) {
            return [projects.filter((project) => project.userId === userId && !project.archived)
                .map(({ id, name, description, analysisCount }) => ({ id, name, description, analysisCount })), []];
        }
        if (sql.includes("INSERT INTO projects")) {
            const project = {
                id: nextId++,
                userId: Number(params[0]),
                name: params[1],
                description: params[2],
                archived: false,
                analysisCount: 0
            };
            projects.push(project);
            return [{ insertId: project.id }, []];
        }
        if (sql.includes("UPDATE projects SET name")) {
            const project = projects.find((item) =>
                item.id === Number(params[2]) && item.userId === Number(params[3]) && !item.archived
            );
            if (project) {
                project.name = params[0];
                project.description = params[1];
            }
            return [{ affectedRows: project ? 1 : 0 }, []];
        }
        if (sql.includes("UPDATE projects SET archived_at")) {
            const project = projects.find((item) =>
                item.id === Number(params[0]) && item.userId === Number(params[1]) && !item.archived
            );
            if (project) project.archived = true;
            return [{ affectedRows: project ? 1 : 0 }, []];
        }
        throw new Error(`Unexpected database query in test: ${sql}`);
    };

    const app = express();
    app.use(express.json());
    app.use("/api/projects", (request, response, next) => {
        request.user = { id: Number(request.get("x-test-user")) || 7 };
        next();
    }, projectRoutes);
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

    const baseUrl = `http://127.0.0.1:${server.address().port}/api/projects`;
    const initial = await fetch(baseUrl);
    assert.deepEqual((await initial.json()).map((project) => project.id), [8]);

    const created = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "New project", description: "Owned workspace." })
    });
    const createdProject = await created.json();
    assert.equal(created.status, 201);
    assert.equal(createdProject.name, "New project");

    const updatedByOtherUser = await fetch(`${baseUrl}/${createdProject.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-test-user": "99" },
        body: JSON.stringify({ name: "Unauthorized", description: "" })
    });
    assert.equal(updatedByOtherUser.status, 404);
    assert.equal(projects.find((project) => project.id === createdProject.id).name, "New project");

    const archived = await fetch(`${baseUrl}/${createdProject.id}`, { method: "DELETE" });
    assert.equal(archived.status, 200);
    const finalList = await fetch(baseUrl);
    assert.deepEqual((await finalList.json()).map((project) => project.id), [8]);
});
