import mongoose from 'mongoose';

const bikeSchema = new mongoose.Schema({
  bikeName: {
    type: String,
    required: true,
    trim: true
  },
  purchasePrice: {
    type: Number,
    required: true,
    min: 0
  },
  purchaseDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  sellerName: {
    type: String,
    required: true,
    trim: true
  },
  salePrice: {
    type: Number,
    default: 0,
    min: 0
  },
  buyerName: {
    type: String,
    trim: true,
    default: ''
  },
  profit: {
    type: Number,
    default: 0
  },
  loss: {
    type: Number,
    default: 0
  },
  extraExpenses: {
    type: Number,
    default: 0,
    min: 0
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  },
  images: [{
    url: String,
    publicId: String,
    filename: String
  }],
  status: {
    type: String,
    enum: ['Available', 'Sold', 'On Credit', 'Returned'],
    default: 'Available'
  },
  saleDate: {
    type: Date
  },
  accountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account'
  },
  partners: [{
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true
    },
    investmentAmount: {
      type: Number,
      required: true,
      min: 0
    },
    profitShare: {
      type: Number,
      default: 0
    }
  }]
}, {
  timestamps: true
});

// Calculate profit/loss before saving
bikeSchema.pre('save', function(next) {
  if (this.salePrice > 0) {
    const totalCost = this.purchasePrice + (this.extraExpenses || 0);
    const netAmount = this.salePrice - totalCost;
    
    if (netAmount >= 0) {
      this.profit = netAmount;
      this.loss = 0;
    } else {
      this.profit = 0;
      this.loss = Math.abs(netAmount);
    }
  }
  next();
});

export default mongoose.model('Bike', bikeSchema);

