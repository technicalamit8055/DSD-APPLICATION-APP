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

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ success: false, error: 'Please enter both username and password.' });
        }

        const user = await db.findUserByUsername(username.trim());
        if (!user) {
            return res.status(401).json({ success: false, error: 'Invalid username or password.' });
        }

        const isValid = await bcrypt.compare(password, user.password_hash);
        if (!isValid) {
            return res.status(401).json({ success: false, error: 'Invalid username or password.' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, fullName: user.full_name, email: user.email },
            JWT_SECRET,
            { expiresIn: '30d' }
        );

        return res.json({
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.full_name,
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
        const user = await db.findUserById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found.' });
        }

        return res.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.full_name,
                email: user.email
            }
        });
    } catch (err) {
        console.error('[Auth Me Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to load profile.' });
    }
});

module.exports = router;
