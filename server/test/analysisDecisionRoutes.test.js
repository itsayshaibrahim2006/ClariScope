const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const previousUser = process.env.DB_USER;
const previousDatabase = process.env.DB_NAME;
process.env.DB_USER = process.env.DB_USER || "decision-test";
process.env.DB_NAME = process.env.DB_NAME || "decision_test";

const db = require("../config/db");
const aiService = require("../services/aiService");
const { normalizeAnalysis } = require("../services/analysisValidation");
const requirements = "Customers can book appointments online. The system should support reminders.";
const clarifications = [
    {
        question: "Which identity provider must customers use?",
        priority: "critical",
        reason: "Authentication determines the access flow and security design."
    },
    {
        question: "Which reminder channels are required?",
        priority: "high",
        reason: "Channels affect delivery scope and operating cost."
    },
    {
        question: "Should calendar colors be customizable?",
        priority: "medium",
        reason: "This affects presentation but not core booking functionality."
    }
];
const normalizedResult = normalizeAnalysis({
    title: "Appointments",
    brief: { overview: "An online appointment booking service." },
    extraction: { features: [], nonFunctional: [], deliverables: [], constraints: [] },
    classification: { confirmed: [], unclear: [], missing: [] },
    vagueTerms: [],
    conflicts: [],
    traceability: [],
    clarifications,
    assumptions: [],
    dependencies: [],
    risks: []
}, requirements);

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

test("persists priorities and decision states, restores them, and enforces analysis ownership", async (t) => {
    const savedExecute = db.execute;
    const savedGetConnection = db.getConnection;
    const userId = 32;
    const analysisId = 61;
    const decisions = new Map();
    const history = [];
    let storedAnalysis;
    let storedUserId;
    let nextHistoryId = 1;

    db.execute = async (sql, params) => {
        if (sql.includes("FROM projects")) {
            return Number(params[1]) === userId ? [[{ id: 8 }], []] : [[], []];
        }
        if (sql.includes("FROM analyses WHERE id = ? AND user_id = ?")) {
            return storedAnalysis &&
                Number(params[0]) === analysisId &&
                Number(params[1]) === storedUserId
                ? [[storedAnalysis], []]
                : [[], []];
        }
        if (sql.includes("FROM analysis_decisions")) {
            return [[...decisions.values()].map(({ questionHash, status, decisionText }) => ({
                questionHash,
                status,
                decisionText
            })), []];
        }
        if (sql.includes("FROM analysis_decision_history h") && sql.includes("WHERE h.id = ?")) {
            const entry = history.find((item) => item.id === Number(params[0]));
            return [entry ? [{
                status: entry.status,
                decisionText: entry.decisionText,
                createdAt: entry.createdAt,
                recordedBy: `user-${entry.decidedBy}`
            }] : [], []];
        }
        if (sql.includes("FROM analysis_decision_history h")) {
            return [history.map((entry) => ({
                questionHash: entry.questionHash,
                status: entry.status,
                decisionText: entry.decisionText,
                createdAt: entry.createdAt,
                recordedBy: `user-${entry.decidedBy}`
            })), []];
        }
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
            if (sql.includes("INSERT INTO analysis_decisions")) {
                const isInitialInsert = params.length === 3;
                const [savedAnalysisId, questionHash, question] = params;
                const status = isInitialInsert ? "pending" : params[3];
                const decisionText = isInitialInsert ? null : params[4];
                const decidedBy = isInitialInsert ? null : params[5];
                decisions.set(questionHash, {
                    analysisId: Number(savedAnalysisId),
                    questionHash,
                    question,
                    status,
                    decisionText: decisionText || null,
                    decidedBy: decidedBy || null
                });
                return [{ affectedRows: 1 }, []];
            }
            if (sql.includes("INSERT INTO analysis_decision_history")) {
                const hasDecisionText = params.length === 5;
                const entry = hasDecisionText
                    ? {
                        analysisId: Number(params[0]),
                        questionHash: params[1],
                        status: params[2],
                        decisionText: params[3],
                        decidedBy: params[4]
                    }
                    : {
                        analysisId: Number(params[0]),
                        questionHash: params[1],
                        status: params[2],
                        decisionText: null,
                        decidedBy: params[3]
                    };
                entry.id = nextHistoryId++;
                entry.createdAt = new Date();
                history.push(entry);
                return [{ insertId: entry.id }, []];
            }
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
        body: JSON.stringify({ requirements, projectId: 8 })
    });

    assert.equal(created.status, 201);
    assert.equal(storedUserId, userId);
    const savedResult = JSON.parse(storedAnalysis.analysis_result);
    assert.deepEqual(
        savedResult.clarifications.map(({ priority }) => priority),
        ["critical", "high", "medium"]
    );
    assert.ok(savedResult.clarifications.every((item) => item.reason));
    assert.equal(decisions.size, 3);
    assert.ok([...decisions.values()].every((item) => item.analysisId === analysisId && item.status === "pending"));

    const initial = await fetch(`${baseUrl}/${analysisId}`);
    const initialAnalysis = await initial.json();
    assert.equal(initial.status, 200);
    assert.ok(initialAnalysis.clarifications.every((item) => item.status === "pending"));

    const answeredQuestion = clarifications[0].question;
    const invalidAnswer = await fetch(`${baseUrl}/${analysisId}/decisions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: answeredQuestion, status: "answered", decisionText: "" })
    });
    assert.equal(invalidAnswer.status, 400);

    const inventedQuestion = await fetch(`${baseUrl}/${analysisId}/decisions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "What is the client's favorite color?", status: "answered", decisionText: "Blue." })
    });
    assert.equal(inventedQuestion.status, 400);

    const answer = await fetch(`${baseUrl}/${analysisId}/decisions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            question: answeredQuestion,
            status: "answered",
            decisionText: "Use the company's identity provider."
        })
    });
    assert.equal(answer.status, 200);
    assert.equal(decisions.get([...decisions.keys()][0]).decidedBy, userId);

    const revisited = await fetch(`${baseUrl}/${analysisId}`);
    const revisitedAnalysis = await revisited.json();
    assert.equal(revisited.status, 200);
    const answered = revisitedAnalysis.clarifications.find((item) => item.question === answeredQuestion);
    assert.equal(answered.status, "answered");
    assert.equal(answered.decisionText, "Use the company's identity provider.");
    assert.equal(answered.decisionHistory.length, 2);

    const deniedRead = await fetch(`${baseUrl}/${analysisId}`, {
        headers: { "x-test-user": "99" }
    });
    assert.equal(deniedRead.status, 404);
    const deniedWrite = await fetch(`${baseUrl}/${analysisId}/decisions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-test-user": "99" },
        body: JSON.stringify({ question: answeredQuestion, status: "pending", decisionText: "" })
    });
    assert.equal(deniedWrite.status, 404);
});
