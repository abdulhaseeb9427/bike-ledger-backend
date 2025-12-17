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

const fixCommitteeAccount = async () => {
  try {
    console.log('Starting to fix committee account entries...\n');

    // 1. Get or create Committee account
    console.log('1. Creating Committee account...');
    let committeeAccount = await Account.findOne({ name: 'Committee' });
    if (!committeeAccount) {
      committeeAccount = await Account.create({
        name: 'Committee',
        balance: 0
      });
      console.log('[OK] Committee account created');
    } else {
      console.log('[OK] Committee account already exists');
    }

    // 2. Get Haseeb account
    const haseebAccount = await Account.findOne({ name: 'Haseeb' });
    if (!haseebAccount) {
      console.error('Haseeb account not found.');
      process.exit(1);
    }

    console.log(`\n2. Finding and fixing committee payment transactions...`);

    // 3. Find all cash out transactions for committee payments
    const committeePayments = await Transaction.find({
      accountId: haseebAccount._id,
      type: 'Cash Out',
      description: { $regex: /committee payment/i }
    }).sort({ date: 1 });

    console.log(`Found ${committeePayments.length} committee payment transactions to fix\n`);

    if (committeePayments.length === 0) {
      console.log('No committee payment transactions found. Creating new ones...\n');
      
      // Create the committee payment transfers
      const committeePaymentDates = [
        new Date('2025-10-02'),
        new Date('2025-11-02'),
        new Date('2025-12-02')
      ];

      for (const paymentDate of committeePaymentDates) {
        const monthName = paymentDate.toLocaleDateString('en-US', { month: 'long' });
        
        // Create transfer from Haseeb to Committee
        const fromTransaction = await Transaction.create({
          accountId: haseebAccount._id,
          type: 'Transfer',
          amount: 30000,
          description: `Committee payment - ${monthName} installment`,
          relatedAccountId: committeeAccount._id,
          date: paymentDate
        });

        const toTransaction = await Transaction.create({
          accountId: committeeAccount._id,
          type: 'Transfer',
          amount: 30000,
          description: `Committee payment received from Haseeb - ${monthName} installment`,
          relatedAccountId: haseebAccount._id,
          date: paymentDate
        });

        // Update balances
        await updateAccountBalance(haseebAccount._id, 30000, 'subtract');
        await updateAccountBalance(committeeAccount._id, 30000, 'add');

        // Update account transactions
        haseebAccount.transactions.push(fromTransaction._id);
        committeeAccount.transactions.push(toTransaction._id);
        await haseebAccount.save();
        await committeeAccount.save();

        console.log(`[OK] Created transfer: Rs 30,000 on ${paymentDate.toLocaleDateString()}`);
      }
    } else {
      // 4. Delete old cash out transactions and update balances
      let totalRefund = 0;
      for (const payment of committeePayments) {
        totalRefund += payment.amount;
        // Refund the amount back to Haseeb (reverse the cash out)
        await updateAccountBalance(haseebAccount._id, payment.amount, 'add');
        // Remove transaction from account
        haseebAccount.transactions = haseebAccount.transactions.filter(
          t => t.toString() !== payment._id.toString()
        );
        // Delete the transaction
        await Transaction.findByIdAndDelete(payment._id);
        console.log(`[OK] Deleted cash out transaction: Rs ${payment.amount.toLocaleString()} on ${payment.date.toLocaleDateString()}`);
      }
      await haseebAccount.save();

      console.log(`\n3. Creating transfer transactions from Haseeb to Committee...`);

      // 5. Create new transfer transactions
      for (const payment of committeePayments) {
        const monthName = payment.date.toLocaleDateString('en-US', { month: 'long' });
        
        // Create transfer from Haseeb to Committee
        const fromTransaction = await Transaction.create({
          accountId: haseebAccount._id,
          type: 'Transfer',
          amount: 30000,
          description: `Committee payment - ${monthName} installment`,
          relatedAccountId: committeeAccount._id,
          date: payment.date
        });

        const toTransaction = await Transaction.create({
          accountId: committeeAccount._id,
          type: 'Transfer',
          amount: 30000,
          description: `Committee payment received from Haseeb - ${monthName} installment`,
          relatedAccountId: haseebAccount._id,
          date: payment.date
        });

        // Update balances (subtract from Haseeb, add to Committee)
        await updateAccountBalance(haseebAccount._id, 30000, 'subtract');
        await updateAccountBalance(committeeAccount._id, 30000, 'add');

        // Update account transactions
        haseebAccount.transactions.push(fromTransaction._id);
        committeeAccount.transactions.push(toTransaction._id);
        await haseebAccount.save();
        await committeeAccount.save();

        console.log(`[OK] Created transfer: Rs 30,000 on ${payment.date.toLocaleDateString()}`);
      }
    }

    // 6. Display summary
    console.log('\nSummary:');
    console.log('-'.repeat(50));
    const updatedHaseeb = await Account.findById(haseebAccount._id);
    const updatedCommittee = await Account.findById(committeeAccount._id);
    
    console.log('  Haseeb Account:');
    console.log('    Balance: Rs ' + (updatedHaseeb.balance || 0).toLocaleString());
    console.log('  Committee Account:');
    console.log('    Balance: Rs ' + (updatedCommittee.balance || 0).toLocaleString());
    console.log('-'.repeat(50));

    console.log('\n[SUCCESS] Committee account entries fixed successfully!');
    
  } catch (error) {
    console.error('Error fixing committee account:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await fixCommitteeAccount();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

