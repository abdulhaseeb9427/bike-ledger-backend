import mongoose from 'mongoose';

const creditSchema = new mongoose.Schema({
  bikeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bike',
    required: true
  },
  buyerName: {
    type: String,
    required: true,
    trim: true
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  remainingAmount: {
    type: Number,
    required: true,
    min: 0
  },
  dueDate: {
    type: Date
  },
  status: {
    type: String,
    enum: ['Pending', 'Partially Paid', 'Paid'],
    default: 'Pending'
  },
  payments: [{
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    paymentDate: {
      type: Date,
      default: Date.now
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account'
    },
    notes: String
  }],
  accountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account'
  }
}, {
  timestamps: true
});

// Update status based on remaining amount
creditSchema.pre('save', function(next) {
  if (this.remainingAmount === 0) {
    this.status = 'Paid';
  } else if (this.remainingAmount < this.totalAmount) {
    this.status = 'Partially Paid';
  } else {
    this.status = 'Pending';
  }
  next();
});

export default mongoose.model('Credit', creditSchema);

