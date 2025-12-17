import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';

// Update account balance
export const updateAccountBalance = async (accountId, amount, operation = 'add') => {
  try {
    const account = await Account.findById(accountId);
    if (!account) {
      throw new Error('Account not found');
    }

    if (operation === 'add') {
      account.balance += amount;
    } else if (operation === 'subtract') {
      account.balance -= amount;
    } else if (operation === 'set') {
      account.balance = amount;
    }

    await account.save();
    return account;
  } catch (error) {
    throw new Error('Failed to update account balance: ' + error.message);
  }
};

// Recalculate account balance from all transactions
export const recalculateAccountBalance = async (accountId) => {
  try {
    const transactions = await Transaction.find({ accountId });
    let balance = 0;

    for (const transaction of transactions) {
      if (transaction.type === 'Cash In' || transaction.type === 'Online Payment' || 
          transaction.type === 'Credit Payment' || transaction.type === 'Bank Entry') {
        balance += transaction.amount;
      } else if (transaction.type === 'Cash Out' || transaction.type === 'Withdrawal') {
        balance -= transaction.amount;
      } else if (transaction.type === 'Transfer' || transaction.type === 'Transfer Loan' || 
                 transaction.type === 'Transfer Other') {
        // Transfer out reduces balance
        balance -= transaction.amount;
      }
    }

    const account = await Account.findById(accountId);
    if (account) {
      account.balance = balance;
      await account.save();
    }

    return balance;
  } catch (error) {
    throw new Error('Failed to recalculate balance: ' + error.message);
  }
};

