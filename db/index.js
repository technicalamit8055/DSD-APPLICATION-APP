const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Determine database mode
const TURSO_URL = process.env.TURSO_DATABASE_URL;
const TURSO_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN;

// Local DB file path
const DATA_DIR = path.join(__dirname, '..', 'data');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'local_db.json');

// In-memory cache for local DB
let localCache = {
    users: [],
    drafts: []
};

// ==========================================
// 📁 LOCAL JSON DATABASE ENGINE
// ==========================================
function initLocalDb() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(LOCAL_DB_PATH)) {
        try {
            const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf-8');
            localCache = JSON.parse(raw);
            if (!localCache.users) localCache.users = [];
            if (!localCache.drafts) localCache.drafts = [];
        } catch (e) {
            console.error('[DB] Error parsing local_db.json, starting fresh:', e.message);
            saveLocalDb();
        }
    } else {
        saveLocalDb();
    }
    console.log(`[DB] Local JSON database initialized at ${LOCAL_DB_PATH} (${localCache.users.length} users, ${localCache.drafts.length} drafts)`);
}

function saveLocalDb() {
    try {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        const tempPath = `${LOCAL_DB_PATH}.tmp.${Date.now()}`;
        fs.writeFileSync(tempPath, JSON.stringify(localCache, null, 2), 'utf-8');
        fs.renameSync(tempPath, LOCAL_DB_PATH);
    } catch (err) {
        // In serverless / read-only filesystem environments, file writes to root might be disabled.
        // Fall back to /tmp if needed.
        try {
            const tmpFile = path.join('/tmp', 'letter_studio_db.json');
            fs.writeFileSync(tmpFile, JSON.stringify(localCache, null, 2), 'utf-8');
        } catch (e) {
            console.warn('[DB] Failed to persist file (serverless memory mode):', err.message);
        }
    }
}

// ==========================================
// 🌐 TURSO (SERVERLESS SQLITE OVER HTTP)
// ==========================================
async function queryTurso(sql, args = []) {
    if (!TURSO_URL || !TURSO_AUTH_TOKEN) return null;
    const url = TURSO_URL.replace('libsql://', 'https://') + '/v2/pipeline';
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${TURSO_AUTH_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            requests: [
                {
                    type: 'execute',
                    stmt: { sql, args: args.map(a => (typeof a === 'number' ? { type: 'integer', value: String(a) } : { type: 'text', value: String(a) })) }
                },
                { type: 'close' }
            ]
        })
    });
    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Turso query error (${response.status}): ${errText}`);
    }
    const data = await response.json();
    const result = data.results?.[0]?.response?.result;
    if (!result) return { rows: [] };
    const cols = result.cols.map(c => c.name);
    const rows = (result.rows || []).map(r => {
        const obj = {};
        cols.forEach((col, i) => {
            obj[col] = r[i]?.value;
        });
        return obj;
    });
    return { rows, rowsAffected: result.rows_affected };
}

async function initTurso() {
    console.log('[DB] Connecting to Turso Serverless SQLite at', TURSO_URL);
    await queryTurso(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            email TEXT,
            password_hash TEXT NOT NULL,
            full_name TEXT,
            created_at TEXT NOT NULL
        )
    `);
    await queryTurso(`
        CREATE TABLE IF NOT EXISTS drafts (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            template_id TEXT NOT NULL,
            content_html TEXT NOT NULL,
            signatures_json TEXT,
            form_data_json TEXT,
            is_active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    `);
    console.log('[DB] Turso schema verified.');
}

const bcrypt = require('bcryptjs');

async function seedDefaultUser(dbInstance) {
    const defaultUsername = (process.env.DEFAULT_USERNAME || 'suraj').trim();
    const defaultPassword = process.env.DEFAULT_PASSWORD || 'password123';
    const defaultFullName = process.env.DEFAULT_FULLNAME || 'सूरज प्रताप सिंह';
    const defaultEmail = process.env.DEFAULT_EMAIL || 'spsingh150393@gmail.com';

    try {
        const existing = await dbInstance.findUserByUsername(defaultUsername);
        if (!existing) {
            const passwordHash = await bcrypt.hash(defaultPassword, 10);
            await dbInstance.createUser({
                username: defaultUsername,
                email: defaultEmail,
                passwordHash,
                fullName: defaultFullName
            });
            console.log(`[DB] Default user ready: username="${defaultUsername}" (password: "${defaultPassword}")`);
        }
    } catch (e) {
        console.warn('[DB] Seed default user warning:', e.message);
    }
}

// ==========================================
// 🚀 UNIFIED INTERFACE EXPORTS
// ==========================================
const db = {
    async init() {
        if (TURSO_URL && TURSO_AUTH_TOKEN) {
            try {
                await initTurso();
                this.isCloud = true;
                await seedDefaultUser(this);
                return;
            } catch (e) {
                console.error('[DB] Turso init failed, falling back to local store:', e.message);
            }
        }
        initLocalDb();
        this.isCloud = false;
        await seedDefaultUser(this);
    },

    async findUserByUsername(username) {
        const clean = (username || '').trim().toLowerCase();
        if (this.isCloud) {
            const res = await queryTurso('SELECT * FROM users WHERE LOWER(username) = ? LIMIT 1', [clean]);
            return res.rows[0] || null;
        }
        return localCache.users.find(u => (u.username || '').toLowerCase() === clean) || null;
    },

    async findUserById(id) {
        if (this.isCloud) {
            const res = await queryTurso('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
            return res.rows[0] || null;
        }
        return localCache.users.find(u => u.id === id) || null;
    },

    async createUser({ username, email, passwordHash, fullName }) {
        const id = crypto.randomUUID ? crypto.randomUUID() : 'user_' + Date.now();
        const now = new Date().toISOString();
        const user = {
            id,
            username: username.trim(),
            email: (email || '').trim(),
            password_hash: passwordHash,
            full_name: (fullName || username).trim(),
            created_at: now
        };

        if (this.isCloud) {
            await queryTurso(
                'INSERT INTO users (id, username, email, password_hash, full_name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                [user.id, user.username, user.email, user.password_hash, user.full_name, user.created_at]
            );
            return user;
        }

        localCache.users.push(user);
        saveLocalDb();
        return user;
    },

    async getDraftsByUserId(userId) {
        if (this.isCloud) {
            const res = await queryTurso(
                'SELECT id, user_id, title, template_id, is_active, updated_at, created_at FROM drafts WHERE user_id = ? ORDER BY updated_at DESC',
                [userId]
            );
            return res.rows;
        }
        return localCache.drafts
            .filter(d => d.user_id === userId)
            .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
            .map(d => ({
                id: d.id,
                user_id: d.user_id,
                title: d.title,
                template_id: d.template_id,
                is_active: d.is_active,
                updated_at: d.updated_at,
                created_at: d.created_at
            }));
    },

    async getDraftById(id, userId) {
        if (this.isCloud) {
            const res = await queryTurso('SELECT * FROM drafts WHERE id = ? AND user_id = ? LIMIT 1', [id, userId]);
            const row = res.rows[0];
            if (!row) return null;
            return {
                ...row,
                signatures: row.signatures_json ? JSON.parse(row.signatures_json) : [],
                formData: row.form_data_json ? JSON.parse(row.form_data_json) : {}
            };
        }
        const draft = localCache.drafts.find(d => d.id === id && d.user_id === userId);
        if (!draft) return null;
        return {
            ...draft,
            signatures: typeof draft.signatures === 'string' ? JSON.parse(draft.signatures) : (draft.signatures || []),
            formData: typeof draft.formData === 'string' ? JSON.parse(draft.formData) : (draft.formData || {})
        };
    },

    async getActiveDraft(userId) {
        if (this.isCloud) {
            const res = await queryTurso(
                'SELECT * FROM drafts WHERE user_id = ? AND is_active = 1 ORDER BY updated_at DESC LIMIT 1',
                [userId]
            );
            const row = res.rows[0];
            if (!row) return null;
            return {
                ...row,
                signatures: row.signatures_json ? JSON.parse(row.signatures_json) : [],
                formData: row.form_data_json ? JSON.parse(row.form_data_json) : {}
            };
        }
        const draft = localCache.drafts
            .filter(d => d.user_id === userId && d.is_active)
            .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))[0];
        if (!draft) return null;
        return {
            ...draft,
            signatures: typeof draft.signatures === 'string' ? JSON.parse(draft.signatures) : (draft.signatures || []),
            formData: typeof draft.formData === 'string' ? JSON.parse(draft.formData) : (draft.formData || {})
        };
    },

    async saveDraft({ id, userId, title, templateId, contentHtml, signatures, formData, isActive = 1 }) {
        const now = new Date().toISOString();
        const draftId = id || (crypto.randomUUID ? crypto.randomUUID() : 'draft_' + Date.now());
        const sigJson = JSON.stringify(signatures || []);
        const formJson = JSON.stringify(formData || {});

        if (this.isCloud) {
            if (isActive) {
                await queryTurso('UPDATE drafts SET is_active = 0 WHERE user_id = ?', [userId]);
            }
            const existing = await queryTurso('SELECT id FROM drafts WHERE id = ? AND user_id = ?', [draftId, userId]);
            if (existing.rows.length > 0) {
                await queryTurso(
                    `UPDATE drafts SET title = ?, template_id = ?, content_html = ?, signatures_json = ?, form_data_json = ?, is_active = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
                    [title, templateId, contentHtml, sigJson, formJson, isActive ? 1 : 0, now, draftId, userId]
                );
            } else {
                await queryTurso(
                    `INSERT INTO drafts (id, user_id, title, template_id, content_html, signatures_json, form_data_json, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [draftId, userId, title, templateId, contentHtml, sigJson, formJson, isActive ? 1 : 0, now, now]
                );
            }
            return { id: draftId, user_id: userId, title, templateId, contentHtml, signatures, formData, is_active: isActive, updated_at: now };
        }

        // Local storage mode
        if (isActive) {
            localCache.drafts.forEach(d => {
                if (d.user_id === userId) d.is_active = 0;
            });
        }

        const idx = localCache.drafts.findIndex(d => d.id === draftId && d.user_id === userId);
        const draftObj = {
            id: draftId,
            user_id: userId,
            title: title || 'बिना शीर्षक पत्र (Untitled Letter)',
            template_id: templateId || 'default',
            content_html: contentHtml,
            signatures: signatures || [],
            formData: formData || {},
            is_active: isActive ? 1 : 0,
            updated_at: now,
            created_at: idx >= 0 ? localCache.drafts[idx].created_at : now
        };

        if (idx >= 0) {
            localCache.drafts[idx] = draftObj;
        } else {
            localCache.drafts.push(draftObj);
        }
        saveLocalDb();
        return draftObj;
    },

    async deleteDraft(id, userId) {
        if (this.isCloud) {
            await queryTurso('DELETE FROM drafts WHERE id = ? AND user_id = ?', [id, userId]);
            return true;
        }
        const initialLen = localCache.drafts.length;
        localCache.drafts = localCache.drafts.filter(d => !(d.id === id && d.user_id === userId));
        saveLocalDb();
        return localCache.drafts.length < initialLen;
    }
};

module.exports = db;
