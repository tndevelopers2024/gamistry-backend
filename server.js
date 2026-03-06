require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const themesRouter = require('./routes/themes');
const notificationsRouter = require('./routes/notifications');
const authRouter = require('./routes/auth');
const leaderboardRouter = require('./routes/leaderboard');
const puzzlesRouter = require('./routes/puzzles');
const metapadAuthRouter = require('./routes/metapad-auth');
const metapadLeaderboardRouter = require('./routes/metapad-leaderboard');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://tndevelopmentworks_db_user:347zosNJqJ7EfTSs@gamistry.losrr0u.mongodb.net/gamistry?retryWrites=true&w=majority&appName=gamistry';

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use('/api', themesRouter);
app.use('/api', notificationsRouter);
app.use('/api/auth', authRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api', puzzlesRouter);
app.use('/api/metapad/auth', metapadAuthRouter);
app.use('/api/metapad/leaderboard', metapadLeaderboardRouter);

// Serve admin portal for all non-API routes (SPA fallback)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Start ───────────────────────────────────────────────────────────────────
// ─── Start ───────────────────────────────────────────────────────────────────
// Connect to MongoDB (Mongoose handles buffering, so we can connect asynchronously)
mongoose
    .connect(MONGODB_URI)
    .then(() => console.log('✅ MongoDB connected'))
    .catch(err => console.error('❌ MongoDB connection error:', err.message));

// Export app for Vercel (Serverless)
module.exports = app;

// Start server ONLY if running locally (not imported as module)
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`✅ Server running at http://localhost:${PORT}`);
        console.log(`🏥 Admin portal:    http://localhost:${PORT}`);
        console.log(`📱 Mobile API:      http://localhost:${PORT}/api/themes`);
    });
}
