const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Protect all draft routes
router.use(authMiddleware);

// GET /api/drafts - Get all drafts for the authenticated user
router.get('/', async (req, res) => {
    try {
        const drafts = await db.getDraftsByUserId(req.user.id);
        return res.json({ success: true, drafts });
    } catch (err) {
        console.error('[Get Drafts Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to retrieve drafts.' });
    }
});

// GET /api/drafts/active - Get the user's active in-progress draft (for instant resume)
router.get('/active', async (req, res) => {
    try {
        const activeDraft = await db.getActiveDraft(req.user.id);
        return res.json({ success: true, draft: activeDraft });
    } catch (err) {
        console.error('[Get Active Draft Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to retrieve active session.' });
    }
});

// GET /api/drafts/:id - Get specific draft by ID
router.get('/:id', async (req, res) => {
    try {
        const draft = await db.getDraftById(req.params.id, req.user.id);
        if (!draft) {
            return res.status(404).json({ success: false, error: 'Draft not found.' });
        }
        return res.json({ success: true, draft });
    } catch (err) {
        console.error('[Get Draft By ID Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to retrieve draft.' });
    }
});

// POST /api/drafts - Create a new draft
router.post('/', async (req, res) => {
    try {
        const { title, templateId, contentHtml, signatures, formData, isActive } = req.body;

        const draft = await db.saveDraft({
            id: null,
            userId: req.user.id,
            title: title || 'नया पत्र (New Letter Draft)',
            templateId: templateId || 'default',
            contentHtml: contentHtml || '',
            signatures: signatures || [],
            formData: formData || {},
            isActive: isActive !== false ? 1 : 0
        });

        return res.status(201).json({
            success: true,
            draft,
            message: 'Draft created successfully.'
        });
    } catch (err) {
        console.error('[Create Draft Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to create draft.' });
    }
});

// PUT /api/drafts/:id - Auto-save / update an existing draft
router.put('/:id', async (req, res) => {
    try {
        const { title, templateId, contentHtml, signatures, formData, isActive } = req.body;

        const updated = await db.saveDraft({
            id: req.params.id,
            userId: req.user.id,
            title: title || 'पत्र ड्राफ्ट (Letter Draft)',
            templateId: templateId || 'default',
            contentHtml: contentHtml || '',
            signatures: signatures || [],
            formData: formData || {},
            isActive: isActive !== false ? 1 : 0
        });

        return res.json({
            success: true,
            draft: updated,
            message: 'Draft saved successfully.'
        });
    } catch (err) {
        console.error('[Update Draft Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to save draft.' });
    }
});

// DELETE /api/drafts/:id - Delete a draft
router.delete('/:id', async (req, res) => {
    try {
        const deleted = await db.deleteDraft(req.params.id, req.user.id);
        return res.json({
            success: true,
            message: deleted ? 'Draft deleted successfully.' : 'Draft not found.'
        });
    } catch (err) {
        console.error('[Delete Draft Error]:', err);
        return res.status(500).json({ success: false, error: 'Failed to delete draft.' });
    }
});

module.exports = router;
