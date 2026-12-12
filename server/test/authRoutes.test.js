const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const previousUser = process.env.DB_USER;
const previousDatabase = process.env.DB_NAME;
const previousLegacyOwner = process.env.LEGACY_OWNER_EMAIL;
const previousNodeEnv = process.env.NODE_ENV;
process.env.DB_USER = process.env.DB_USER || "auth-route-test";
process.env.DB_NAME = process.env.DB_NAME || "auth_route_test";
delete process.env.LEGACY_OWNER_EMAIL;
delete process.env.NODE_ENV;

const db = require("../config/db");
const authRoutes = require("../routes/authRoutes");
const { requireAuth } = require("../middleware/requireAuth");

if (previousUser === undefined) delete process.env.DB_USER;
else process.env.DB_USER = previousUser;
if (previousDatabase === undefined) delete process.env.DB_NAME;
else process.env.DB_NAME = previousDatabase;
test("registers, authenticates, logs out, and rejects invalid credentials", async (t) => {
    const savedExecute = db.execute;
    const savedGetConnection = db.getConnection;
    let user;
    let nextUserId = 41;
    const sessions = [];

    db.execute = async (sql, params) => {
        if (sql.includes("SELECT id, email, password_hash FROM users")) {
            return [user && user.email === params[0] ? [user] : [], []];
        }
        if (sql.includes("SELECT u.id, u.email") && sql.includes("FROM sessions")) {
            const session = sessions.find((item) => item.tokenHash === params[0] && item.expiresAt > new Date());
            return [session && user ? [{ id: user.id, email: user.email }] : [], []];
        }
        if (sql.includes("DELETE FROM sessions WHERE user_id")) {
            return [{ affectedRows: 0 }, []];
        }
        if (sql.includes("DELETE FROM sessions WHERE token_hash")) {
            const index = sessions.findIndex((item) => item.tokenHash === params[0]);
            if (index !== -1) sessions.splice(index, 1);
            return [{ affectedRows: index === -1 ? 0 : 1 }, []];
        }
        throw new Error(`Unexpected database query in test: ${sql}`);
    };

    db.getConnection = async () => ({
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {},
        execute: async (sql, params) => {
            if (sql.includes("INSERT INTO users")) {
                user = { id: nextUserId++, email: params[0], password_hash: params[1] };
                return [{ insertId: user.id }, []];
            }
            if (sql.includes("INSERT INTO projects")) return [{ insertId: 5 }, []];
            if (sql.includes("DELETE FROM sessions WHERE user_id")) return [{ affectedRows: 0 }, []];
            if (sql.includes("INSERT INTO sessions")) {
                sessions.push({ tokenHash: params[1], expiresAt: new Date(params[2]) });
                return [{ insertId: sessions.length }, []];
            }
            throw new Error(`Unexpected transaction query in test: ${sql}`);
        }
    });

    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRoutes);
    app.get("/api/private", requireAuth, (request, response) => response.json({ userId: request.user.id }));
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
        db.getConnection = savedGetConnection;
        if (previousLegacyOwner === undefined) delete process.env.LEGACY_OWNER_EMAIL;
        else process.env.LEGACY_OWNER_EMAIL = previousLegacyOwner;
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
        await new Promise((resolve) => server.close(resolve));
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const credentials = { email: "  Audit.User@example.test ", password: "correct horse battery" };
    const registered = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials)
    });
    const registeredBody = await registered.json();
    const registrationCookie = registered.headers.get("set-cookie");
    const token = registrationCookie.match(/clariscope_session=([a-f0-9]{64})/i)?.[1];

    assert.equal(registered.status, 201);
    assert.equal(registeredBody.user.email, "audit.user@example.test");
    assert.equal(user.password_hash.startsWith("scrypt$"), true);
    assert.notEqual(user.password_hash, credentials.password);
    assert.match(registrationCookie, /HttpOnly/i);
    assert.ok(token);
    assert.equal(sessions.length, 1);

    const protectedResponse = await fetch(`${baseUrl}/private`, {
        headers: { Cookie: `clariscope_session=${token}` }
    });
    assert.equal(protectedResponse.status, 200);
    assert.deepEqual(await protectedResponse.json(), { userId: user.id });

    const loggedOut = await fetch(`${baseUrl}/auth/logout`, {
        method: "POST",
        headers: { Cookie: `clariscope_session=${token}` }
    });
    assert.equal(loggedOut.status, 200);
    assert.match(loggedOut.headers.get("set-cookie"), /Max-Age=0/);
    assert.equal(sessions.length, 0);

    const expiredSession = await fetch(`${baseUrl}/private`, {
        headers: { Cookie: `clariscope_session=${token}` }
    });
    assert.equal(expiredSession.status, 401);

    const invalidLogin = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password: "incorrect password" })
    });
    assert.equal(invalidLogin.status, 401);

    const loggedIn = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password: credentials.password })
    });
    assert.equal(loggedIn.status, 200);
    assert.equal(sessions.length, 1);
});
