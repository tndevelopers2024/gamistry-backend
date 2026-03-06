const express = require('express');
const router = express.Router();
const MetapadScore = require('../models/MetapadScore');

// ─── POST /api/metapad/leaderboard/submit ────────────────────────────────────
router.post('/submit', async (req, res) => {
    const { userId, userName, score, time, puzzleId, levelLabel, cols, rows } = req.body;
    if (!userId || !userName || score === undefined) {
        return res.status(400).json({ error: 'userId, userName and score are required' });
    }
    try {
        const entry = await MetapadScore.create({
            userId, userName, score, time,
            puzzleId: puzzleId || '',
            levelLabel: levelLabel || '',
            cols: cols || 3,
            rows: rows || 4,
        });
        res.status(201).json(entry);
    } catch (err) {
        console.error('[metapad leaderboard submit]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── GET /api/metapad/leaderboard ────────────────────────────────────────────
// Top 50 scores, optionally filtered by puzzleId and/or levelLabel
router.get('/', async (req, res) => {
    const { puzzleId, levelLabel, limit = 50 } = req.query;
    const filter = {};
    if (puzzleId) filter.puzzleId = puzzleId;
    if (levelLabel) filter.levelLabel = levelLabel;
    try {
        const scores = await MetapadScore.find(filter)
            .sort({ score: -1 })
            .limit(Number(limit))
            .select('userName score time puzzleId levelLabel cols rows createdAt');
        res.json(scores);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── GET /api/metapad/leaderboard/user/:userId ───────────────────────────────
router.get('/user/:userId', async (req, res) => {
    try {
        const scores = await MetapadScore.find({ userId: req.params.userId })
            .sort({ score: -1 })
            .limit(20)
            .select('score time puzzleId levelLabel cols rows createdAt');
        res.json(scores);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
