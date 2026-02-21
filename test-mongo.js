const mongoose = require('mongoose');
const MONGODB_URI = 'mongodb+srv://tndevelopmentworks_db_user:347zosNJqJ7EfTSs@gamistry.losrr0u.mongodb.net/gamistry?retryWrites=true&w=majority';

console.log('Attempting to connect to MongoDB Atlas...');
mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
    .then(() => {
        console.log('✅ Successfully connected to MongoDB');
        process.exit(0);
    })
    .catch(err => {
        console.error('❌ Failed to connect:', err);
        process.exit(1);
    });
