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

const addInvestmentEntries = async () => {
  try {
    console.log('Starting to add investment entries...\n');

    // Get Haseeb account (assuming this is the user's account)
    const haseebAccount = await Account.findOne({ name: 'Haseeb' });
    
    if (!haseebAccount) {
      console.error('Haseeb account not found. Please initialize accounts first.');
      process.exit(1);
    }

    console.log(`Found account: ${haseebAccount.name} (ID: ${haseebAccount._id})\n`);

    // 1. Add initial investment: 360,000 on October 1, 2025
    console.log('1. Adding initial investment...');
    const investmentDate = new Date('2025-10-01');
    const investmentTransaction = await Transaction.create({
      accountId: haseebAccount._id,
      type: 'Cash In',
      amount: 360000,
      description: 'Initial business investment',
      date: investmentDate
    });

    await updateAccountBalance(haseebAccount._id, 360000, 'add');
    haseebAccount.transactions.push(investmentTransaction._id);
    await haseebAccount.save();
    const investmentAmount = 360000;
    console.log('[OK] Initial investment: Rs ' + investmentAmount.toLocaleString() + ' on ' + investmentDate.toLocaleDateString() + '\n');

    // 2. Get or create Committee account
    console.log('2. Getting Committee account...');
    let committeeAccount = await Account.findOne({ name: 'Committee' });
    if (!committeeAccount) {
      committeeAccount = await Account.create({
        name: 'Committee',
        balance: 0
      });
      console.log('[OK] Committee account created');
    }

    // 3. Add committee payments: 30,000 each on Oct 2, Nov 2, Dec 2, 2025
    console.log('3. Adding committee payments as transfers to Committee account...');
    const committeePayments = [
      { date: new Date('2025-10-02'), month: 'October' },
      { date: new Date('2025-11-02'), month: 'November' },
      { date: new Date('2025-12-02'), month: 'December' }
    ];

    for (const payment of committeePayments) {
      // Create transfer from Haseeb to Committee
      const fromTransaction = await Transaction.create({
        accountId: haseebAccount._id,
        type: 'Transfer',
        amount: 30000,
        description: 'Committee payment - ' + payment.month + ' installment',
        relatedAccountId: committeeAccount._id,
        date: payment.date
      });

      const toTransaction = await Transaction.create({
        accountId: committeeAccount._id,
        type: 'Transfer',
        amount: 30000,
        description: 'Committee payment received from Haseeb - ' + payment.month + ' installment',
        relatedAccountId: haseebAccount._id,
        date: payment.date
      });

      // Update balances
      await updateAccountBalance(haseebAccount._id, 30000, 'subtract');
      await updateAccountBalance(committeeAccount._id, 30000, 'add');

      // Update account transactions
      haseebAccount.transactions.push(fromTransaction._id);
      committeeAccount.transactions.push(toTransaction._id);
      await haseebAccount.save();
      await committeeAccount.save();

      const paymentAmount = 30000;
      console.log('[OK] Committee payment transfer: Rs ' + paymentAmount.toLocaleString() + ' on ' + payment.date.toLocaleDateString());
    }

    // 4. Display summary
    console.log('\nSummary:');
    console.log('-'.repeat(50));
    const updatedHaseeb = await Account.findById(haseebAccount._id);
    const updatedCommittee = await Account.findById(committeeAccount._id);
    const initialInvestment = 360000;
    const totalCommitteePayments = 90000;
    const committeePaymentAmount = 30000;
    console.log('  Haseeb Account:');
    console.log('    Initial Investment: Rs ' + initialInvestment.toLocaleString());
    console.log('    Committee Payments Transferred: Rs ' + totalCommitteePayments.toLocaleString() + ' (3 x Rs ' + committeePaymentAmount.toLocaleString() + ')');
    console.log('    Net Investment: Rs ' + (initialInvestment - totalCommitteePayments).toLocaleString());
    console.log('    Current Balance: Rs ' + (updatedHaseeb.balance || 0).toLocaleString());
    console.log('  Committee Account:');
    console.log('    Balance: Rs ' + (updatedCommittee.balance || 0).toLocaleString());
    console.log('-'.repeat(50));

    console.log('\n[SUCCESS] All investment entries added successfully!');
    
  } catch (error) {
    console.error('Error adding investment entries:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await addInvestmentEntries();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

