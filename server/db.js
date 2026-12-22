const mongoose = require('mongoose');

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('  MongoDB: MONGODB_URI not set — using temporary in-memory data');
    return false;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log(`  MongoDB: connected (${mongoose.connection.name})`);
    return true;
  } catch (error) {
    console.error(`  MongoDB: connection failed (${error.message})`);
    console.warn('  Falling back to temporary in-memory data');
    return false;
  }
}

const isDatabaseReady = () => mongoose.connection.readyState === 1;
module.exports = { connectDatabase, isDatabaseReady };
