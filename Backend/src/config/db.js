import mongoose from 'mongoose';
import dns from 'node:dns';
import 'dotenv/config';

// Force Node to resolve MongoDB SRV records via Google DNS
dns.setServers(['8.8.8.8', '8.8.4.4']);

let isConnected = false;
let connectionPromise = null;

async function connectToDB() {
  if (isConnected || mongoose.connection.readyState === 1) {
    return true;
  }

  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGO_URI is missing from environment variables.');
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      bufferCommands: false,
    }).then(() => {
      isConnected = true;
      console.log('✅ Connected to the DataBase..!');
      return true;
    }).catch((error) => {
      connectionPromise = null;
      console.error('⚠️ Error connecting to the DB:', error.message);
      throw error;
    });
  }

  return connectionPromise;
}

export default connectToDB;