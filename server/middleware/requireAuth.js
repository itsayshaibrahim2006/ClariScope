const crypto = require("node:crypto");
const db = require("../config/db");

const COOKIE_NAME = "clariscope_session";

function readCookie(request, name) {
    const header = request.headers.cookie || "";
    const entry = header.split(";").map((part) => part.trim())
        .find((part) => part.startsWith(`${name}=`));
    return entry ? entry.slice(name.length + 1) : "";
}

async function requireAuth(request, response, next) {
    const token = readCookie(request, COOKIE_NAME);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
        return response.status(401).json({ message: "Please sign in to continue." });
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
            return response.status(401).json({ message: "Your session has expired. Please sign in again." });
        }

        request.user = { id: rows[0].id, email: rows[0].email };
        return next();
    } catch (error) {
        return next(error);
    }
}

module.exports = { requireAuth, COOKIE_NAME, readCookie };
