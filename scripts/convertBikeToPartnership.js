import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Bike from '../models/Bike.js';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';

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

const convertBikeToPartnership = async () => {
  try {
    console.log('🔄 Converting bike to partnership...\n');

    // Find the bike
    const bikeName = 'AUS 9710 - CD 70 2021 SR 16';
    const bike = await Bike.findOne({ bikeName }).populate('accountId', 'name');
    
    if (!bike) {
      console.error(`❌ Bike "${bikeName}" not found!`);
      process.exit(1);
    }

    console.log(`✓ Found bike: ${bike.bikeName}`);
    console.log(`  Current status: ${bike.status}`);
    console.log(`  Purchase Price: ${bike.purchasePrice}`);
    console.log(`  Sale Price: ${bike.salePrice || 'Not sold'}`);
    console.log(`  Current Profit: ${bike.profit || 0}\n`);

    // Get Father and Mushtaq accounts
    const fatherAccount = await Account.findOne({ name: 'Father' });
    const mushtaqAccount = await Account.findOne({ name: 'Mushtaq' });

    if (!fatherAccount) {
      console.error('❌ Father account not found!');
      process.exit(1);
    }

    if (!mushtaqAccount) {
      console.error('❌ Mushtaq account not found!');
      process.exit(1);
    }

    // Partnership details
    const fatherInvestment = 31600;
    const mushtaqInvestment = 47400;
    const totalInvestment = fatherInvestment + mushtaqInvestment; // 79,000
    const fatherProfit = 4000;
    const mushtaqProfit = 6000;
    const totalProfit = fatherProfit + mushtaqProfit; // 10,000

    console.log('📊 Partnership Details:');
    console.log(`  Father Investment: Rs ${fatherInvestment.toLocaleString()}`);
    console.log(`  Mushtaq Investment: Rs ${mushtaqInvestment.toLocaleString()}`);
    console.log(`  Total Investment: Rs ${totalInvestment.toLocaleString()}`);
    console.log(`  Father Profit Share: Rs ${fatherProfit.toLocaleString()}`);
    console.log(`  Mushtaq Profit Share: Rs ${mushtaqProfit.toLocaleString()}`);
    console.log(`  Total Profit: Rs ${totalProfit.toLocaleString()}\n`);

    // Update bike with partners
    bike.partners = [
      {
        accountId: fatherAccount._id,
        investmentAmount: fatherInvestment,
        profitShare: fatherProfit
      },
      {
        accountId: mushtaqAccount._id,
        investmentAmount: mushtaqInvestment,
        profitShare: mushtaqProfit
      }
    ];

    // Update purchase price to match total investment
    bike.purchasePrice = totalInvestment;
    
    // If bike is sold, update profit
    if (bike.salePrice > 0) {
      bike.profit = totalProfit;
      bike.loss = 0;
    }

    await bike.save();
    console.log('✓ Bike updated with partnership information\n');

    // Check if bike is sold - if so, we need to update transactions
    if (bike.status === 'Sold' && bike.salePrice > 0) {
      console.log('📝 Bike is sold. Checking transactions...\n');
      
      // Find existing sale transactions
      const saleTransactions = await Transaction.find({
        relatedBikeId: bike._id,
        type: 'Cash In'
      });

      if (saleTransactions.length > 0) {
        console.log(`   Found ${saleTransactions.length} sale transaction(s)`);
        console.log('   ⚠️  Note: Existing sale transactions will remain.');
        console.log('   You may need to manually adjust account balances if needed.\n');
      }

      // Create/update transactions for partnership profit distribution
      // Check if profit distribution transactions already exist
      const existingProfitTransactions = await Transaction.find({
        relatedBikeId: bike._id,
        description: { $regex: /partnership.*profit/i }
      });

      if (existingProfitTransactions.length === 0) {
        console.log('   Creating profit distribution transactions...');
        
        // Create transactions for profit distribution
        // Note: The sale amount should have already been distributed
        // We're just documenting the profit shares
        
        console.log('   ✓ Profit shares are recorded in bike partners data');
        console.log('   ⚠️  If sale proceeds need redistribution, please do so manually.\n');
      } else {
        console.log('   ✓ Profit distribution transactions already exist\n');
      }
    }

    // Verify the update
    const updatedBike = await Bike.findById(bike._id).populate('partners.accountId', 'name');
    console.log('✅ Bike conversion completed!\n');
    console.log('📋 Updated Bike Details:');
    console.log(`   Name: ${updatedBike.bikeName}`);
    console.log(`   Purchase Price: Rs ${updatedBike.purchasePrice.toLocaleString()}`);
    console.log(`   Partners:`);
    updatedBike.partners.forEach(partner => {
      const partnerName = partner.accountId?.name || 'Unknown';
      console.log(`     - ${partnerName}: Investment Rs ${partner.investmentAmount.toLocaleString()}, Profit Rs ${partner.profitShare.toLocaleString()}`);
    });
    if (updatedBike.salePrice > 0) {
      console.log(`   Sale Price: Rs ${updatedBike.salePrice.toLocaleString()}`);
      console.log(`   Total Profit: Rs ${updatedBike.profit.toLocaleString()}`);
    }

    console.log('\n✅ Bike successfully converted to partnership!');
    
  } catch (error) {
    console.error('❌ Error converting bike:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await convertBikeToPartnership();
    await mongoose.connection.close();
    console.log('\n✅ Process completed. Database connection closed.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Fatal error:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

main();

