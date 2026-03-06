const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const Puzzle   = require('../models/Puzzle');

// ─── Multer (memory storage — works on Vercel & locally) ──────────────────────
const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter: (_req, file, cb) => {
        const ok = /\.(jpe?g|png|gif|webp|svg)$/i.test(path.extname(file.originalname));
        ok ? cb(null, true) : cb(new Error('Only image files are allowed (jpg, png, gif, webp, svg).'));
    },
    limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
});

// ─── Image persistence ────────────────────────────────────────────────────────
// Priority: Cloudinary (production/Vercel) → local disk (development fallback)
async function persistImage(req, file) {
    // Cloudinary — requires CLOUDINARY_CLOUD_NAME in .env
    if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY) {
        const cloudinary = require('cloudinary').v2;
        cloudinary.config({
            cloud_name:  process.env.CLOUDINARY_CLOUD_NAME,
            api_key:     process.env.CLOUDINARY_API_KEY,
            api_secret:  process.env.CLOUDINARY_API_SECRET,
        });
        const result = await new Promise((resolve, reject) => {
            cloudinary.uploader.upload_stream(
                { folder: 'drgame/puzzles', resource_type: 'image' },
                (err, res) => (err ? reject(err) : resolve(res)),
            ).end(file.buffer);
        });
        return result.secure_url;
    }

    // Local disk fallback
    const uploadDir = path.join(__dirname, '..', 'public', 'uploads', 'puzzles');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    const ext      = path.extname(file.originalname).toLowerCase();
    const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    fs.writeFileSync(path.join(uploadDir, filename), file.buffer);
    return `${req.protocol}://${req.get('host')}/uploads/puzzles/${filename}`;
}

// ─── Mobile API ───────────────────────────────────────────────────────────────

// GET /api/puzzles — active puzzles for the mobile app
router.get('/puzzles', async (req, res) => {
    try {
        const puzzles = await Puzzle.find({ isActive: true }).sort({ order: 1, createdAt: 1 });
        res.json(puzzles);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── Admin API ────────────────────────────────────────────────────────────────

// GET /api/admin/puzzles
router.get('/admin/puzzles', async (req, res) => {
    try {
        const puzzles = await Puzzle.find().sort({ order: 1, createdAt: 1 });
        res.json(puzzles);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/admin/puzzles — create (multipart/form-data, image optional)
router.post('/admin/puzzles', upload.single('image'), async (req, res) => {
    try {
        const { id, title, fullTitle, order, isActive, imageUri: bodyUri, levels } = req.body;

        let imageUri = bodyUri || '';
        if (req.file) imageUri = await persistImage(req, req.file);

        const parsedLevels = levels ? JSON.parse(levels) : [
            { id: 1, label: 'Level 1', cols: 3, rows: 4 },
            { id: 2, label: 'Level 2', cols: 4, rows: 5 },
            { id: 3, label: 'Level 3', cols: 5, rows: 6 },
        ];

        const puzzle = new Puzzle({
            id:        id.trim().toLowerCase().replace(/\s+/g, '-'),
            title:     title.trim(),
            fullTitle: (fullTitle || title + ' Puzzle').trim(),
            imageUri,
            thumbnail: imageUri,
            order:     parseInt(order) || 0,
            isActive:  isActive === 'true' || isActive === true,
            levels:    parsedLevels,
        });

        await puzzle.save();
        res.status(201).json(puzzle);
    } catch (err) {
        if (err.code === 11000) return res.status(400).json({ error: 'A puzzle with this ID already exists.' });
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/admin/puzzles/:id — update (multipart/form-data, image optional)
router.put('/admin/puzzles/:id', upload.single('image'), async (req, res) => {
    try {
        const { title, fullTitle, order, isActive, imageUri: bodyUri, levels } = req.body;
        const update = {};

        if (title     !== undefined) update.title     = title.trim();
        if (fullTitle !== undefined) update.fullTitle = fullTitle.trim();
        if (order     !== undefined) update.order     = parseInt(order) || 0;
        if (isActive  !== undefined) update.isActive  = isActive === 'true' || isActive === true;
        if (levels)                  update.levels    = JSON.parse(levels);

        if (req.file) {
            const url        = await persistImage(req, req.file);
            update.imageUri  = url;
            update.thumbnail = url;
        } else if (bodyUri !== undefined) {
            update.imageUri  = bodyUri;
            update.thumbnail = bodyUri;
        }

        const puzzle = await Puzzle.findOneAndUpdate(
            { id: req.params.id },
            update,
            { new: true, runValidators: true },
        );
        if (!puzzle) return res.status(404).json({ error: 'Puzzle not found.' });
        res.json(puzzle);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/admin/puzzles/:id
router.delete('/admin/puzzles/:id', async (req, res) => {
    try {
        const puzzle = await Puzzle.findOneAndDelete({ id: req.params.id });
        if (!puzzle) return res.status(404).json({ error: 'Puzzle not found.' });
        res.json({ message: 'Deleted successfully.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PATCH /api/admin/puzzles/:id/toggle — quick active toggle
router.patch('/admin/puzzles/:id/toggle', async (req, res) => {
    try {
        const { isActive } = req.body;
        const puzzle = await Puzzle.findOneAndUpdate(
            { id: req.params.id },
            { isActive },
            { new: true },
        );
        if (!puzzle) return res.status(404).json({ error: 'Puzzle not found.' });
        res.json(puzzle);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
