const express = require('express');
const router = express.Router();
const DeviceToken = require('../models/DeviceToken');

let admin; // lazy-loaded when firebase-admin is available

function getAdmin() {
    if (admin) return admin;
    try {
        admin = require('firebase-admin');
        // Initialise only once. Credentials come from env var
        // GOOGLE_APPLICATION_CREDENTIALS or inline serviceAccount JSON.
        if (!admin.apps.length) {
            const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
                ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
                : null;

            if (serviceAccount) {
                admin.initializeApp({
                    credential: admin.credential.cert(serviceAccount),
                });
            } else {
                // Fall back to Application Default Credentials (CI / cloud environments)
                admin.initializeApp({
                    credential: admin.credential.applicationDefault(),
                });
            }
        }
    } catch (e) {
        console.error('[FCM] firebase-admin init failed:', e.message);
        admin = null;
    }
    return admin;
}

// ─── POST /api/device-token ───────────────────────────────────────────────────
// Mobile app registers its FCM token
router.post('/device-token', async (req, res) => {
    const { token, platform } = req.body;
    if (!token) return res.status(400).json({ error: 'token required' });

    try {
        await DeviceToken.findOneAndUpdate(
            { token },
            { token, platform: platform || 'android', active: true },
            { upsert: true, new: true },
        );
        res.json({ ok: true });
    } catch (err) {
        console.error('[device-token]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── POST /api/notify ────────────────────────────────────────────────────────
// Admin portal sends a push to ALL registered devices
router.post('/notify', async (req, res) => {
    const { title, body, data } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'title and body required' });

    const fb = getAdmin();
    if (!fb) return res.status(503).json({ error: 'Firebase Admin not initialised. Set FIREBASE_SERVICE_ACCOUNT env var.' });

    try {
        const docs = await DeviceToken.find({ active: true });
        const tokens = docs.map(d => d.token);

        if (tokens.length === 0) return res.json({ sent: 0, message: 'No registered devices' });

        // Send in batches of 500 (FCM limit)
        const BATCH = 500;
        let sent = 0;
        let failed = 0;

        for (let i = 0; i < tokens.length; i += BATCH) {
            const batch = tokens.slice(i, i + BATCH);
            const message = {
                notification: { title, body },
                data: data || {},
                tokens: batch,
            };
            const result = await fb.messaging().sendEachForMulticast(message);
            sent += result.successCount;
            failed += result.failureCount;

            // Deactivate invalid tokens
            result.responses.forEach((r, idx) => {
                if (!r.success) {
                    const errCode = r.error?.code;
                    if (
                        errCode === 'messaging/invalid-registration-token' ||
                        errCode === 'messaging/registration-token-not-registered'
                    ) {
                        DeviceToken.updateOne({ token: batch[idx] }, { active: false }).exec();
                    }
                }
            });
        }

        res.json({ sent, failed, total: tokens.length });
    } catch (err) {
        console.error('[notify]', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ─── GET /api/notify/tokens ───────────────────────────────────────────────────
// Admin portal — see registered device count
router.get('/notify/tokens', async (_req, res) => {
    try {
        const total = await DeviceToken.countDocuments();
        const active = await DeviceToken.countDocuments({ active: true });
        res.json({ total, active });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
