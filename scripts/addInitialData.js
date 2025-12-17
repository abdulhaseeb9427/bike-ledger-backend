import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Account from '../models/Account.js';
import BankEntry from '../models/BankEntry.js';
import Bike from '../models/Bike.js';
import Credit from '../models/Credit.js';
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

const addInitialData = async () => {
  try {
    console.log('Starting to add initial data...\n');

    // 1. Initialize accounts
    console.log('1. Initializing accounts...');
    await Account.initializeAccounts();
    const accounts = await Account.find();
    const accountMap = {};
    accounts.forEach(acc => {
      accountMap[acc.name] = acc;
    });
    console.log('✓ Accounts initialized\n');

    // 2. Set account balances and create transactions
    console.log('2. Setting account balances...');
    
    // Father: 82,260 (cash in hand - initial balance)
    const father = accountMap['Father'];
    father.balance = 82260;
    await father.save();
    console.log(`✓ Father: Rs ${father.balance.toLocaleString()}`);

    // Haseeb: 12,700 (bike payment - transfer from Father)
    const haseeb = accountMap['Haseeb'];
    const haseebTransfer = await Transaction.create({
      accountId: father._id,
      type: 'Transfer',
      amount: 12700,
      description: 'Bike payment to Haseeb',
      relatedAccountId: haseeb._id,
      date: new Date()
    });
    const haseebReceive = await Transaction.create({
      accountId: haseeb._id,
      type: 'Transfer',
      amount: 12700,
      description: 'Bike payment from Father',
      relatedAccountId: father._id,
      date: new Date()
    });
    await updateAccountBalance(father._id, 12700, 'subtract');
    await updateAccountBalance(haseeb._id, 12700, 'add');
    father.transactions.push(haseebTransfer._id);
    haseeb.transactions.push(haseebReceive._id);
    await father.save();
    await haseeb.save();
    console.log(`✓ Haseeb: Rs ${haseeb.balance.toLocaleString()} (bike payment)`);

    // Abubakar (Bakr): 43,920 (loan from Father)
    const bakr = accountMap['Bakr'];
    const bakrLoanFrom = await Transaction.create({
      accountId: father._id,
      type: 'Transfer Loan',
      amount: 43920,
      description: `Transfer to ${bakr.name}`,
      relatedAccountId: bakr._id,
      date: new Date()
    });
    const bakrLoanTo = await Transaction.create({
      accountId: bakr._id,
      type: 'Transfer Loan',
      amount: 43920,
      description: `Transfer from ${father.name}`,
      relatedAccountId: father._id,
      date: new Date()
    });
    await updateAccountBalance(father._id, 43920, 'subtract');
    await updateAccountBalance(bakr._id, 43920, 'add');
    father.transactions.push(bakrLoanFrom._id);
    bakr.transactions.push(bakrLoanTo._id);
    await father.save();
    await bakr.save();
    console.log(`✓ Abubakar (Bakr): Rs ${bakr.balance.toLocaleString()} (loan)`);

    // Mushtaq: 7,600 (loan from Father)
    const mushtaq = accountMap['Mushtaq'];
    const mushtaqLoanFrom = await Transaction.create({
      accountId: father._id,
      type: 'Transfer Loan',
      amount: 7600,
      description: `Transfer to ${mushtaq.name}`,
      relatedAccountId: mushtaq._id,
      date: new Date()
    });
    const mushtaqLoanTo = await Transaction.create({
      accountId: mushtaq._id,
      type: 'Transfer Loan',
      amount: 7600,
      description: `Transfer from ${father.name}`,
      relatedAccountId: father._id,
      date: new Date()
    });
    await updateAccountBalance(father._id, 7600, 'subtract');
    await updateAccountBalance(mushtaq._id, 7600, 'add');
    father.transactions.push(mushtaqLoanFrom._id);
    mushtaq.transactions.push(mushtaqLoanTo._id);
    await father.save();
    await mushtaq.save();
    console.log(`✓ Mushtaq: Rs ${mushtaq.balance.toLocaleString()} (loan)\n`);

    // 3. Create stock bikes
    console.log('3. Creating stock bikes...');
    const stockBikes = [
      {
        bikeName: '11 number bike',
        purchasePrice: 30000,
        sellerName: 'Stock',
        status: 'Available',
        purchaseDate: new Date()
      },
      {
        bikeName: '15 number bike',
        purchasePrice: 30500,
        sellerName: 'Stock',
        status: 'Available',
        purchaseDate: new Date()
      },
      {
        bikeName: '17 number motorcycle',
        purchasePrice: 52500,
        sellerName: 'Stock',
        status: 'Available',
        purchaseDate: new Date()
      },
      {
        bikeName: '2016-A bike',
        purchasePrice: 32000,
        sellerName: 'Stock',
        status: 'Available',
        purchaseDate: new Date()
      }
    ];

    for (const bikeData of stockBikes) {
      const bike = await Bike.create(bikeData);
      console.log(`✓ ${bike.bikeName}: Rs ${bike.purchasePrice.toLocaleString()}`);
    }
    console.log('');

    // 4. Create credit entry for China bike (outstanding)
    console.log('4. Creating credit entry for China bike...');
    // First create the bike entry for China bike
    const chinaBike = await Bike.create({
      bikeName: 'China bike',
      purchasePrice: 0, // Unknown purchase price
      sellerName: 'Stock',
      status: 'On Credit',
      purchaseDate: new Date()
    });

    // Create credit entry
    const credit = await Credit.create({
      bikeId: chinaBike._id,
      buyerName: 'Customer',
      totalAmount: 10000,
      remainingAmount: 10000,
      status: 'Pending',
      date: new Date()
    });
    console.log(`✓ China bike credit: Rs ${credit.totalAmount.toLocaleString()} (outstanding)\n`);

    // 5. Display summary
    console.log('📊 Summary:');
    console.log('─'.repeat(50));
    const finalAccounts = await Account.find();
    finalAccounts.forEach(acc => {
      console.log(`  ${acc.name}: Rs ${(acc.balance || 0).toLocaleString()}`);
    });
    
    const allBikes = await Bike.find();
    let totalStockValue = 0;
    allBikes.forEach(bike => {
      if (bike.status === 'Available') {
        totalStockValue += bike.purchasePrice || 0;
      }
    });

    const allCredits = await Credit.find();
    let totalOutstanding = 0;
    allCredits.forEach(credit => {
      totalOutstanding += credit.remainingAmount || 0;
    });

    // Calculate final total as per user's breakdown:
    // 1. Cash in hand (Father): 82,260
    // 2. Haseeb: 12,700
    // 3. Abubakar: 43,920 (loan)
    // 4. Mushtaq: 7,600 (loan)
    // 5. Outstanding: 10,000
    // 6-9. Stock: 145,000
    const fatherBalance = finalAccounts.find(a => a.name === 'Father')?.balance || 0;
    const haseebBalance = finalAccounts.find(a => a.name === 'Haseeb')?.balance || 0;
    const bakrBalance = finalAccounts.find(a => a.name === 'Bakr')?.balance || 0;
    const mushtaqBalance = finalAccounts.find(a => a.name === 'Mushtaq')?.balance || 0;
    
    const finalTotal = 82260 + haseebBalance + bakrBalance + mushtaqBalance + totalOutstanding + totalStockValue;

    console.log('\n  Breakdown:');
    console.log(`  1. Cash in hand (Father): Rs 82,260`);
    console.log(`  2. Haseeb account: Rs ${haseebBalance.toLocaleString()} (bike payment)`);
    console.log(`  3. Abubakar account: Rs ${bakrBalance.toLocaleString()} (loan)`);
    console.log(`  4. Mushtaq account: Rs ${mushtaqBalance.toLocaleString()} (loan)`);
    console.log(`  5. Outstanding - China bike: Rs ${totalOutstanding.toLocaleString()}`);
    console.log(`  6-9. Stock (${allBikes.filter(b => b.status === 'Available').length} bikes): Rs ${totalStockValue.toLocaleString()}`);
    console.log(`\n  Final Total: Rs ${finalTotal.toLocaleString()}`);
    console.log('─'.repeat(50));

    console.log('\n✅ All initial data added successfully!');
    
  } catch (error) {
    console.error('Error adding data:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await addInitialData();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

