import express from 'express';
import BankEntry from '../models/BankEntry.js';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import { updateAccountBalance } from '../utils/accountBalance.js';
// import { protect } from '../middleware/auth.js';

const router = express.Router();

// Get all bank entries
router.get('/', async (req, res) => {
  try {
    const { accountId, type, startDate, endDate, search } = req.query;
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
        { personName: { $regex: search, $options: 'i' } },
        { bankName: { $regex: search, $options: 'i' } },
        { transactionId: { $regex: search, $options: 'i' } }
      ];
    }

    const bankEntries = await BankEntry.find(query)
      .populate('accountId', 'name')
      .populate('relatedBikeId', 'bikeName')
      .sort({ date: -1 });

    res.json({ success: true, bankEntries });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single bank entry
router.get('/:id', async (req, res) => {
  try {
    const bankEntry = await BankEntry.findById(req.params.id)
      .populate('accountId', 'name')
      .populate('relatedBikeId', 'bikeName');

    if (!bankEntry) {
      return res.status(404).json({ success: false, message: 'Bank entry not found' });
    }

    res.json({ success: true, bankEntry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create bank entry
router.post('/', async (req, res) => {
  try {
    const {
      accountId,
      type,
      amount,
      description,
      personName,
      bankName,
      transactionId,
      date,
      relatedBikeId
    } = req.body;

    if (!accountId || !type || !amount) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide account ID, type, and amount' 
      });
    }

    const account = await Account.findById(accountId);
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    const bankEntry = await BankEntry.create({
      accountId,
      type,
      amount,
      description: description || '',
      personName,
      bankName,
      transactionId,
      date: date || new Date(),
      relatedBikeId
    });

    // Create transaction
    const transaction = await Transaction.create({
      accountId,
      type: 'Bank Entry',
      amount,
      description: description || `${type} - ${bankName || ''}`,
      personName,
      bankEntryId: bankEntry._id,
      relatedBikeId,
      date: date || new Date()
    });

    // Update account balance
    if (type === 'Deposit' || type === 'Online Received' || type === 'Customer Payment') {
      await updateAccountBalance(accountId, amount, 'add');
    } else if (type === 'Withdrawal') {
      await updateAccountBalance(accountId, amount, 'subtract');
    }

    // Update account transactions
    account.transactions.push(transaction._id);
    await account.save();

    res.status(201).json({ success: true, bankEntry, transaction });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update bank entry
router.put('/:id', async (req, res) => {
  try {
    const bankEntry = await BankEntry.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate('accountId', 'name')
      .populate('relatedBikeId', 'bikeName');

    if (!bankEntry) {
      return res.status(404).json({ success: false, message: 'Bank entry not found' });
    }

    res.json({ success: true, bankEntry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete bank entry
router.delete('/:id', async (req, res) => {
  try {
    const bankEntry = await BankEntry.findById(req.params.id);
    if (!bankEntry) {
      return res.status(404).json({ success: false, message: 'Bank entry not found' });
    }

    await BankEntry.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Bank entry deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

