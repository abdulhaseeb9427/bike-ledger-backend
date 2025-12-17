import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Bike from './models/Bike.js';

dotenv.config();

const fixChinaBike = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bike-ledger');
    console.log('MongoDB Connected\n');

    // Find the China bike
    const chinaBike = await Bike.findOne({ bikeName: /China bike/i });
    
    if (!chinaBike) {
      console.log('China bike not found');
      await mongoose.connection.close();
      process.exit(0);
    }

    console.log('Found China bike:');
    console.log(`  Current salePrice: ${chinaBike.salePrice}`);
    console.log(`  Current profit: ${chinaBike.profit}`);
    console.log(`  Status: ${chinaBike.status}\n`);

    // Remove salePrice to prevent profit calculation
    // The outstanding amount is tracked separately in the credit entry
    chinaBike.salePrice = 0;
    chinaBike.buyerName = ''; // Clear buyer name since salePrice is removed
    chinaBike.profit = 0; // Explicitly set profit to 0 since payment not received
    chinaBike.loss = 0;
    
    await chinaBike.save();

    // Verify the fix
    const updated = await Bike.findById(chinaBike._id);
    console.log('Updated China bike:');
    console.log(`  salePrice: ${updated.salePrice}`);
    console.log(`  profit: ${updated.profit}`);
    console.log(`  Status: ${updated.status}`);
    console.log('\n✅ Fixed! China bike no longer shows profit (only outstanding credit)');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

fixChinaBike();

