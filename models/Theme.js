const mongoose = require('mongoose');

const themeSchema = new mongoose.Schema(
    {
        id: { type: String, required: true, unique: true, trim: true, lowercase: true },
        title: { type: String, required: true, trim: true },
        badge: { type: String, required: true, trim: true },
        emoji: { type: String, default: '🏥' },
        words: {
            easy:   { type: [String], default: [] },
            medium: { type: [String], default: [] },
            hard:   { type: [String], default: [] },
        },
        isActive: { type: Boolean, default: true },
        order:    { type: Number,  default: 0 },
    },
    { timestamps: true },
);

module.exports = mongoose.model('Theme', themeSchema);
