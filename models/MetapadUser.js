const mongoose = require('mongoose');

const metapadUserSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        phone: { type: String, default: '', trim: true },
    },
    { timestamps: true },
);

module.exports = mongoose.model('MetapadUser', metapadUserSchema);
