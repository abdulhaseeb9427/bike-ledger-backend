import express from 'express';
import Transaction from '../models/Transaction.js';
// import { protect } from '../middleware/auth.js';

const router = express.Router();

// Get all transactions
router.get('/', async (req, res) => {
  try {
    const { accountId, type, startDate, endDate, search, limit } = req.query;
    const query = {};

    if (accountId) {
      query.accountId = accountId;
    }

    if (type) {
      query.type = type;
    }

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    if (search) {
      query.$or = [
        { description: { $regex: search, $options: 'i' } },
        { personName: { $regex: search, $options: 'i' } }
      ];
    }

    const limitNum = limit ? parseInt(limit) : 100;
    const transactions = await Transaction.find(query)
      .populate('accountId', 'name')
      .populate('relatedAccountId', 'name')
      .populate('relatedBikeId', 'bikeName')
      .populate('relatedCreditId')
      .sort({ date: -1 })
      .limit(limitNum);

    res.json({ success: true, transactions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single transaction
router.get('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
      .populate('accountId', 'name')
      .populate('relatedAccountId', 'name')
      .populate('relatedBikeId')
      .populate('relatedCreditId');

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    res.json({ success: true, transaction });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete transaction
router.delete('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    await Transaction.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Transaction deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

