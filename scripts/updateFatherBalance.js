import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Account from '../models/Account.js';

// Load environment variables
dotenv.config();

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bike-ledger');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('Error connecting to MongoDB:', error.message);
    process.exit(1);
  }
};

const updateFatherBalance = async () => {
  try {
    console.log('Updating Father account balance...\n');

    const father = await Account.findOne({ name: 'Father' });
    
    if (!father) {
      console.error('Father account not found!');
      process.exit(1);
    }

    const oldBalance = father.balance;
    father.balance = 128500;
    await father.save();

    console.log(`✓ Father account balance updated:`);
    console.log(`  Old: Rs ${oldBalance.toLocaleString()}`);
    console.log(`  New: Rs ${father.balance.toLocaleString()}\n`);

    console.log('✅ Father account balance updated successfully!');
    
  } catch (error) {
    console.error('Error updating balance:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await updateFatherBalance();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

