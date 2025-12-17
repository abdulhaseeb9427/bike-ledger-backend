import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import { updateAccountBalance } from '../utils/accountBalance.js';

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

const addCommitteePayments = async () => {
  try {
    console.log('Starting to add committee payments...\n');

    // 1. Get or create Committee account
    let committeeAccount = await Account.findOne({ name: 'Committee' });
    if (!committeeAccount) {
      committeeAccount = await Account.create({
        name: 'Committee',
        balance: 0
      });
      console.log('[OK] Committee account created');
    } else {
      console.log('[OK] Committee account found');
      console.log(`Current balance: Rs ${(committeeAccount.balance || 0).toLocaleString()}\n`);
    }

    // 2. Add committee payments: 30,000 each on Oct 2, Nov 2, Dec 2, 2025
    console.log('Adding committee payments...');
    const committeePayments = [
      { date: new Date('2025-10-02'), month: 'October' },
      { date: new Date('2025-11-02'), month: 'November' },
      { date: new Date('2025-12-02'), month: 'December' }
    ];

    for (const payment of committeePayments) {
      // Create Cash In transaction for Committee account
      const paymentTransaction = await Transaction.create({
        accountId: committeeAccount._id,
        type: 'Cash In',
        amount: 30000,
        description: 'Committee payment - ' + payment.month + ' installment',
        date: payment.date
      });

      // Update Committee balance
      await updateAccountBalance(committeeAccount._id, 30000, 'add');
      
      // Update account transactions
      committeeAccount.transactions.push(paymentTransaction._id);
      await committeeAccount.save();

      console.log('[OK] Added committee payment: Rs 30,000 on ' + payment.date.toLocaleDateString());
    }

    // 3. Display summary
    console.log('\nSummary:');
    console.log('-'.repeat(50));
    const updatedCommittee = await Account.findById(committeeAccount._id);
    console.log('  Committee Account:');
    console.log('    Balance: Rs ' + (updatedCommittee.balance || 0).toLocaleString());
    console.log('    Payments Added: Rs 90,000 (3 x Rs 30,000)');
    console.log('-'.repeat(50));

    console.log('\n[SUCCESS] Committee payments added successfully!');
    
  } catch (error) {
    console.error('Error adding committee payments:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await addCommitteePayments();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

