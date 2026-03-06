const express = require('express');
const router = express.Router();
const User = require('../models/User');

// ─── POST /api/auth/register ──────────────────────────────────────────────────
// New user: provide name + email → create account → return user
router.post('/register', async (req, res) => {
    const { name, email } = req.body;
    if (!name || !email) {
        return res.status(400).json({ error: 'name and email are required' });
    }

    const normalized = email.toLowerCase().trim();

    // Check if email already exists
    const existing = await User.findOne({ email: normalized });
    if (existing) {
        return res.status(409).json({
            error: 'Email already registered. Please use the Login tab.',
            user: existing,
        });
    }

    try {
        const user = await User.create({ name: name.trim(), email: normalized });
        res.status(201).json(user);
    } catch (err) {
        console.error('[register]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
// Returning user: provide email → lookup → return user or 404
router.post('/login', async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'email is required' });

    try {
        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(404).json({ error: 'No account found for this email. Please register first.' });
        }
        res.json(user);
    } catch (err) {
        console.error('[login]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── DELETE /api/auth/delete ──────────────────────────────────────────────────
// Delete user completely including scores
const Score = require('../models/Score'); // Needed to delete stats

router.delete('/delete', async (req, res) => {
    const { userId } = req.body;
    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    try {
        // Find the user first to make sure they exist
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // 1. Delete all their scores
        await Score.deleteMany({ userId });

        // 2. Delete the user
        await User.findByIdAndDelete(userId);

        res.status(200).json({ message: 'Account and associated data deleted successfully' });
    } catch (err) {
        console.error('[delete]', err.message);
        res.status(500).json({ error: 'Error deleting account' });
    }
});

module.exports = router;
