import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Bike from '../models/Bike.js';
import Account from '../models/Account.js';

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

const updateBikeProfit = async () => {
  try {
    console.log('🔄 Updating bike profit...\n');

    // Find the bike
    const bikeName = 'LEL-12-5609 - CD 70 2012 SR 10';
    const bike = await Bike.findOne({ bikeName }).populate('partners.accountId', 'name');
    
    if (!bike) {
      console.error(`❌ Bike "${bikeName}" not found!`);
      process.exit(1);
    }

    console.log(`✓ Found bike: ${bike.bikeName}`);
    console.log(`  Current status: ${bike.status}`);
    console.log(`  Purchase Price: ${bike.purchasePrice}`);
    console.log(`  Sale Price: ${bike.salePrice || 'Not sold'}`);
    console.log(`  Current Total Profit: ${bike.profit || 0}`);
    
    if (bike.partners && bike.partners.length > 0) {
      console.log(`  Current Partners:`);
      bike.partners.forEach((partner, idx) => {
        const partnerName = partner.accountId?.name || 'Unknown';
        console.log(`    ${idx + 1}. ${partnerName}: Investment ${partner.investmentAmount}, Profit Share ${partner.profitShare}`);
      });
    }
    console.log('');

    // Update profit shares
    const fatherProfit = 8000;
    const mushtaqProfit = 8000;
    const totalProfit = 16000;

    console.log('📊 Updating Profit Shares:');
    console.log(`  Father Profit Share: Rs ${fatherProfit.toLocaleString()}`);
    console.log(`  Mushtaq Profit Share: Rs ${mushtaqProfit.toLocaleString()}`);
    console.log(`  Total Profit: Rs ${totalProfit.toLocaleString()}\n`);

    // Update partners' profit shares
    if (bike.partners && bike.partners.length > 0) {
      bike.partners.forEach(partner => {
        const partnerName = partner.accountId?.name || '';
        if (partnerName.toLowerCase().includes('father')) {
          partner.profitShare = fatherProfit;
          console.log(`✓ Updated Father's profit share to ${fatherProfit}`);
        } else if (partnerName.toLowerCase().includes('mushtaq')) {
          partner.profitShare = mushtaqProfit;
          console.log(`✓ Updated Mushtaq's profit share to ${mushtaqProfit}`);
        }
      });
    } else {
      console.error('❌ Bike does not have partners!');
      process.exit(1);
    }

    // Update total profit
    bike.profit = totalProfit;
    bike.loss = 0;
    console.log(`✓ Updated total profit to ${totalProfit}\n`);

    await bike.save();

    // Verify the update
    const updatedBike = await Bike.findById(bike._id).populate('partners.accountId', 'name');
    console.log('✅ Bike profit updated successfully!\n');
    console.log('📋 Updated Bike Details:');
    console.log(`   Name: ${updatedBike.bikeName}`);
    console.log(`   Total Profit: Rs ${updatedBike.profit.toLocaleString()}`);
    console.log(`   Partners:`);
    updatedBike.partners.forEach(partner => {
      const partnerName = partner.accountId?.name || 'Unknown';
      console.log(`     - ${partnerName}: Investment Rs ${partner.investmentAmount.toLocaleString()}, Profit Share Rs ${partner.profitShare.toLocaleString()}`);
    });

    console.log('\n✅ Profit shares successfully updated!');
    
  } catch (error) {
    console.error('❌ Error updating bike profit:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    await updateBikeProfit();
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

