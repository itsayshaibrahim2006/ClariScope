const crypto = require("node:crypto");
const express = require("express");
const db = require("../config/db");
const { analyzeRequirements } = require("../services/aiService");
const { ensureRequirementIds } = require("../services/analysisValidation");
const { compareRequirements, hasExactSentence } = require("../services/compareService");

const router = express.Router();

function validId(value) {
    return /^\d+$/.test(value);
}

async function findOwnedAnalysis(id, userId) {
    const [rows] = await db.execute(
        `SELECT id, project_id, requirement_text, analysis_result, created_at
         FROM analyses WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return rows[0] || null;
}

router.post("/", async (request, response, next) => {
    const requirements = typeof request.body.requirements === "string"
        ? request.body.requirements.trim()
        : "";
    const projectId = request.body.projectId;

    if (requirements.length < 30 || requirements.length > 20000) {
        return response.status(400).json({
            message: "Requirements must be between 30 and 20,000 characters."
        });
    }

    try {
        let project;
        if (projectId !== undefined && projectId !== null && projectId !== "") {
            if (!validId(String(projectId))) {
                return response.status(400).json({ message: "Invalid project ID." });
            }
            const [projects] = await db.execute(
                `SELECT id FROM projects
                 WHERE id = ? AND user_id = ? AND archived_at IS NULL`,
                [projectId, request.user.id]
            );
            project = projects[0];
            if (!project) {
                return response.status(404).json({ message: "Project not found." });
            }
        } else {
            const [projects] = await db.execute(
                `SELECT id FROM projects
                 WHERE user_id = ? AND archived_at IS NULL
                 ORDER BY id ASC LIMIT 1`,
                [request.user.id]
            );
            project = projects[0];
        }

        if (!project) {
            return response.status(409).json({ message: "Create a project before submitting requirements." });
        }

        const analysis = await analyzeRequirements(requirements);
        const connection = await db.getConnection();
        let insertId;
        try {
            await connection.beginTransaction();
            const [result] = await connection.execute(
                `INSERT INTO analyses
                 (user_id, project_id, title, requirement_text, analysis_result)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    request.user.id,
                    project.id,
                    String(analysis.title || "Untitled Project").slice(0, 255),
                    requirements,
                    JSON.stringify(analysis)
                ]
            );
            insertId = result.insertId;
            await connection.execute(
                `INSERT INTO analysis_versions
                 (analysis_id, version_number, requirement_text, created_by)
                 VALUES (?, 1, ?, ?)`,
                [insertId, requirements, request.user.id]
            );

            for (const clarification of analysis.clarifications) {
                const questionHash = crypto.createHash("sha256")
                    .update(clarification.question.trim().toLowerCase())
                    .digest("hex");
                await connection.execute(
                    `INSERT INTO analysis_decisions
                     (analysis_id, question_hash, question_text, status)
                     VALUES (?, ?, ?, 'pending')`,
                    [insertId, questionHash, clarification.question]
                );
                await connection.execute(
                    `INSERT INTO analysis_decision_history
                     (analysis_id, question_hash, status, decided_by)
                     VALUES (?, ?, 'pending', ?)`,
                    [insertId, questionHash, request.user.id]
                );
            }
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        return response.status(201).json({
            id: insertId,
            message: "Analysis completed and saved."
        });
    } catch (error) {
        return next(error);
    }
});

router.get("/", async (request, response, next) => {
    try {
        const [rows] = await db.execute(
            `SELECT a.id, a.title, a.project_id AS projectId, p.name AS projectName,
                    a.requirement_text AS requirementText,
                    a.created_at AS createdAt
             FROM analyses a
             LEFT JOIN projects p ON p.id = a.project_id
             WHERE a.user_id = ?
             ORDER BY a.created_at DESC, a.id DESC`,
            [request.user.id]
        );
        return response.json(rows);
    } catch (error) {
        return next(error);
    }
});

router.get("/:id/versions", async (request, response, next) => {
    if (!validId(request.params.id)) {
        return response.status(400).json({ message: "Invalid analysis ID." });
    }
    try {
        const [rows] = await db.execute(
            `SELECT v.version_number AS versionNumber,
                    v.requirement_text AS requirementText,
                    v.created_at AS createdAt, u.email AS createdBy
             FROM analysis_versions v
             JOIN analyses a ON a.id = v.analysis_id
             LEFT JOIN users u ON u.id = v.created_by
             WHERE v.analysis_id = ? AND a.user_id = ?
             ORDER BY v.version_number DESC`,
            [request.params.id, request.user.id]
        );
        if (!rows.length) {
            const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
            if (!analysis) return response.status(404).json({ message: "Analysis not found." });
        }
        return response.json(rows);
    } catch (error) {
        return next(error);
    }
});

router.get("/:id/comparisons", async (request, response, next) => {
    if (!validId(request.params.id)) {
        return response.status(400).json({ message: "Invalid analysis ID." });
    }
    try {
        const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!analysis) return response.status(404).json({ message: "Analysis not found." });

        const [rows] = await db.execute(
            `SELECT id, original_text AS originalText, updated_text AS updatedText,
                    from_version AS fromVersion, to_version AS toVersion,
                    comparison_result AS comparisonResult,
                    review_status AS reviewStatus, review_note AS reviewNote,
                    created_at AS createdAt
             FROM comparisons WHERE analysis_id = ?
             ORDER BY created_at DESC, id DESC`,
            [request.params.id]
        );
        return response.json(rows.map((row) => ({
            ...row,
            comparisonResult: typeof row.comparisonResult === "string"
                ? JSON.parse(row.comparisonResult)
                : row.comparisonResult
        })));
    } catch (error) {
        return next(error);
    }
});

router.put("/:id/comparisons/:comparisonId/review", async (request, response, next) => {
    const status = request.body?.status;
    const note = typeof request.body?.note === "string" ? request.body.note.trim() : "";
    const allowedStatuses = new Set(["pending", "approved", "rejected"]);
    if (!validId(request.params.id) || !validId(request.params.comparisonId) ||
        !allowedStatuses.has(status) || note.length > 5000 ||
        (status !== "pending" && !note)) {
        return response.status(400).json({
            message: "Choose a valid review status and include a decision note when approving or rejecting a change."
        });
    }

    try {
        const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!analysis) return response.status(404).json({ message: "Analysis not found." });

        const [rows] = await db.execute(
            "SELECT id FROM comparisons WHERE id = ? AND analysis_id = ?",
            [request.params.comparisonId, request.params.id]
        );
        if (!rows.length) {
            return response.status(404).json({ message: "Comparison not found." });
        }
        await db.execute(
            `UPDATE comparisons
             SET review_status = ?, review_note = ?
             WHERE id = ? AND analysis_id = ?`,
            [status, note || null, request.params.comparisonId, request.params.id]
        );
        return response.json({ reviewStatus: status, reviewNote: note });
    } catch (error) {
        return next(error);
    }
});

router.get("/:id/decisions", async (request, response, next) => {
    if (!validId(request.params.id)) {
        return response.status(400).json({ message: "Invalid analysis ID." });
    }
    try {
        const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!analysis) return response.status(404).json({ message: "Analysis not found." });

        const [rows] = await db.execute(
            `SELECT question_hash AS questionHash, question_text AS question,
                    status, decision_text AS decisionText, updated_at AS updatedAt
             FROM analysis_decisions
             WHERE analysis_id = ?
             ORDER BY id`,
            [request.params.id]
        );
        const [historyRows] = await db.execute(
            `SELECT h.question_hash AS questionHash, h.status,
                    h.decision_text AS decisionText, h.created_at AS createdAt,
                    u.email AS recordedBy
             FROM analysis_decision_history h
             LEFT JOIN users u ON u.id = h.decided_by
             WHERE h.analysis_id = ?
             ORDER BY h.id`,
            [request.params.id]
        );
        const historyByHash = new Map();
        for (const entry of historyRows) {
            const history = historyByHash.get(entry.questionHash) || [];
            history.push(entry);
            historyByHash.set(entry.questionHash, history);
        }
        return response.json(rows.map((decision) => ({
            ...decision,
            history: historyByHash.get(decision.questionHash) || []
        })));
    } catch (error) {
        return next(error);
    }
});

router.put("/:id/decisions", async (request, response, next) => {
    const question = typeof request.body.question === "string" ? request.body.question.trim() : "";
    const status = request.body.status;
    const decisionText = typeof request.body.decisionText === "string"
        ? request.body.decisionText.trim()
        : "";
    const statuses = new Set(["pending", "answered", "approved", "rejected"]);

    if (!validId(request.params.id) || !question || question.length > 2000 ||
        !statuses.has(status) || decisionText.length > 5000) {
        return response.status(400).json({ message: "Provide a valid question, decision status, and response." });
    }
    if ((status === "answered" || status === "approved" || status === "rejected") && !decisionText) {
        return response.status(400).json({ message: "Record the client's response before marking a decision complete." });
    }

    let connection;
    try {
        const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!analysis) return response.status(404).json({ message: "Analysis not found." });

        const analysisResult = typeof analysis.analysis_result === "string"
            ? JSON.parse(analysis.analysis_result)
            : analysis.analysis_result;
        const questionKey = (value) => String(value || "").trim().replace(/\s+/g, " ").toLowerCase();
        const matchedQuestion = (Array.isArray(analysisResult?.clarifications) ? analysisResult.clarifications : [])
            .find((item) => questionKey(typeof item === "string" ? item : item.question) === questionKey(question));
        if (!matchedQuestion) {
            return response.status(400).json({ message: "The question does not belong to this analysis." });
        }
        const savedQuestion = String(typeof matchedQuestion === "string" ? matchedQuestion : matchedQuestion.question).trim();
        const questionHash = crypto.createHash("sha256")
            .update(savedQuestion.toLowerCase())
            .digest("hex");
        connection = await db.getConnection();
        await connection.beginTransaction();
        await connection.execute(
            `INSERT INTO analysis_decisions
             (analysis_id, question_hash, question_text, status, decision_text, decided_by)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE question_text = VALUES(question_text),
                 status = VALUES(status), decision_text = VALUES(decision_text),
                 decided_by = VALUES(decided_by)`,
            [
                request.params.id,
                questionHash,
                savedQuestion,
                status,
                decisionText || null,
                request.user.id
            ]
        );
        const [historyResult] = await connection.execute(
            `INSERT INTO analysis_decision_history
             (analysis_id, question_hash, status, decision_text, decided_by)
             VALUES (?, ?, ?, ?, ?)`,
            [
                request.params.id,
                questionHash,
                status,
                decisionText || null,
                request.user.id
            ]
        );
        await connection.commit();
        const [historyRows] = await db.execute(
            `SELECT h.status, h.decision_text AS decisionText,
                    h.created_at AS createdAt, u.email AS recordedBy
             FROM analysis_decision_history h
             LEFT JOIN users u ON u.id = h.decided_by
             WHERE h.id = ?`,
            [historyResult.insertId]
        );
        return response.json({ question: savedQuestion, status, decisionText, history: historyRows[0] });
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        return next(error);
    } finally {
        if (connection) {
            connection.release();
        }
    }
});

router.get("/:id", async (request, response, next) => {
    if (!validId(request.params.id)) {
        return response.status(400).json({ message: "Invalid analysis ID." });
    }
    try {
        const row = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!row) return response.status(404).json({ message: "Analysis not found." });

        const analysis = typeof row.analysis_result === "string"
            ? JSON.parse(row.analysis_result)
            : row.analysis_result;
        if (ensureRequirementIds(analysis, row.requirement_text, row.id)) {
            await db.execute(
                `UPDATE analyses SET analysis_result = ?
                 WHERE id = ? AND user_id = ?`,
                [JSON.stringify(analysis), row.id, request.user.id]
            );
        }
        const [decisions] = await db.execute(
            `SELECT question_hash AS questionHash, status, decision_text AS decisionText
             FROM analysis_decisions WHERE analysis_id = ?`,
            [row.id]
        );
        const decisionByHash = new Map(decisions.map((decision) => [decision.questionHash, decision]));
        const [historyRows] = await db.execute(
            `SELECT h.question_hash AS questionHash, h.status,
                    h.decision_text AS decisionText, h.created_at AS createdAt,
                    u.email AS recordedBy
             FROM analysis_decision_history h
             LEFT JOIN users u ON u.id = h.decided_by
             WHERE h.analysis_id = ?
             ORDER BY h.id`,
            [row.id]
        );
        const historyByHash = new Map();
        for (const entry of historyRows) {
            const history = historyByHash.get(entry.questionHash) || [];
            history.push(entry);
            historyByHash.set(entry.questionHash, history);
        }
        const clarifications = Array.isArray(analysis.clarifications) ? analysis.clarifications : [];
        return response.json({
            ...analysis,
            clarifications: clarifications.map((item) => {
                const hash = crypto.createHash("sha256")
                    .update(String(item.question || "").trim().toLowerCase())
                    .digest("hex");
                const decision = decisionByHash.get(hash);
                return {
                    ...item,
                    status: decision?.status || "pending",
                    decisionText: decision?.decisionText || "",
                    decisionHistory: historyByHash.get(hash) || []
                };
            }),
            id: row.id,
            projectId: row.project_id,
            title: row.title || analysis.title,
            requirementText: row.requirement_text,
            createdAt: row.created_at
        });
    } catch (error) {
        return next(error);
    }
});

router.get("/:id/brief", async (request, response, next) => {
    if (!validId(request.params.id)) {
        return response.status(400).json({ message: "Invalid analysis ID." });
    }
    try {
        const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!analysis) return response.status(404).json({ message: "Analysis not found." });

        const [rows] = await db.execute(
            "SELECT content FROM project_briefs WHERE analysis_id = ?",
            [request.params.id]
        );
        return response.json({ content: rows.length ? rows[0].content : "" });
    } catch (error) {
        return next(error);
    }
});

router.put("/:id/brief", async (request, response, next) => {
    const content = typeof request.body.content === "string" ? request.body.content.trim() : "";
    if (!validId(request.params.id) || !content || content.length > 100000) {
        return response.status(400).json({ message: "Brief content must be between 1 and 100,000 characters." });
    }

    try {
        const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!analysis) return response.status(404).json({ message: "Analysis not found." });

        await db.execute(
            `INSERT INTO project_briefs (analysis_id, content)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE content = VALUES(content)`,
            [request.params.id, content]
        );
        return response.json({ message: "Project brief saved successfully." });
    } catch (error) {
        return next(error);
    }
});

router.post("/:id/compare", async (request, response, next) => {
    const body = request.body || {};
    const originalInput = typeof body.original === "string" ? body.original.trim() : "";
    const updated = typeof body.updated === "string" ? body.updated.trim() : "";
    const approvedChanges = body.approvedChanges === undefined ? [] : body.approvedChanges;
    const hasOriginalVersion = body.originalVersion !== undefined &&
        body.originalVersion !== null && body.originalVersion !== "";
    const hasUpdatedVersion = body.updatedVersion !== undefined &&
        body.updatedVersion !== null && body.updatedVersion !== "";
    const validVersionNumber = (value) =>
        /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0;

    if (!validId(request.params.id) ||
        (!hasOriginalVersion && (originalInput.length < 30 || originalInput.length > 20000)) ||
        (!hasUpdatedVersion && (updated.length < 30 || updated.length > 20000))) {
        return response.status(400).json({
            message: "Original and updated briefs must be between 30 and 20,000 characters."
        });
    }
    if ((hasOriginalVersion && !validVersionNumber(body.originalVersion)) ||
        (hasUpdatedVersion && !validVersionNumber(body.updatedVersion))) {
        return response.status(400).json({ message: "Choose valid saved brief versions." });
    }
    if (!Array.isArray(approvedChanges) || approvedChanges.length > 30 ||
        approvedChanges.some((sentence) => typeof sentence !== "string" ||
            !sentence.trim() || sentence.trim().length > 1500 ||
            (!hasUpdatedVersion && !hasExactSentence(sentence.trim(), updated)))) {
        return response.status(400).json({
            message: "List only exact, client-approved sentences found in the updated requirements."
        });
    }

    let connection;
    try {
        const analysis = await findOwnedAnalysis(request.params.id, request.user.id);
        if (!analysis) return response.status(404).json({ message: "Analysis not found." });

        let originalText = originalInput || analysis.requirement_text;
        let originalVersion = null;
        if (hasOriginalVersion) {
            const [versionRows] = await db.execute(
                `SELECT version_number AS versionNumber, requirement_text AS requirementText
                 FROM analysis_versions
                 WHERE analysis_id = ? AND version_number = ?`,
                [request.params.id, Number(body.originalVersion)]
            );
            if (!versionRows.length) {
                return response.status(404).json({ message: "Original brief version not found." });
            }
            originalText = versionRows[0].requirementText;
            originalVersion = Number(versionRows[0].versionNumber);
        } else {
            const [matchingVersions] = await db.execute(
                `SELECT version_number AS versionNumber
                 FROM analysis_versions
                 WHERE analysis_id = ? AND requirement_text = ?
                 ORDER BY version_number DESC LIMIT 1`,
                [request.params.id, originalText]
            );
            originalVersion = matchingVersions[0]?.versionNumber ?? null;
        }

        let updatedText = updated;
        let updatedVersion = null;
        if (hasUpdatedVersion) {
            const [versionRows] = await db.execute(
                `SELECT version_number AS versionNumber, requirement_text AS requirementText
                 FROM analysis_versions
                 WHERE analysis_id = ? AND version_number = ?`,
                [request.params.id, Number(body.updatedVersion)]
            );
            if (!versionRows.length) {
                return response.status(404).json({ message: "Updated brief version not found." });
            }
            updatedText = versionRows[0].requirementText;
            updatedVersion = Number(versionRows[0].versionNumber);
        } else {
            const [matchingVersions] = await db.execute(
                `SELECT version_number AS versionNumber
                 FROM analysis_versions
                 WHERE analysis_id = ? AND requirement_text = ?
                 ORDER BY version_number DESC LIMIT 1`,
                [request.params.id, updated]
            );
            updatedVersion = matchingVersions[0]?.versionNumber ?? null;
        }

        originalText = originalText.trim();
        updatedText = updatedText.trim();
        if (originalText.length < 30 || originalText.length > 20000 ||
            updatedText.length < 30 || updatedText.length > 20000) {
            return response.status(400).json({
                message: "Original and updated briefs must be between 30 and 20,000 characters."
            });
        }
        if (originalText === updatedText) {
            return response.status(400).json({ message: "Choose two different brief versions to compare." });
        }

        if (approvedChanges.some((sentence) =>
            hasExactSentence(sentence.trim(), originalText))) {
            return response.status(400).json({
                message: "An approved change must be new or modified from the original scope."
            });
        }

        const comparison = await compareRequirements(
            originalText,
            updatedText,
            approvedChanges
        );
        connection = await db.getConnection();
        await connection.beginTransaction();

        if (!updatedVersion) {
            await connection.execute(
                "SELECT id FROM analyses WHERE id = ? AND user_id = ? FOR UPDATE",
                [request.params.id, request.user.id]
            );
            const [latestRows] = await connection.execute(
                `SELECT COALESCE(MAX(version_number), 0) AS versionNumber
                 FROM analysis_versions WHERE analysis_id = ?`,
                [request.params.id]
            );
            updatedVersion = Number(latestRows[0].versionNumber) + 1;
            await connection.execute(
                `INSERT INTO analysis_versions
                 (analysis_id, version_number, requirement_text, created_by)
                 VALUES (?, ?, ?, ?)`,
                [request.params.id, updatedVersion, updatedText, request.user.id]
            );
        }

        const [comparisonInsert] = await connection.execute(
            `INSERT INTO comparisons
             (analysis_id, original_text, updated_text, comparison_result,
              from_version, to_version, review_status)
             VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
            [
                request.params.id,
                originalText,
                updatedText,
                JSON.stringify(comparison),
                originalVersion,
                updatedVersion
            ]
        );
        await connection.commit();
        return response.json({
            ...comparison,
            comparisonId: comparisonInsert.insertId,
            fromVersion: originalVersion,
            toVersion: updatedVersion
        });
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        return next(error);
    } finally {
        if (connection) {
            connection.release();
        }
    }
});

module.exports = router;
