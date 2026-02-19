const express = require('express');
const router = express.Router();
const Score = require('../models/Score');

// ─── POST /api/leaderboard/submit ────────────────────────────────────────────
// Called by the app after each completed game
router.post('/submit', async (req, res) => {
    const { userId, userName, score, time, mistakes, wordsFound, totalWords, difficulty, theme } = req.body;
    if (!userId || !userName || score === undefined) {
        return res.status(400).json({ error: 'userId, userName and score are required' });
    }
    try {
        const entry = await Score.create({
            userId, userName, score, time, mistakes,
            wordsFound, totalWords, difficulty, theme,
            perfect: mistakes === 0 && wordsFound === totalWords,
        });
        res.status(201).json(entry);
    } catch (err) {
        console.error('[leaderboard submit]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── GET /api/leaderboard ─────────────────────────────────────────────────────
// Top 50 all-time, optionally filtered by difficulty
router.get('/', async (req, res) => {
    const { difficulty, limit = 50 } = req.query;
    const filter = difficulty ? { difficulty } : {};
    try {
        const scores = await Score.find(filter)
            .sort({ score: -1 })
            .limit(Number(limit))
            .select('userName score time mistakes difficulty theme perfect createdAt');
        res.json(scores);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── GET /api/leaderboard/user/:userId ────────────────────────────────────────
// Personal best scores for a specific user
router.get('/user/:userId', async (req, res) => {
    try {
        const scores = await Score.find({ userId: req.params.userId })
            .sort({ score: -1 })
            .limit(20)
            .select('score time mistakes difficulty theme perfect createdAt');
        res.json(scores);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
