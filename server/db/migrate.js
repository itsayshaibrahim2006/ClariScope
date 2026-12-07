const db = require("../config/db");

const tables = [
    `CREATE TABLE IF NOT EXISTS analyses (
        id INT NOT NULL AUTO_INCREMENT,
        title VARCHAR(255) DEFAULT NULL,
        requirement_text LONGTEXT NOT NULL,
        analysis_result JSON NOT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS comparisons (
        id INT NOT NULL AUTO_INCREMENT,
        analysis_id INT NOT NULL,
        original_text LONGTEXT NOT NULL,
        updated_text LONGTEXT NOT NULL,
        comparison_result JSON NOT NULL,
        review_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        review_note TEXT NULL,
        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY analysis_id (analysis_id),
        CONSTRAINT comparisons_ibfk_1
            FOREIGN KEY (analysis_id) REFERENCES analyses (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS project_briefs (
        id INT NOT NULL AUTO_INCREMENT,
        analysis_id INT NOT NULL,
        content LONGTEXT NOT NULL,
        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY analysis_id (analysis_id),
        CONSTRAINT project_briefs_ibfk_1
            FOREIGN KEY (analysis_id) REFERENCES analyses (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS users (
        id INT NOT NULL AUTO_INCREMENT,
        email VARCHAR(254) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY users_email_unique (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS projects (
        id INT NOT NULL AUTO_INCREMENT,
        user_id INT NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT NULL,
        archived_at TIMESTAMP NULL DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY projects_user_idx (user_id),
        CONSTRAINT projects_user_fk
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS sessions (
        id INT NOT NULL AUTO_INCREMENT,
        user_id INT NOT NULL,
        token_hash CHAR(64) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY sessions_token_hash_unique (token_hash),
        KEY sessions_expiry_idx (expires_at),
        CONSTRAINT sessions_user_fk
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS analysis_versions (
        id INT NOT NULL AUTO_INCREMENT,
        analysis_id INT NOT NULL,
        version_number INT NOT NULL,
        requirement_text LONGTEXT NOT NULL,
        created_by INT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY analysis_version_unique (analysis_id, version_number),
        CONSTRAINT analysis_versions_analysis_fk
            FOREIGN KEY (analysis_id) REFERENCES analyses (id) ON DELETE CASCADE,
        CONSTRAINT analysis_versions_user_fk
            FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS analysis_decisions (
        id INT NOT NULL AUTO_INCREMENT,
        analysis_id INT NOT NULL,
        question_hash CHAR(64) NOT NULL,
        question_text TEXT NOT NULL,
        status ENUM('pending', 'answered', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        decision_text TEXT NULL,
        decided_by INT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY analysis_decision_unique (analysis_id, question_hash),
        CONSTRAINT analysis_decisions_analysis_fk
            FOREIGN KEY (analysis_id) REFERENCES analyses (id) ON DELETE CASCADE,
        CONSTRAINT analysis_decisions_user_fk
            FOREIGN KEY (decided_by) REFERENCES users (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS analysis_decision_history (
        id INT NOT NULL AUTO_INCREMENT,
        analysis_id INT NOT NULL,
        question_hash CHAR(64) NOT NULL,
        status ENUM('pending', 'answered', 'approved', 'rejected') NOT NULL,
        decision_text TEXT NULL,
        decided_by INT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY analysis_decision_history_idx (analysis_id, question_hash, id),
        CONSTRAINT analysis_decision_history_analysis_fk
            FOREIGN KEY (analysis_id) REFERENCES analyses (id) ON DELETE CASCADE,
        CONSTRAINT analysis_decision_history_user_fk
            FOREIGN KEY (decided_by) REFERENCES users (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
];

async function columnExists(table, column) {
    const [rows] = await db.execute(
        `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column]
    );
    return rows.length > 0;
}

async function constraintExists(table, name) {
    const [rows] = await db.execute(
        `SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
         WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
        [table, name]
    );
    return rows.length > 0;
}

async function indexExists(table, name) {
    const [rows] = await db.execute(
        `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
        [table, name]
    );
    return rows.length > 0;
}

async function initializeSchema() {
    for (const statement of tables) {
        await db.query(statement);
    }

    if (!(await columnExists("analyses", "user_id"))) {
        await db.query("ALTER TABLE analyses ADD COLUMN user_id INT NULL");
    }
    if (!(await columnExists("analyses", "project_id"))) {
        await db.query("ALTER TABLE analyses ADD COLUMN project_id INT NULL");
    }
    if (!(await columnExists("comparisons", "from_version"))) {
        await db.query("ALTER TABLE comparisons ADD COLUMN from_version INT NULL");
    }
    if (!(await columnExists("comparisons", "to_version"))) {
        await db.query("ALTER TABLE comparisons ADD COLUMN to_version INT NULL");
    }
    if (!(await columnExists("comparisons", "review_status"))) {
        await db.query(
            "ALTER TABLE comparisons ADD COLUMN review_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending'"
        );
    }
    if (!(await columnExists("comparisons", "review_note"))) {
        await db.query("ALTER TABLE comparisons ADD COLUMN review_note TEXT NULL");
    }
    if (!(await indexExists("analyses", "analyses_owner_project_idx"))) {
        await db.query(
            "CREATE INDEX analyses_owner_project_idx ON analyses (user_id, project_id, created_at)"
        );
    }
    if (!(await constraintExists("analyses", "analyses_user_fk"))) {
        await db.query(
            "ALTER TABLE analyses ADD CONSTRAINT analyses_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL"
        );
    }
    if (!(await constraintExists("analyses", "analyses_project_fk"))) {
        await db.query(
            "ALTER TABLE analyses ADD CONSTRAINT analyses_project_fk FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE SET NULL"
        );
    }

    await db.query(
        `INSERT INTO analysis_versions (analysis_id, version_number, requirement_text, created_at)
         SELECT a.id, 1, a.requirement_text, COALESCE(a.created_at, CURRENT_TIMESTAMP)
         FROM analyses a
         WHERE NOT EXISTS (
             SELECT 1 FROM analysis_versions v
             WHERE v.analysis_id = a.id AND v.version_number = 1
         )`
    );
    await db.query(
        `INSERT INTO analysis_decision_history
         (analysis_id, question_hash, status, decision_text, decided_by, created_at)
         SELECT d.analysis_id, d.question_hash, d.status, d.decision_text, d.decided_by, d.updated_at
         FROM analysis_decisions d
         WHERE NOT EXISTS (
             SELECT 1 FROM analysis_decision_history h
             WHERE h.analysis_id = d.analysis_id AND h.question_hash = d.question_hash
         )`
    );
}

module.exports = { initializeSchema };
