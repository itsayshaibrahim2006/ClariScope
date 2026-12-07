const express = require("express");
const db = require("../config/db");

const router = express.Router();

router.get("/", async (request, response, next) => {
    try {
        const [rows] = await db.execute(
            `SELECT p.id, p.name, p.description, p.created_at AS createdAt,
                    COUNT(a.id) AS analysisCount
             FROM projects p
             LEFT JOIN analyses a ON a.project_id = p.id AND a.user_id = p.user_id
             WHERE p.user_id = ? AND p.archived_at IS NULL
             GROUP BY p.id
             ORDER BY p.updated_at DESC, p.id DESC`,
            [request.user.id]
        );
        return response.json(rows);
    } catch (error) {
        return next(error);
    }
});

router.post("/", async (request, response, next) => {
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const description = typeof request.body.description === "string"
        ? request.body.description.trim()
        : "";

    if (!name || name.length > 255 || description.length > 5000) {
        return response.status(400).json({ message: "Provide a project name of up to 255 characters and a description of up to 5,000 characters." });
    }

    try {
        const [result] = await db.execute(
            "INSERT INTO projects (user_id, name, description) VALUES (?, ?, ?)",
            [request.user.id, name, description || null]
        );
        return response.status(201).json({
            id: result.insertId,
            name,
            description,
            analysisCount: 0
        });
    } catch (error) {
        return next(error);
    }
});

router.patch("/:id", async (request, response, next) => {
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const description = typeof request.body.description === "string"
        ? request.body.description.trim()
        : "";
    if (!/^\d+$/.test(request.params.id) || !name || name.length > 255 || description.length > 5000) {
        return response.status(400).json({ message: "Invalid project details." });
    }

    try {
        const [result] = await db.execute(
            `UPDATE projects SET name = ?, description = ?
             WHERE id = ? AND user_id = ? AND archived_at IS NULL`,
            [name, description || null, request.params.id, request.user.id]
        );
        if (!result.affectedRows) {
            return response.status(404).json({ message: "Project not found." });
        }
        return response.json({ id: Number(request.params.id), name, description });
    } catch (error) {
        return next(error);
    }
});

router.delete("/:id", async (request, response, next) => {
    if (!/^\d+$/.test(request.params.id)) {
        return response.status(400).json({ message: "Invalid project ID." });
    }

    try {
        const [result] = await db.execute(
            `UPDATE projects SET archived_at = CURRENT_TIMESTAMP
             WHERE id = ? AND user_id = ? AND archived_at IS NULL`,
            [request.params.id, request.user.id]
        );
        if (!result.affectedRows) {
            return response.status(404).json({ message: "Project not found." });
        }
        return response.json({ message: "Project archived. Its analyses remain preserved in history." });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
