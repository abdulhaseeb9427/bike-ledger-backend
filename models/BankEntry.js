import mongoose from 'mongoose';

const bankEntrySchema = new mongoose.Schema({
  accountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: true
  },
  type: {
    type: String,
    enum: ['Deposit', 'Withdrawal', 'Online Received', 'Customer Payment'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  personName: {
    type: String,
    trim: true
  },
  bankName: {
    type: String,
    trim: true
  },
  transactionId: {
    type: String,
    trim: true
  },
  date: {
    type: Date,
    default: Date.now
  },
  relatedBikeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bike'
  }
}, {
  timestamps: true
});

export default mongoose.model('BankEntry', bankEntrySchema);

