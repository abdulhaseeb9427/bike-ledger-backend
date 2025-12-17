import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Account from '../models/Account.js';

dotenv.config();

const updateAccountBalances = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bike-ledger');
    console.log('MongoDB Connected\n');

    // Update balances as per user requirements
    // Cash in hand: 82,260 (Father account - this is the main cash account)
    // Loans (money owed TO them, so negative balances):
    // - Haseeb: 12,700 (loan - money owed to Haseeb)
    // - Bakr (Abubakar): 43,920 (loan - money owed to Bakr)
    // - Mushtaq: 7,600 (loan - money owed to Mushtaq)

    const balances = {
      'Father': 82260,      // Cash in hand
      'Haseeb': -12700,     // Loan - money owed TO Haseeb
      'Bakr': -43920,       // Loan - money owed TO Bakr (Abubakar)
      'Mushtaq': -7600      // Loan - money owed TO Mushtaq
    };

    console.log('Updating account balances...\n');

    for (const [name, balance] of Object.entries(balances)) {
      const account = await Account.findOne({ name });
      if (account) {
        const oldBalance = account.balance;
        account.balance = balance;
        await account.save();
        console.log(`✅ ${name}: ${oldBalance} → ${balance}`);
      } else {
        console.log(`❌ Account "${name}" not found`);
      }
    }

    console.log('\n✅ All account balances updated successfully!');
    console.log('\nSummary:');
    console.log(`  Cash in hand (Father): Rs ${balances.Father.toLocaleString()}`);
    console.log(`  Loans (negative balances):`);
    console.log(`    Haseeb: Rs ${Math.abs(balances.Haseeb).toLocaleString()}`);
    console.log(`    Bakr: Rs ${Math.abs(balances.Bakr).toLocaleString()}`);
    console.log(`    Mushtaq: Rs ${Math.abs(balances.Mushtaq).toLocaleString()}`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

updateAccountBalances();

