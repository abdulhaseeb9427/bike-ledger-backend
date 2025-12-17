import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import all models
import Account from '../models/Account.js';
import Bike from '../models/Bike.js';
import Credit from '../models/Credit.js';
import Transaction from '../models/Transaction.js';
import BankEntry from '../models/BankEntry.js';
import User from '../models/User.js';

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

const backupDatabase = async () => {
  try {
    console.log('🔄 Starting database backup...\n');

    // Create backup directory with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0] + '_' + 
                      new Date().toTimeString().split(' ')[0].replace(/:/g, '-');
    const backupDir = path.join(__dirname, '..', '..', 'backups', `backup_${timestamp}`);
    
    // Create backups directory if it doesn't exist
    const backupsDir = path.join(__dirname, '..', '..', 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }

    // Create timestamped backup directory
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    console.log(`📁 Backup directory: ${backupDir}\n`);

    // Backup all collections
    const collections = [
      { name: 'accounts', model: Account },
      { name: 'bikes', model: Bike },
      { name: 'credits', model: Credit },
      { name: 'transactions', model: Transaction },
      { name: 'bankentries', model: BankEntry },
      { name: 'users', model: User },
    ];

    const backupSummary = {
      timestamp: new Date().toISOString(),
      collections: {},
      totalRecords: 0
    };

    for (const collection of collections) {
      try {
        console.log(`📦 Backing up ${collection.name}...`);
        const data = await collection.model.find({}).lean();
        const count = data.length;
        
        if (count > 0) {
          const filePath = path.join(backupDir, `${collection.name}.json`);
          fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
          backupSummary.collections[collection.name] = count;
          backupSummary.totalRecords += count;
          console.log(`   ✓ ${collection.name}: ${count} records backed up`);
        } else {
          console.log(`   ⚠ ${collection.name}: No records found`);
          backupSummary.collections[collection.name] = 0;
        }
      } catch (error) {
        console.error(`   ✗ Error backing up ${collection.name}:`, error.message);
        backupSummary.collections[collection.name] = { error: error.message };
      }
    }

    // Save backup summary
    const summaryPath = path.join(backupDir, 'backup_summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(backupSummary, null, 2), 'utf8');

    console.log('\n✅ Database backup completed successfully!');
    console.log(`\n📊 Backup Summary:`);
    console.log(`   Total Records: ${backupSummary.totalRecords}`);
    console.log(`   Backup Location: ${backupDir}`);
    console.log(`   Collections:`);
    Object.entries(backupSummary.collections).forEach(([name, count]) => {
      if (typeof count === 'number') {
        console.log(`     - ${name}: ${count} records`);
      }
    });

    console.log(`\n💾 Backup files:`);
    const files = fs.readdirSync(backupDir);
    files.forEach(file => {
      const filePath = path.join(backupDir, file);
      const stats = fs.statSync(filePath);
      const sizeInKB = (stats.size / 1024).toFixed(2);
      console.log(`     - ${file} (${sizeInKB} KB)`);
    });

    console.log(`\n✅ All data has been safely backed up to: ${backupDir}`);
    console.log(`\n⚠️  IMPORTANT: Keep this backup safe before making any changes!`);
    
    return backupDir;
  } catch (error) {
    console.error('❌ Error creating backup:', error);
    throw error;
  }
};

const main = async () => {
  try {
    await connectDB();
    const backupPath = await backupDatabase();
    await mongoose.connection.close();
    console.log('\n✅ Backup process completed. Database connection closed.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Fatal error:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

main();

