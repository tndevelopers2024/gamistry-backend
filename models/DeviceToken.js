const mongoose = require('mongoose');

const deviceTokenSchema = new mongoose.Schema(
    {
        token: { type: String, required: true, unique: true },
        platform: { type: String, enum: ['android', 'ios'], default: 'android' },
        active: { type: Boolean, default: true },
    },
    { timestamps: true },
);

module.exports = mongoose.model('DeviceToken', deviceTokenSchema);
