const express = require('express');
const router = express.Router();
const MetapadUser = require('../models/MetapadUser');
const MetapadScore = require('../models/MetapadScore');

// ─── POST /api/metapad/auth/register ─────────────────────────────────────────
router.post('/register', async (req, res) => {
    const { name, email, phone } = req.body;
    if (!name || !email) {
        return res.status(400).json({ error: 'name and email are required' });
    }

    const normalized = email.toLowerCase().trim();

    const existing = await MetapadUser.findOne({ email: normalized });
    if (existing) {
        return res.status(409).json({
            error: 'Email already registered. Please use the Login tab.',
            user: existing,
        });
    }

    try {
        const user = await MetapadUser.create({
            name: name.trim(),
            email: normalized,
            phone: (phone || '').trim(),
        });
        res.status(201).json(user);
    } catch (err) {
        console.error('[metapad register]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── POST /api/metapad/auth/login ────────────────────────────────────────────
router.post('/login', async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'email is required' });

    try {
        const user = await MetapadUser.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(404).json({ error: 'No account found for this email. Please register first.' });
        }
        res.json(user);
    } catch (err) {
        console.error('[metapad login]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── DELETE /api/metapad/auth/delete ─────────────────────────────────────────
router.delete('/delete', async (req, res) => {
    const { userId } = req.body;
    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    try {
        const user = await MetapadUser.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Delete all their scores
        await MetapadScore.deleteMany({ userId });
        // Delete the user
        await MetapadUser.findByIdAndDelete(userId);

        res.status(200).json({ message: 'Account and associated data deleted successfully' });
    } catch (err) {
        console.error('[metapad delete]', err.message);
        res.status(500).json({ error: 'Error deleting account' });
    }
});

module.exports = router;
