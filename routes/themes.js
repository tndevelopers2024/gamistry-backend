const express = require('express');
const router = express.Router();
const Theme = require('../models/Theme');

// ─── Helpers ────────────────────────────────────────────────────────────────

function cleanWords(arr = []) {
    return arr
        .map(w => w.trim().toUpperCase())
        .filter(Boolean);
}

// ─── Mobile App API ──────────────────────────────────────────────────────────

// GET /api/themes  — active themes only (used by the mobile app)
router.get('/themes', async (req, res) => {
    try {
        const themes = await Theme.find({ isActive: true }).sort({ order: 1, createdAt: 1 });
        res.json(themes);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── Admin API ───────────────────────────────────────────────────────────────

// GET /api/admin/themes  — all themes (admin portal)
router.get('/admin/themes', async (req, res) => {
    try {
        const themes = await Theme.find().sort({ order: 1, createdAt: 1 });
        res.json(themes);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/admin/themes  — create a new theme
router.post('/admin/themes', async (req, res) => {
    try {
        const { id, title, badge, emoji, words, order } = req.body;
        const theme = new Theme({
            id,
            title,
            badge,
            emoji,
            order: order ?? 0,
            words: {
                easy: cleanWords(words?.easy),
                medium: cleanWords(words?.medium),
                hard: cleanWords(words?.hard),
            },
        });
        await theme.save();
        res.status(201).json(theme);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ error: 'A theme with this ID already exists.' });
        }
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/admin/themes/:id  — update a theme
router.put('/admin/themes/:id', async (req, res) => {
    try {
        const { title, badge, emoji, words, isActive, order } = req.body;
        const update = {};
        if (title !== undefined) update.title = title;
        if (badge !== undefined) update.badge = badge;
        if (emoji !== undefined) update.emoji = emoji;
        if (isActive !== undefined) update.isActive = isActive;
        if (order !== undefined) update.order = order;
        if (words) {
            update.words = {
                easy: cleanWords(words.easy),
                medium: cleanWords(words.medium),
                hard: cleanWords(words.hard),
            };
        }
        const theme = await Theme.findOneAndUpdate(
            { id: req.params.id },
            update,
            { new: true, runValidators: true },
        );
        if (!theme) return res.status(404).json({ error: 'Theme not found.' });
        res.json(theme);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/admin/themes/:id  — delete a theme
router.delete('/admin/themes/:id', async (req, res) => {
    try {
        const theme = await Theme.findOneAndDelete({ id: req.params.id });
        if (!theme) return res.status(404).json({ error: 'Theme not found.' });
        res.json({ message: 'Deleted successfully.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/admin/seed  — seed default medical themes
router.post('/admin/seed', async (req, res) => {
    const medicalThemes = [
        {
            id: 'biochemistry', title: 'Biochemistry', badge: 'BIOCHEM', emoji: '�', order: 1,
            words: {
                easy: ['GLUCOSE', 'LEUCINE', 'PYRUVATE', 'TYROSINE', 'CYTOSINE', 'ORNITHINE'],
                medium: ['GLUCOSE', 'LEUCINE', 'PYRUVATE', 'COBALAMIN', 'METHIONINE', 'ISOLEUCINE', 'EPINEPHRINE', 'TYROSINE', 'CYTOSINE'],
                hard: ['GLYCERALDEHYDE', 'OXALOACETATE', 'PHENYLALANINE', 'TRIACYLGLYCEROL', 'PROSTAGLANDINS', 'NICOTINAMIDE', 'EPINEPHRINE', 'COBALAMIN', 'METHIONINE', 'ISOLEUCINE', 'ORNITHINE', 'PYRUVATE'],
            },
        }
    ];

    try {
        await Theme.deleteMany({}); // remove current words
        const results = [];
        for (const data of medicalThemes) {
            const existing = await Theme.findOne({ id: data.id });
            if (!existing) {
                await new Theme(data).save();
                results.push({ id: data.id, status: 'created' });
            } else {
                results.push({ id: data.id, status: 'already exists' });
            }
        }
        res.json({ message: 'Seed complete', results });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
