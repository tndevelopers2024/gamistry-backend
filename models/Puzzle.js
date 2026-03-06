const mongoose = require('mongoose');

const levelSchema = new mongoose.Schema(
    {
        id:    { type: Number, required: true },
        label: { type: String, required: true, trim: true },
        cols:  { type: Number, required: true, min: 2, max: 20 },
        rows:  { type: Number, required: true, min: 2, max: 20 },
    },
    { _id: false },
);

const puzzleSchema = new mongoose.Schema(
    {
        id:        { type: String, required: true, unique: true, trim: true, lowercase: true },
        title:     { type: String, required: true, trim: true },
        fullTitle: { type: String, required: true, trim: true },
        imageUri:  { type: String, default: '' },
        thumbnail: { type: String, default: '' },
        isActive:  { type: Boolean, default: true },
        order:     { type: Number, default: 0 },
        levels:    { type: [levelSchema], default: [] },
    },
    { timestamps: true },
);

module.exports = mongoose.model('Puzzle', puzzleSchema);
