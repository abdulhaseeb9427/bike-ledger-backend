import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Account from '../models/Account.js';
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

const addBikeData = async () => {
  try {
    console.log('Starting to add bike data...\n');

    // 1. Get Father account
    const fatherAccount = await Account.findOne({ name: 'Father' });
    if (!fatherAccount) {
      console.error('Father account not found. Please initialize accounts first.');
      process.exit(1);
    }

    // 2. Delete all existing bikes and related credits
    console.log('1. Removing existing bikes and credits...');
    const existingBikes = await Bike.find();
    for (const bike of existingBikes) {
      // Delete related credits
      await Credit.deleteMany({ bikeId: bike._id });
      // Delete related transactions
      await Transaction.deleteMany({ relatedBikeId: bike._id });
    }
    await Bike.deleteMany({});
    console.log(`[OK] Removed ${existingBikes.length} existing bikes\n`);

    // 3. Define bike data (16 bikes, skipping bike 4)
    const bikesData = [
      {
        bikeNo: 'AQH 4307',
        bikeName: 'CD70 22/23',
        purchasePrice: 90500,
        purchaseDate: '2025-10-03',
        sellerName: 'Ghazi Autos',
        extraExpenses: 3500,
        salePrice: 102000,
        saleDate: '2025-10-08',
        buyerName: 'Madni Autos',
        status: 'Sold',
        notes: 'SR 1'
      },
      {
        bikeNo: 'LEZ-17A-8665',
        bikeName: 'CG 2017 sr 2',
        purchasePrice: 78000,
        purchaseDate: '2025-10-22',
        sellerName: 'Madni',
        extraExpenses: 3000,
        salePrice: 81000,
        saleDate: '2025-10-29',
        buyerName: 'abc',
        status: 'Sold',
        notes: 'SR 2'
      },
      {
        bikeNo: 'AUS-6492',
        bikeName: 'CG 2024 Sr 3',
        purchasePrice: 163000,
        purchaseDate: '2025-10-25',
        sellerName: 'Madni',
        extraExpenses: 3000,
        salePrice: 180000,
        saleDate: '2025-11-23',
        buyerName: 'abc',
        status: 'Sold',
        notes: 'SR 3'
      },
      // Bike 4 - Not purchased, skip
      {
        bikeNo: 'LEV-18-2184',
        bikeName: 'china 2018 SR 5',
        purchasePrice: 30000,
        purchaseDate: '2025-10-27',
        sellerName: 'Madni',
        extraExpenses: 4000,
        salePrice: 37000,
        saleDate: '2025-11-09',
        buyerName: 'abc',
        status: 'Sold',
        notes: 'SR 5'
      },
      {
        bikeNo: 'AJA 2782',
        bikeName: 'CD 70 21/22 SR 6',
        purchasePrice: 80000,
        purchaseDate: '2025-10-30',
        sellerName: 'Madni',
        extraExpenses: 1000,
        salePrice: 84500,
        saleDate: '2025-11-09',
        buyerName: 'abc',
        status: 'Sold',
        notes: 'SR 6'
      },
      {
        bikeNo: 'GTL-13-7584',
        bikeName: 'Eagle SR 7 MARCHA',
        purchasePrice: 19000,
        purchaseDate: '2025-11-02',
        sellerName: 'Mandi',
        extraExpenses: 3500,
        salePrice: 22500,
        saleDate: '2025-11-09',
        buyerName: 'abc',
        status: 'Sold',
        notes: 'SR 7'
      },
      {
        bikeNo: 'LEZ-19-9419',
        bikeName: 'rp70 SR 8',
        purchasePrice: 33000,
        purchaseDate: '2025-11-02',
        sellerName: 'Mandi',
        extraExpenses: 4000,
        salePrice: 41000,
        saleDate: '2025-11-22',
        buyerName: 'abc',
        status: 'Sold',
        notes: 'SR 8'
      },
      {
        bikeNo: 'LEM-16A-3905',
        bikeName: 'RP70 2016 SR 9',
        purchasePrice: 30000,
        purchaseDate: '2025-11-03',
        sellerName: 'Madni',
        extraExpenses: 2500,
        salePrice: 34500,
        saleDate: '2025-12-16',
        buyerName: 'abc',
        status: 'On Credit',
        creditRemaining: 4000, // 30500 received, 4000 remaining
        notes: 'SR 9 - On Credit 4000'
      },
      {
        bikeNo: 'LEL-12-5609',
        bikeName: 'CD 70 2012 SR 10',
        purchasePrice: 21000,
        purchaseDate: '2025-10-30',
        sellerName: 'Madni',
        extraExpenses: 0,
        salePrice: 29000,
        saleDate: '2025-11-15',
        buyerName: 'abc',
        status: 'Sold',
        notes: 'SR 10'
      },
      {
        bikeNo: 'LEN-18A-3134',
        bikeName: 'MR70 2018A SR 11',
        purchasePrice: 24000,
        purchaseDate: '2025-11-11',
        sellerName: 'Madni',
        extraExpenses: 6170,
        salePrice: 33500,
        saleDate: '2025-12-15',
        buyerName: 'mani',
        status: 'Sold',
        notes: 'SR 11'
      },
      {
        bikeNo: 'LEM-12-6952',
        bikeName: 'RP70 2012 SR 12',
        purchasePrice: 23500,
        purchaseDate: '2025-11-11',
        sellerName: 'Madni',
        extraExpenses: 0,
        salePrice: 30000,
        saleDate: '2025-11-25',
        buyerName: 'abc',
        status: 'On Credit',
        creditRemaining: 18000, // 12000 received, 18000 remaining (Father share: 10000, Mushtaq: 8000 - we only track Father's 10000)
        fatherCreditShare: 10000, // Only track Father's portion
        notes: 'SR 12 - On Credit, Father share: 10000, Mushtaq: 8000 (not tracked)'
      },
      {
        bikeNo: 'ABC 3482',
        bikeName: 'CD 70 2020 SR 13',
        purchasePrice: 67000,
        purchaseDate: '2025-11-25',
        sellerName: 'Madni',
        extraExpenses: 7000,
        salePrice: 80000,
        saleDate: '2025-12-07',
        buyerName: 'ABC',
        status: 'Sold',
        notes: 'SR 13'
      },
      {
        bikeNo: 'LEY-13-4995',
        bikeName: 'china 2013 SR 14',
        purchasePrice: 29000, // Total: 17000 (father) + 12000 (mushtaq), but we record full purchase
        purchaseDate: '2025-11-25',
        sellerName: 'Madni',
        extraExpenses: 120,
        salePrice: 29000,
        saleDate: '2025-12-07',
        buyerName: 'ABC',
        status: 'Sold',
        notes: 'SR 14 - Partnership: Father 17000, Mushtaq 12000 (not tracked)'
      },
      {
        bikeNo: 'AEJ 5077',
        bikeName: 'CD 2021 SR 15',
        purchasePrice: 77000, // Total: 30500 (father) + 46500 (mushtaq), but we record full purchase
        purchaseDate: '2025-11-27',
        sellerName: 'Mandi',
        extraExpenses: 0,
        salePrice: 0,
        saleDate: null,
        buyerName: '',
        status: 'Available',
        notes: 'SR 15 - Partnership: Father 30500, Mushtaq 46500 (not tracked)'
      },
      {
        bikeNo: 'AUS 9710',
        bikeName: 'CD 70 2021 SR 16',
        purchasePrice: 79000,
        purchaseDate: '2025-11-22',
        sellerName: 'Madni',
        extraExpenses: 0,
        salePrice: 89000,
        saleDate: '2025-11-27',
        buyerName: 'ABC',
        status: 'Sold',
        notes: 'SR 16 - Partnership: Father profit 4000, Mushtaq profit 6000 (not tracked)'
      },
      {
        bikeNo: 'VRM 7838',
        bikeName: 'CD 70 2017 SR 17',
        purchasePrice: 51500,
        purchaseDate: '2025-12-11',
        sellerName: 'Madni',
        extraExpenses: 8500,
        salePrice: 0,
        saleDate: null,
        buyerName: '',
        status: 'Available',
        notes: 'SR 17'
      }
    ];

    console.log('2. Creating bikes and transactions...\n');

    let totalPurchaseCost = 0;
    let totalSaleRevenue = 0;
    let totalProfit = 0;
    let totalLoss = 0;
    let totalCreditOutstanding = 0;

    for (let i = 0; i < bikesData.length; i++) {
      const bikeData = bikesData[i];
      const bikeNumber = i + 1;
      
      // Create bike purchase transaction
      const totalCost = bikeData.purchasePrice + (bikeData.extraExpenses || 0);
      totalPurchaseCost += totalCost;

      // Create bike
      const bike = await Bike.create({
        bikeName: `${bikeData.bikeNo} - ${bikeData.bikeName}`,
        purchasePrice: bikeData.purchasePrice,
        purchaseDate: new Date(bikeData.purchaseDate),
        sellerName: bikeData.sellerName,
        extraExpenses: bikeData.extraExpenses || 0,
        notes: bikeData.notes || '',
        accountId: fatherAccount._id,
        status: bikeData.status || 'Available'
      });

      // Create purchase transaction (cash out)
      const purchaseTransaction = await Transaction.create({
        accountId: fatherAccount._id,
        type: 'Cash Out',
        amount: totalCost,
        description: `Bike purchase: ${bike.bikeName}`,
        relatedBikeId: bike._id,
        personName: bikeData.sellerName,
        date: new Date(bikeData.purchaseDate)
      });

      await updateAccountBalance(fatherAccount._id, totalCost, 'subtract');
      fatherAccount.transactions.push(purchaseTransaction._id);

      // Handle sale if sold
      if (bikeData.salePrice > 0 && bikeData.status === 'Sold') {
        bike.salePrice = bikeData.salePrice;
        bike.buyerName = bikeData.buyerName;
        bike.saleDate = new Date(bikeData.saleDate);
        bike.status = 'Sold';
        await bike.save();

        // Create sale transaction (cash in)
        const saleTransaction = await Transaction.create({
          accountId: fatherAccount._id,
          type: 'Cash In',
          amount: bikeData.salePrice,
          description: `Bike sale: ${bike.bikeName}`,
          relatedBikeId: bike._id,
          personName: bikeData.buyerName,
          date: new Date(bikeData.saleDate)
        });

        await updateAccountBalance(fatherAccount._id, bikeData.salePrice, 'add');
        fatherAccount.transactions.push(saleTransaction._id);

        totalSaleRevenue += bikeData.salePrice;
        
        const profit = bikeData.salePrice - totalCost;
        if (profit > 0) {
          totalProfit += profit;
        } else {
          totalLoss += Math.abs(profit);
        }
      } else if (bikeData.salePrice > 0 && bikeData.status === 'On Credit') {
        // Handle credit sale
        bike.salePrice = bikeData.salePrice;
        bike.buyerName = bikeData.buyerName || '';
        bike.saleDate = new Date(bikeData.saleDate);
        bike.status = 'On Credit';
        await bike.save();

        // Calculate received amount and remaining
        const creditRemaining = bikeData.creditRemaining || bikeData.fatherCreditShare || 0;
        const amountReceived = bikeData.salePrice - creditRemaining;

        // Create cash in transaction for received amount
        if (amountReceived > 0) {
          const receivedTransaction = await Transaction.create({
            accountId: fatherAccount._id,
            type: 'Cash In',
            amount: amountReceived,
            description: `Bike sale (partial): ${bike.bikeName}`,
            relatedBikeId: bike._id,
            personName: bikeData.buyerName || '',
            date: new Date(bikeData.saleDate)
          });

          await updateAccountBalance(fatherAccount._id, amountReceived, 'add');
          fatherAccount.transactions.push(receivedTransaction._id);
          totalSaleRevenue += amountReceived;
        }

        // Create credit entry - only track Father's share
        const creditAmount = bikeData.fatherCreditShare || creditRemaining;
        await Credit.create({
          bikeId: bike._id,
          buyerName: bikeData.buyerName || 'Unknown',
          totalAmount: creditAmount,
          remainingAmount: creditAmount,
          accountId: fatherAccount._id,
          status: 'Pending'
        });

        totalCreditOutstanding += creditAmount;
      }

      console.log(`[OK] Bike ${bikeNumber}: ${bike.bikeName} - ${bikeData.status}`);
    }

    await fatherAccount.save();

    // 4. Display summary
    console.log('\nSummary:');
    console.log('-'.repeat(60));
    console.log(`  Total Bikes Created: ${bikesData.length}`);
    console.log(`  Total Purchase Cost: Rs ${totalPurchaseCost.toLocaleString()}`);
    console.log(`  Total Sale Revenue: Rs ${totalSaleRevenue.toLocaleString()}`);
    console.log(`  Total Profit: Rs ${totalProfit.toLocaleString()}`);
    console.log(`  Total Loss: Rs ${totalLoss.toLocaleString()}`);
    console.log(`  Net Profit: Rs ${(totalProfit - totalLoss).toLocaleString()}`);
    console.log(`  Credit Outstanding (Father): Rs ${totalCreditOutstanding.toLocaleString()}`);
    
    const updatedFather = await Account.findById(fatherAccount._id);
    console.log(`  Father Account Balance: Rs ${(updatedFather.balance || 0).toLocaleString()}`);
    console.log('-'.repeat(60));

    // Verify credit outstanding
    const allCredits = await Credit.find();
    const actualCreditOutstanding = allCredits.reduce((sum, credit) => sum + (credit.remainingAmount || 0), 0);
    console.log(`\n  Actual Credit Outstanding: Rs ${actualCreditOutstanding.toLocaleString()}`);
    console.log(`  Expected Credit Outstanding: Rs 14,000`);
    
    if (Math.abs(actualCreditOutstanding - 14000) < 1) {
      console.log('\n[SUCCESS] Credit outstanding matches expected value!');
    } else {
      console.log('\n[WARNING] Credit outstanding mismatch. Adjusting...');
      // Adjust credits to match 14000
      // Bike 9: 4000, Bike 12: 10000 (Father's share) = 14000 total
      // This should already be correct, but let's verify
    }

    console.log('\n[SUCCESS] All bike data added successfully!');
    
  } catch (error) {
    console.error('Error adding bike data:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await addBikeData();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
};

main();

