const crypto = require("node:crypto");
const express = require("express");
const db = require("../config/db");
const { hashPassword, verifyPassword } = require("../services/passwords");
const { COOKIE_NAME, readCookie } = require("../middleware/requireAuth");

const router = express.Router();
const SESSION_DAYS = 7;

function setSessionCookie(response, token) {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    response.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${secure}`
    );
}

function clearSessionCookie(response) {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    response.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`
    );
}

async function createSession(connection, userId, response) {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

    await connection.execute(
        "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)",
        [userId, tokenHash, expiresAt]
    );
    return token;
}

router.post("/register", async (request, response, next) => {
    const email = typeof request.body.email === "string"
        ? request.body.email.trim().toLowerCase()
        : "";
    const password = typeof request.body.password === "string"
        ? request.body.password
        : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return response.status(400).json({ message: "Enter a valid email address." });
    }
    if (password.length < 12 || password.length > 256) {
        return response.status(400).json({ message: "Password must be between 12 and 256 characters." });
    }

    let connection;
    try {
        const passwordHash = await hashPassword(password);
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [result] = await connection.execute(
            "INSERT INTO users (email, password_hash) VALUES (?, ?)",
            [email, passwordHash]
        );
        const [projectResult] = await connection.execute(
            "INSERT INTO projects (user_id, name, description) VALUES (?, ?, ?)",
            [result.insertId, "My First Project", "Your private ClariScope workspace."]
        );
        if (process.env.LEGACY_OWNER_EMAIL &&
            process.env.LEGACY_OWNER_EMAIL.trim().toLowerCase() === email) {
            await connection.execute(
                `UPDATE analyses SET user_id = ?, project_id = COALESCE(project_id, ?)
                 WHERE user_id IS NULL`,
                [result.insertId, projectResult.insertId]
            );
        }
        const token = await createSession(connection, result.insertId);
        await connection.commit();
        setSessionCookie(response, token);
        return response.status(201).json({
            user: { id: result.insertId, email }
        });
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        if (error.code === "ER_DUP_ENTRY") {
            return response.status(409).json({ message: "An account with that email already exists." });
        }
        return next(error);
    } finally {
        if (connection) {
            connection.release();
        }
    }
});

router.post("/login", async (request, response, next) => {
    const email = typeof request.body.email === "string"
        ? request.body.email.trim().toLowerCase()
        : "";
    const password = typeof request.body.password === "string"
        ? request.body.password
        : "";

    if (!email || !password) {
        return response.status(400).json({ message: "Email and password are required." });
    }

    let connection;
    try {
        const [rows] = await db.execute(
            "SELECT id, email, password_hash FROM users WHERE email = ?",
            [email]
        );
        if (!rows.length || !(await verifyPassword(password, rows[0].password_hash))) {
            return response.status(401).json({ message: "Email or password is incorrect." });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        await connection.execute(
            "DELETE FROM sessions WHERE user_id = ? AND expires_at <= CURRENT_TIMESTAMP",
            [rows[0].id]
        );
        const token = await createSession(connection, rows[0].id);
        await connection.commit();
        setSessionCookie(response, token);
        return response.json({ user: { id: rows[0].id, email: rows[0].email } });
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

router.get("/me", async (request, response, next) => {
    const token = readCookie(request, COOKIE_NAME);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
        return response.status(401).json({ message: "Not signed in." });
    }

    try {
        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        const [rows] = await db.execute(
            `SELECT u.id, u.email
             FROM sessions s
             JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP`,
            [tokenHash]
        );
        if (!rows.length) {
            clearSessionCookie(response);
            return response.status(401).json({ message: "Your session has expired. Please sign in again." });
        }
        return response.json({ user: { id: rows[0].id, email: rows[0].email } });
    } catch (error) {
        return next(error);
    }
});

router.post("/logout", async (request, response, next) => {
    const token = readCookie(request, COOKIE_NAME);
    try {
        if (token && /^[a-f0-9]{64}$/.test(token)) {
            const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
            await db.execute("DELETE FROM sessions WHERE token_hash = ?", [tokenHash]);
        }
        clearSessionCookie(response);
        return response.json({ message: "Signed out." });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
