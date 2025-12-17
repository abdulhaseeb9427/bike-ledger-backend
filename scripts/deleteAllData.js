import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Account from '../models/Account.js';
import BankEntry from '../models/BankEntry.js';
import Bike from '../models/Bike.js';
import Credit from '../models/Credit.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';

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

const deleteAllData = async () => {
  try {
    console.log('Starting to delete all data...\n');

    // Delete all documents from each collection
    const transactionResult = await Transaction.deleteMany({});
    console.log(`✓ Deleted ${transactionResult.deletedCount} transactions`);

    const creditResult = await Credit.deleteMany({});
    console.log(`✓ Deleted ${creditResult.deletedCount} credits`);

    const bikeResult = await Bike.deleteMany({});
    console.log(`✓ Deleted ${bikeResult.deletedCount} bikes`);

    const bankEntryResult = await BankEntry.deleteMany({});
    console.log(`✓ Deleted ${bankEntryResult.deletedCount} bank entries`);

    const accountResult = await Account.deleteMany({});
    console.log(`✓ Deleted ${accountResult.deletedCount} accounts`);

    // Note: We're NOT deleting users to preserve authentication
    // Uncomment the next two lines if you want to delete users too
    // const userResult = await User.deleteMany({});
    // console.log(`✓ Deleted ${userResult.deletedCount} users`);

    console.log('\n✅ All data deleted successfully!');
    console.log('Note: Users were NOT deleted to preserve authentication.');
    
  } catch (error) {
    console.error('Error deleting data:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await deleteAllData();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

