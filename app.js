const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const db = require('./db');
const authRoutes = require('./routes/auth');
const draftsRoutes = require('./routes/drafts');

const app = express();

// Initialize DB
db.init();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Mount API routes (supports standard /api, Netlify redirects, and direct calls)
app.use(['/api/auth', '/.netlify/functions/index/api/auth', '/.netlify/functions/index/auth', '/auth'], authRoutes);
app.use(['/api/drafts', '/.netlify/functions/index/api/drafts', '/.netlify/functions/index/drafts', '/drafts'], draftsRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        cloudMode: !!db.isCloud
    });
});

// Serve static assets from public folder and root
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname));

// Client fallback route (Single Page Application fallback)
app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ success: false, error: 'API endpoint not found' });
    }
    const publicIndex = path.join(__dirname, 'public', 'index.html');
    if (fs.existsSync(publicIndex)) {
        return res.sendFile(publicIndex);
    }
    return res.sendFile(path.join(__dirname, 'index.html'));
});

module.exports = app;
