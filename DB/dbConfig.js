const mongoose = require('mongoose');

const connectDB = async (retries = 5, delayMs = 3000) => {
  const uri = process.env.DB_STRING;

  if (!uri) {
    console.error('MongoDB connection failed: DB_STRING environment variable is missing');
    process.exit(1);
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await mongoose.connect(uri);
      console.log('MongoDB connected successfully');
      return;
    } catch (error) {
      console.error(`MongoDB connection attempt ${attempt}/${retries} failed:`, error.message);

      if (attempt === retries) {
        console.error('All MongoDB connection attempts failed. Exiting...');
        process.exit(1);
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
};

module.exports = connectDB;