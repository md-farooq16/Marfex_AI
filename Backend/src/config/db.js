import mongoose from 'mongoose';
import dns from 'node:dns';
import 'dotenv/config';

// Force Node to resolve MongoDB SRV records via Google DNS
dns.setServers(['8.8.8.8', '8.8.4.4']);

function connectToDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    console.log('❌ MONGO_URI is missing from environment variables.');
    return;
  }

  mongoose
    .connect(mongoUri)
    .then(() => {
      console.log('✅ Connected to the DataBase..!');
    })
    .catch((err) => {
      console.log('⚠️ Error connecting to the DB:', err.message);
    });
}

export default connectToDB;