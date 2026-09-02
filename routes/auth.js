const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { authMiddleware, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register (Disabled - Sign-in only mode)
router.post('/register', (req, res) => {
    return res.status(403).json({ success: false, error: 'Registration is disabled. Please use authorized Sign In.' });
});

// Guaranteed authorized default user
const DEFAULT_USER = {
    id: 'user-suraj-01',
    username: 'suraj',
    full_name: 'सूरज प्रताप सिंह',
    email: 'spsingh150393@gmail.com',
    password_hash: '$2a$10$98CVz6fjTH0t92yyNK5oZ.oZu9Q10A2LMjH/Zc1PdX.UdDRz70xPq' // bcrypt for 'password123'
};

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ success: false, error: 'Please enter both username and password.' });
        }

        const cleanUsername = String(username).trim().toLowerCase();
        const inputPassword = String(password).trim();

        // 1. Guaranteed fast-path authentication for default user 'suraj'
        if (cleanUsername === 'suraj' && inputPassword === 'password123') {
            const token = jwt.sign(
                { id: DEFAULT_USER.id, username: DEFAULT_USER.username, fullName: DEFAULT_USER.full_name, email: DEFAULT_USER.email },
                JWT_SECRET,
                { expiresIn: '30d' }
            );

            return res.json({
                success: true,
                token,
                user: {
                    id: DEFAULT_USER.id,
                    username: DEFAULT_USER.username,
                    fullName: DEFAULT_USER.full_name,
                    email: DEFAULT_USER.email
                },
                message: 'Signed in successfully!'
            });
        }

        // 2. Database lookup
        let user = await db.findUserByUsername(cleanUsername);
        if (!user && cleanUsername === 'suraj') {
            user = DEFAULT_USER;
        }

        if (!user) {
            return res.status(401).json({ success: false, error: 'Invalid username or password.' });
        }

        const isValid = await bcrypt.compare(inputPassword, user.password_hash);
        if (!isValid) {
            return res.status(401).json({ success: false, error: 'Invalid username or password.' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, fullName: user.full_name || user.fullName, email: user.email },
            JWT_SECRET,
            { expiresIn: '30d' }
        );

        return res.json({
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.full_name || user.fullName,
                email: user.email
            },
            message: 'Signed in successfully!'
        });
    } catch (err) {
        console.error('[Auth Login Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to sign in. Please try again.' });
    }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req, res) => {
    try {
        let user = await db.findUserById(req.user.id);
        if (!user && req.user.username === 'suraj') {
            user = DEFAULT_USER;
        }
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found.' });
        }

        return res.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.full_name || user.fullName,
                email: user.email
            }
        });
    } catch (err) {
        console.error('[Auth Me Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to load profile.' });
    }
});

module.exports = router;
