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

const fixHaseebBalance = async () => {
  try {
    console.log('Starting to fix Haseeb account balance...\n');

    // 1. Get Haseeb account
    const haseebAccount = await Account.findOne({ name: 'Haseeb' });
    if (!haseebAccount) {
      console.error('Haseeb account not found.');
      process.exit(1);
    }

    console.log(`Current Haseeb balance: Rs ${(haseebAccount.balance || 0).toLocaleString()}\n`);

    // 2. Find and remove the initial investment transaction
    console.log('1. Finding initial investment transaction...');
    const investmentTransaction = await Transaction.findOne({
      accountId: haseebAccount._id,
      type: 'Cash In',
      description: 'Initial business investment',
      amount: 360000
    });

    if (investmentTransaction) {
      console.log('[OK] Found investment transaction');
      
      // Reverse the balance change (subtract 360,000)
      await updateAccountBalance(haseebAccount._id, 360000, 'subtract');
      
      // Remove transaction from account
      haseebAccount.transactions = haseebAccount.transactions.filter(
        t => t.toString() !== investmentTransaction._id.toString()
      );
      await haseebAccount.save();
      
      // Delete the transaction
      await Transaction.findByIdAndDelete(investmentTransaction._id);
      console.log('[OK] Removed investment transaction and reversed balance\n');
    } else {
      console.log('[WARNING] Investment transaction not found\n');
    }

    // 3. Find and reverse the committee payment transfers
    console.log('2. Finding and reversing committee payment transfers...');
    const committeeTransfers = await Transaction.find({
      accountId: haseebAccount._id,
      type: 'Transfer',
      description: { $regex: /committee payment/i },
      amount: 30000
    }).sort({ date: 1 });

    if (committeeTransfers.length > 0) {
      console.log(`Found ${committeeTransfers.length} committee transfer transactions`);
      
      // Reverse each transfer (add back 30,000 for each)
      for (const transfer of committeeTransfers) {
        // Reverse the balance change (add back 30,000)
        await updateAccountBalance(haseebAccount._id, 30000, 'add');
        
        // Remove transaction from account
        haseebAccount.transactions = haseebAccount.transactions.filter(
          t => t.toString() !== transfer._id.toString()
        );
        
        // Also find and remove the corresponding transaction in Committee account
        const committeeAccount = await Account.findOne({ name: 'Committee' });
        if (committeeAccount && transfer.relatedAccountId) {
          const committeeTransaction = await Transaction.findOne({
            accountId: committeeAccount._id,
            type: 'Transfer',
            relatedAccountId: haseebAccount._id,
            amount: 30000,
            date: transfer.date
          });
          
          if (committeeTransaction) {
            // Reverse Committee balance (subtract 30,000)
            await updateAccountBalance(committeeAccount._id, 30000, 'subtract');
            
            // Remove transaction from Committee account
            committeeAccount.transactions = committeeAccount.transactions.filter(
              t => t.toString() !== committeeTransaction._id.toString()
            );
            await committeeAccount.save();
            
            // Delete Committee transaction
            await Transaction.findByIdAndDelete(committeeTransaction._id);
          }
        }
        
        // Delete Haseeb transfer transaction
        await Transaction.findByIdAndDelete(transfer._id);
        console.log(`[OK] Reversed committee transfer: Rs 30,000 on ${transfer.date.toLocaleDateString()}`);
      }
      await haseebAccount.save();
      console.log('');
    } else {
      console.log('[WARNING] Committee transfer transactions not found\n');
    }

    // 4. Display final summary
    console.log('Summary:');
    console.log('-'.repeat(50));
    const updatedHaseeb = await Account.findById(haseebAccount._id);
    const committeeAccount = await Account.findOne({ name: 'Committee' });
    
    console.log('  Haseeb Account:');
    console.log('    Final Balance: Rs ' + (updatedHaseeb.balance || 0).toLocaleString());
    console.log('    Expected Balance: Rs 12,700');
    
    if (committeeAccount) {
      console.log('  Committee Account:');
      console.log('    Final Balance: Rs ' + (committeeAccount.balance || 0).toLocaleString());
    }
    console.log('-'.repeat(50));

    // Verify the balance
    const expectedBalance = 12700;
    const actualBalance = updatedHaseeb.balance || 0;
    
    if (Math.abs(actualBalance - expectedBalance) < 1) {
      console.log('\n[SUCCESS] Haseeb balance fixed correctly!');
    } else {
      console.log('\n[WARNING] Balance mismatch! Expected: Rs ' + expectedBalance.toLocaleString() + ', Got: Rs ' + actualBalance.toLocaleString());
    }
    
  } catch (error) {
    console.error('Error fixing Haseeb balance:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await fixHaseebBalance();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

