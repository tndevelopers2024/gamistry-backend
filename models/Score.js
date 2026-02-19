const mongoose = require('mongoose');

const scoreSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        userName: { type: String, required: true },
        score: { type: Number, required: true },
        time: { type: Number, required: true },   // seconds
        mistakes: { type: Number, default: 0 },
        wordsFound: { type: Number, required: true },
        totalWords: { type: Number, required: true },
        difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
        theme: { type: String, default: '' },
        perfect: { type: Boolean, default: false },  // 0 mistakes + all words
    },
    { timestamps: true },
);

// Index for fast leaderboard queries
scoreSchema.index({ score: -1 });
scoreSchema.index({ userId: 1, score: -1 });

module.exports = mongoose.model('Score', scoreSchema);
