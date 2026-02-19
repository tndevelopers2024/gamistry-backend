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

module.exports = router;
