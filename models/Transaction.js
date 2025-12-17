import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  accountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: true
  },
  type: {
    type: String,
    enum: ['Cash In', 'Cash Out', 'Transfer', 'Transfer Loan', 'Transfer Other', 'Bank Entry', 'Online Payment', 'Credit Payment'],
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
  relatedAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account'
  },
  relatedBikeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bike'
  },
  relatedCreditId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Credit'
  },
  bankEntryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BankEntry'
  },
  personName: {
    type: String,
    trim: true
  },
  date: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

export default mongoose.model('Transaction', transactionSchema);

