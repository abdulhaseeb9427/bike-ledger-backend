import express from 'express';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import { updateAccountBalance } from '../utils/accountBalance.js';
// import { protect } from '../middleware/auth.js';

const router = express.Router();

// Create new account
router.post('/', async (req, res) => {
  try {
    const { name, balance } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ 
        success: false, 
        message: 'Account name is required' 
      });
    }

    // Check if account with same name already exists
    const existingAccount = await Account.findOne({ name: name.trim() });
    if (existingAccount) {
      return res.status(400).json({ 
        success: false, 
        message: 'Account with this name already exists' 
      });
    }

    const account = await Account.create({
      name: name.trim(),
      balance: balance || 0
    });

    res.status(201).json({ success: true, account });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ 
        success: false, 
        message: 'Account with this name already exists' 
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// Initialize accounts (run once)
router.post('/initialize', async (req, res) => {
  try {
    await Account.initializeAccounts();
    const accounts = await Account.find();
    res.json({ success: true, accounts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all accounts
router.get('/', async (req, res) => {
  try {
    const accounts = await Account.find().populate('transactions');
    res.json({ success: true, accounts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single account
router.get('/:id', async (req, res) => {
  try {
    const account = await Account.findById(req.params.id)
      .populate('transactions');
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    res.json({ success: true, account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Cash In
router.post('/:id/cash-in', async (req, res) => {
  try {
    const { amount, description, personName, date } = req.body;
    const account = await Account.findById(req.params.id);
    
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    // Create transaction
    const transaction = await Transaction.create({
      accountId: account._id,
      type: 'Cash In',
      amount,
      description,
      personName,
      date: date || new Date()
    });

    // Update balance
    await updateAccountBalance(account._id, amount, 'add');

    // Update account transactions
    account.transactions.push(transaction._id);
    await account.save();

    res.status(201).json({ success: true, transaction, account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Cash Out
router.post('/:id/cash-out', async (req, res) => {
  try {
    const { amount, description, personName, date } = req.body;
    const account = await Account.findById(req.params.id);
    
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    if (account.balance < amount) {
      return res.status(400).json({ 
        success: false, 
        message: 'Insufficient balance' 
      });
    }

    // Create transaction
    const transaction = await Transaction.create({
      accountId: account._id,
      type: 'Cash Out',
      amount,
      description,
      personName,
      date: date || new Date()
    });

    // Update balance
    await updateAccountBalance(account._id, amount, 'subtract');

    // Update account transactions
    account.transactions.push(transaction._id);
    await account.save();

    res.status(201).json({ success: true, transaction, account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Transfer between accounts
router.post('/transfer', async (req, res) => {
  try {
    const { fromAccountId, toAccountId, amount, description, date, transferType } = req.body;

    const fromAccount = await Account.findById(fromAccountId);
    const toAccount = await Account.findById(toAccountId);

    if (!fromAccount || !toAccount) {
      return res.status(404).json({ 
        success: false, 
        message: 'Account not found' 
      });
    }

    if (fromAccount.balance < amount) {
      return res.status(400).json({ 
        success: false, 
        message: 'Insufficient balance' 
      });
    }

    const transactionDate = date || new Date();
    
    // Determine transfer type, default to 'Transfer' if not specified
    const type = transferType || 'Transfer';
    
    // Validate transfer type
    const validTypes = ['Transfer', 'Transfer Loan', 'Transfer Other'];
    const finalType = validTypes.includes(type) ? type : 'Transfer';

    // Create transactions
    const fromTransaction = await Transaction.create({
      accountId: fromAccountId,
      type: finalType,
      amount,
      description: description || `Transfer to ${toAccount.name}`,
      relatedAccountId: toAccountId,
      date: transactionDate
    });

    const toTransaction = await Transaction.create({
      accountId: toAccountId,
      type: finalType,
      amount,
      description: description || `Transfer from ${fromAccount.name}`,
      relatedAccountId: fromAccountId,
      date: transactionDate
    });

    // Update balances
    await updateAccountBalance(fromAccountId, amount, 'subtract');
    await updateAccountBalance(toAccountId, amount, 'add');

    // Update account transactions
    fromAccount.transactions.push(fromTransaction._id);
    toAccount.transactions.push(toTransaction._id);
    await fromAccount.save();
    await toAccount.save();

    res.status(201).json({ 
      success: true, 
      fromTransaction, 
      toTransaction,
      fromAccount,
      toAccount
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get account ledger
router.get('/:id/ledger', async (req, res) => {
  try {
    const { startDate, endDate, type, search } = req.query;
    const query = { accountId: req.params.id };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    if (type) {
      query.type = type;
    }

    if (search) {
      query.$or = [
        { description: { $regex: search, $options: 'i' } },
        { personName: { $regex: search, $options: 'i' } }
      ];
    }

    const transactions = await Transaction.find(query)
      .populate('relatedAccountId', 'name')
      .populate('relatedBikeId', 'bikeName')
      .sort({ date: -1 });

    res.json({ success: true, transactions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update account balance directly (for initial setup or corrections)
router.put('/:id/balance', async (req, res) => {
  try {
    const { balance } = req.body;
    const account = await Account.findById(req.params.id);
    
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    if (typeof balance !== 'number') {
      return res.status(400).json({ 
        success: false, 
        message: 'Balance must be a number' 
      });
    }

    account.balance = balance;
    await account.save();

    res.json({ success: true, account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Bulk update account balances
router.post('/update-balances', async (req, res) => {
  try {
    const { balances } = req.body; // { "Father": 82260, "Haseeb": -12700, "Bakr": -43920, "Mushtaq": -7600 }
    
    if (!balances || typeof balances !== 'object') {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide balances object' 
      });
    }

    const updatedAccounts = [];
    
    for (const [name, balance] of Object.entries(balances)) {
      const account = await Account.findOne({ name });
      if (account) {
        account.balance = balance;
        await account.save();
        updatedAccounts.push(account);
      }
    }

    res.json({ success: true, accounts: updatedAccounts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

