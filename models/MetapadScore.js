const mongoose = require('mongoose');

const metapadScoreSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'MetapadUser', required: true },
        userName: { type: String, required: true },
        score: { type: Number, required: true },
        time: { type: Number, required: true },   // seconds
        puzzleId: { type: String, required: true },    // e.g. "puzzle"
        levelLabel: { type: String, required: true },    // e.g. "Level 1"
        cols: { type: Number, default: 3 },
        rows: { type: Number, default: 4 },
    },
    { timestamps: true },
);

// Indexes for fast leaderboard queries
metapadScoreSchema.index({ score: -1 });
metapadScoreSchema.index({ userId: 1, score: -1 });
metapadScoreSchema.index({ puzzleId: 1, levelLabel: 1, score: -1 });

module.exports = mongoose.model('MetapadScore', metapadScoreSchema);
