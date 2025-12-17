import express from 'express';
import Credit from '../models/Credit.js';
import Bike from '../models/Bike.js';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import { updateAccountBalance } from '../utils/accountBalance.js';
// import { protect } from '../middleware/auth.js';

const router = express.Router();

// Get all credits
router.get('/', async (req, res) => {
  try {
    const { status, search } = req.query;
    const query = {};

    if (status) {
      query.status = status;
    }

    if (search) {
      query.buyerName = { $regex: search, $options: 'i' };
    }

    const credits = await Credit.find(query)
      .populate('bikeId')
      .populate('accountId', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, credits });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single credit
router.get('/:id', async (req, res) => {
  try {
    const credit = await Credit.findById(req.params.id)
      .populate('bikeId')
      .populate('accountId', 'name')
      .populate('payments.accountId', 'name');

    if (!credit) {
      return res.status(404).json({ success: false, message: 'Credit not found' });
    }

    res.json({ success: true, credit });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create credit
router.post('/', async (req, res) => {
  try {
    const { bikeId, buyerName, totalAmount, dueDate, accountId } = req.body;

    if (!bikeId || !buyerName || !totalAmount) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide bike ID, buyer name, and total amount' 
      });
    }

    const bike = await Bike.findById(bikeId);
    if (!bike) {
      return res.status(404).json({ success: false, message: 'Bike not found' });
    }

    const credit = await Credit.create({
      bikeId,
      buyerName,
      totalAmount,
      remainingAmount: totalAmount,
      dueDate,
      accountId: accountId || bike.accountId
    });

    // Update bike status
    bike.status = 'On Credit';
    await bike.save();

    res.status(201).json({ success: true, credit });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add payment to credit
router.post('/:id/payment', async (req, res) => {
  try {
    const { amount, accountId, notes, paymentDate } = req.body;
    
    const credit = await Credit.findById(req.params.id);
    if (!credit) {
      return res.status(404).json({ success: false, message: 'Credit not found' });
    }

    if (amount > credit.remainingAmount) {
      return res.status(400).json({ 
        success: false, 
        message: 'Payment amount exceeds remaining amount' 
      });
    }

    // Add payment
    credit.payments.push({
      amount,
      accountId,
      notes,
      paymentDate: paymentDate || new Date()
    });

    // Update remaining amount
    credit.remainingAmount -= amount;
    await credit.save();

    // Create transaction if account is provided
    if (accountId) {
      const account = await Account.findById(accountId);
      if (account) {
        const transaction = await Transaction.create({
          accountId,
          type: 'Credit Payment',
          amount,
          description: `Credit payment from ${credit.buyerName}`,
          relatedCreditId: credit._id,
          relatedBikeId: credit.bikeId,
          personName: credit.buyerName,
          date: paymentDate || new Date()
        });

        await updateAccountBalance(accountId, amount, 'add');
        account.transactions.push(transaction._id);
        await account.save();
      }
    }

    // Update bike status if fully paid
    if (credit.remainingAmount === 0) {
      const bike = await Bike.findById(credit.bikeId);
      if (bike) {
        bike.status = 'Sold';
        await bike.save();
      }
    }

    res.json({ success: true, credit });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update credit
router.put('/:id', async (req, res) => {
  try {
    const credit = await Credit.findById(req.params.id);
    if (!credit) {
      return res.status(404).json({ success: false, message: 'Credit not found' });
    }

    const updateData = { ...req.body };
    
    // Recalculate remainingAmount if totalAmount or payments changed
    if (updateData.totalAmount !== undefined || updateData.payments !== undefined) {
      const totalAmount = updateData.totalAmount !== undefined ? updateData.totalAmount : credit.totalAmount;
      const payments = updateData.payments !== undefined ? updateData.payments : credit.payments;
      const totalPaid = payments.reduce((sum, payment) => sum + (payment.amount || 0), 0);
      updateData.remainingAmount = totalAmount - totalPaid;
      
      // Update bike status based on remaining amount
      if (updateData.remainingAmount === 0) {
        const bike = await Bike.findById(credit.bikeId);
        if (bike) {
          bike.status = 'Sold';
          await bike.save();
        }
      } else if (updateData.remainingAmount > 0 && credit.remainingAmount === 0) {
        // If credit was fully paid but now has remaining, set status back to On Credit
        const bike = await Bike.findById(credit.bikeId);
        if (bike) {
          bike.status = 'On Credit';
          await bike.save();
        }
      }
    }

    const updatedCredit = await Credit.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    )
      .populate('bikeId')
      .populate('accountId', 'name');

    res.json({ success: true, credit: updatedCredit });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete credit
router.delete('/:id', async (req, res) => {
  try {
    const credit = await Credit.findById(req.params.id);
    if (!credit) {
      return res.status(404).json({ success: false, message: 'Credit not found' });
    }

    await Credit.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Credit deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get credit statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const credits = await Credit.find();
    let totalOutstanding = 0;
    let totalReceived = 0;

    credits.forEach(credit => {
      totalOutstanding += credit.remainingAmount;
      totalReceived += credit.totalAmount - credit.remainingAmount;
    });

    res.json({
      success: true,
      stats: {
        totalCredits: credits.length,
        totalOutstanding,
        totalReceived,
        pendingCredits: credits.filter(c => c.status === 'Pending').length,
        partiallyPaidCredits: credits.filter(c => c.status === 'Partially Paid').length,
        paidCredits: credits.filter(c => c.status === 'Paid').length
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

