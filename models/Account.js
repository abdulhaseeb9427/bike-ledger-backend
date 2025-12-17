import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true
  },
  balance: {
    type: Number,
    default: 0,
    required: true
  },
  transactions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction'
  }]
}, {
  timestamps: true
});

// Initialize accounts if they don't exist
accountSchema.statics.initializeAccounts = async function() {
  const accounts = ['Haseeb', 'Father', 'Bakr', 'Mushtaq', 'Committee'];
  for (const name of accounts) {
    await this.findOneAndUpdate(
      { name },
      { name, balance: 0 },
      { upsert: true, new: true }
    );
  }
};

export default mongoose.model('Account', accountSchema);

