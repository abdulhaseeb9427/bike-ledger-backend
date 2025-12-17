import express from 'express';
import Bike from '../models/Bike.js';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import Credit from '../models/Credit.js';
import { updateAccountBalance } from '../utils/accountBalance.js';
// import { protect } from '../middleware/auth.js';

const router = express.Router();

// Get all bikes
router.get('/', async (req, res) => {
  try {
    const { status, search, startDate, endDate } = req.query;
    const query = {};

    if (status) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { bikeName: { $regex: search, $options: 'i' } },
        { sellerName: { $regex: search, $options: 'i' } },
        { buyerName: { $regex: search, $options: 'i' } }
      ];
    }

    if (startDate || endDate) {
      query.purchaseDate = {};
      if (startDate) query.purchaseDate.$gte = new Date(startDate);
      if (endDate) query.purchaseDate.$lte = new Date(endDate);
    }

    const bikes = await Bike.find(query)
      .populate('accountId', 'name')
      .populate('partners.accountId', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, bikes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single bike
router.get('/:id', async (req, res) => {
  try {
    const bike = await Bike.findById(req.params.id)
      .populate('accountId', 'name')
      .populate('partners.accountId', 'name');
    
    if (!bike) {
      return res.status(404).json({ success: false, message: 'Bike not found' });
    }

    res.json({ success: true, bike });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create bike
router.post('/', async (req, res) => {
  try {
    const {
      bikeName,
      purchasePrice,
      purchaseDate,
      sellerName,
      extraExpenses,
      notes,
      accountId,
      images,
      partners
    } = req.body;

    if (!bikeName || !purchasePrice || !sellerName) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide bike name, purchase price, and seller name' 
      });
    }

    // Calculate profit/loss if salePrice is provided at creation
    let profit = 0;
    let loss = 0;
    let status = 'Available';
    const salePrice = req.body.salePrice || 0;
    
    if (salePrice > 0) {
      const totalCost = purchasePrice + (extraExpenses || 0);
      const netAmount = salePrice - totalCost;
      if (netAmount >= 0) {
        profit = netAmount;
        loss = 0;
      } else {
        profit = 0;
        loss = Math.abs(netAmount);
      }
      status = req.body.status || 'Sold';
    }

    // Calculate partnership profit shares if partners exist and profit > 0
    let partnersWithProfit = partners || [];
    if (partnersWithProfit.length > 0 && profit > 0) {
      const totalInvestment = partnersWithProfit.reduce((sum, p) => sum + (p.investmentAmount || 0), 0);
      if (totalInvestment > 0) {
        partnersWithProfit = partnersWithProfit.map(partner => ({
          ...partner,
          profitShare: (partner.investmentAmount / totalInvestment) * profit
        }));
      }
    }

    const bike = await Bike.create({
      bikeName,
      purchasePrice,
      purchaseDate: purchaseDate || new Date(),
      sellerName,
      extraExpenses: extraExpenses || 0,
      notes: notes || '',
      accountId: accountId && accountId.trim() !== '' ? accountId : null,
      images: images || [],
      partners: partnersWithProfit,
      status,
      salePrice,
      buyerName: req.body.buyerName || '',
      saleDate: req.body.saleDate || null,
      profit,
      loss
    });

    // Handle partners - create transactions for each partner's investment
    if (partnersWithProfit && partnersWithProfit.length > 0) {
      const totalCost = purchasePrice + (extraExpenses || 0);
      
      for (const partner of partnersWithProfit) {
        if (partner.accountId && partner.investmentAmount > 0) {
          const account = await Account.findById(partner.accountId);
          if (account) {
            const transaction = await Transaction.create({
              accountId: partner.accountId,
              type: 'Cash Out',
              amount: partner.investmentAmount,
              description: `Bike purchase (partnership): ${bikeName}`,
              relatedBikeId: bike._id,
              personName: sellerName
            });

            await updateAccountBalance(partner.accountId, partner.investmentAmount, 'subtract');
            account.transactions.push(transaction._id);
            await account.save();
          }
        }
      }
    } else if (accountId) {
      // Create cash out transaction if account is provided (single owner)
      const account = await Account.findById(accountId);
      if (account) {
        const totalCost = purchasePrice + (extraExpenses || 0);
        
        const transaction = await Transaction.create({
          accountId,
          type: 'Cash Out',
          amount: totalCost,
          description: `Bike purchase: ${bikeName}`,
          relatedBikeId: bike._id,
          personName: sellerName
        });

        await updateAccountBalance(accountId, totalCost, 'subtract');
        account.transactions.push(transaction._id);
        await account.save();
      }
    }

    res.status(201).json({ success: true, bike });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update bike
router.put('/:id', async (req, res) => {
  try {
    const bike = await Bike.findById(req.params.id);
    if (!bike) {
      return res.status(404).json({ success: false, message: 'Bike not found' });
    }

    // Handle empty accountId
    const updateData = { ...req.body };
    if (updateData.accountId !== undefined && (updateData.accountId === '' || updateData.accountId === null)) {
      updateData.accountId = null;
    }

    // Recalculate profit/loss if salePrice, purchasePrice, or extraExpenses changed
    // This ensures profit is always up-to-date when these values are updated
    if (updateData.salePrice !== undefined || updateData.purchasePrice !== undefined || updateData.extraExpenses !== undefined) {
      const salePrice = updateData.salePrice !== undefined ? updateData.salePrice : bike.salePrice;
      const purchasePrice = updateData.purchasePrice !== undefined ? updateData.purchasePrice : bike.purchasePrice;
      const extraExpenses = updateData.extraExpenses !== undefined ? updateData.extraExpenses : (bike.extraExpenses || 0);
      
      if (salePrice > 0) {
        const totalCost = purchasePrice + extraExpenses;
        const netAmount = salePrice - totalCost;
        
        if (netAmount >= 0) {
          updateData.profit = netAmount;
          updateData.loss = 0;
        } else {
          updateData.profit = 0;
          updateData.loss = Math.abs(netAmount);
        }
        
        // Recalculate partnership profit shares if partners exist
        if (bike.partners && bike.partners.length > 0 && updateData.profit > 0) {
          const totalInvestment = bike.partners.reduce((sum, p) => sum + (p.investmentAmount || 0), 0);
          
          // Update partners array with recalculated profit shares
          if (!updateData.partners) {
            updateData.partners = bike.partners.map(partner => ({ ...partner.toObject() }));
          }
          
          updateData.partners = updateData.partners.map(partner => {
            if (totalInvestment > 0) {
              const investmentRatio = partner.investmentAmount / totalInvestment;
              partner.profitShare = updateData.profit * investmentRatio;
            } else {
              partner.profitShare = 0;
            }
            return partner;
          });
        }
      } else {
        // If no sale price, reset profit/loss
        updateData.profit = 0;
        updateData.loss = 0;
        
        // Reset partnership profit shares
        if (bike.partners && bike.partners.length > 0) {
          if (!updateData.partners) {
            updateData.partners = bike.partners.map(partner => ({ ...partner.toObject() }));
          }
          updateData.partners = updateData.partners.map(partner => {
            partner.profitShare = 0;
            return partner;
          });
        }
      }
    }

    const updatedBike = await Bike.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('accountId', 'name')
     .populate('partners.accountId', 'name');

    res.json({ success: true, bike: updatedBike });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Sell bike
router.post('/:id/sell', async (req, res) => {
  try {
    const { salePrice, buyerName, saleDate, accountId, onCredit } = req.body;
    
    const bike = await Bike.findById(req.params.id);
    if (!bike) {
      return res.status(404).json({ success: false, message: 'Bike not found' });
    }

    if (!salePrice || !buyerName) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide sale price and buyer name' 
      });
    }

    bike.salePrice = salePrice;
    bike.buyerName = buyerName;
    bike.saleDate = saleDate || new Date();
    bike.status = onCredit ? 'On Credit' : 'Sold';
    
    // Calculate profit and distribute to partners if partnership exists
    const totalCost = bike.purchasePrice + (bike.extraExpenses || 0);
    const profit = salePrice - totalCost;
    
    // If partners exist, calculate profit distribution
    if (bike.partners && bike.partners.length > 0 && profit > 0) {
      const totalInvestment = bike.partners.reduce((sum, p) => sum + (p.investmentAmount || 0), 0);
      
      for (let i = 0; i < bike.partners.length; i++) {
        const partner = bike.partners[i];
        const investmentRatio = partner.investmentAmount / totalInvestment;
        partner.profitShare = profit * investmentRatio;
        bike.partners[i] = partner;
      }
    }
    
    await bike.save();

    // Create credit entry if sold on credit
    if (onCredit) {
      const creditAmount = salePrice; // Full amount on credit
      
      const validAccountId = accountId && accountId.trim() !== '' ? accountId : (bike.accountId || null);
      
      await Credit.create({
        bikeId: bike._id,
        buyerName,
        totalAmount: creditAmount,
        remainingAmount: creditAmount,
        accountId: validAccountId
      });
    } else {
      // Distribute sale proceeds and profit to partners
      if (bike.partners && bike.partners.length > 0) {
        const totalInvestment = bike.partners.reduce((sum, p) => sum + (p.investmentAmount || 0), 0);
        
        for (const partner of bike.partners) {
          const account = await Account.findById(partner.accountId);
          if (account) {
            // Return investment + profit share
            const investmentRatio = partner.investmentAmount / totalInvestment;
            const returnAmount = partner.investmentAmount + (profit > 0 ? partner.profitShare : 0);
            
            const transaction = await Transaction.create({
              accountId: partner.accountId,
              type: 'Cash In',
              amount: returnAmount,
              description: `Bike sale (partnership): ${bike.bikeName} - Investment: Rs ${partner.investmentAmount.toLocaleString()}, Profit: Rs ${(partner.profitShare || 0).toLocaleString()}`,
              relatedBikeId: bike._id,
              personName: buyerName
            });

            await updateAccountBalance(partner.accountId, returnAmount, 'add');
            account.transactions.push(transaction._id);
            await account.save();
          }
        }
      } else {
        // Single owner - create cash in transaction if account is provided
        const validAccountId = accountId && accountId.trim() !== '' ? accountId : null;
        if (validAccountId) {
          const account = await Account.findById(validAccountId);
          if (account) {
            const transaction = await Transaction.create({
              accountId: validAccountId,
              type: 'Cash In',
              amount: salePrice,
              description: `Bike sale: ${bike.bikeName}`,
              relatedBikeId: bike._id,
              personName: buyerName
            });

            await updateAccountBalance(validAccountId, salePrice, 'add');
            account.transactions.push(transaction._id);
            await account.save();
          }
        }
      }
    }

    res.json({ success: true, bike });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete bike
router.delete('/:id', async (req, res) => {
  try {
    const bike = await Bike.findById(req.params.id);
    if (!bike) {
      return res.status(404).json({ success: false, message: 'Bike not found' });
    }

    await Bike.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Bike deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get bike statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const totalBikes = await Bike.countDocuments();
    const availableBikes = await Bike.countDocuments({ status: 'Available' });
    const soldBikes = await Bike.countDocuments({ status: 'Sold' });
    const creditBikes = await Bike.countDocuments({ status: 'On Credit' });

    const bikes = await Bike.find();
    let totalProfit = 0;
    let totalLoss = 0;
    let totalInvestment = 0;

    bikes.forEach(bike => {
      // Only count profit/loss from bikes that are actually SOLD (paid for)
      // Bikes "On Credit" should not count as profit until payment is received
      if (bike.status === 'Sold') {
        totalProfit += bike.profit || 0;
        totalLoss += bike.loss || 0;
      }
      totalInvestment += bike.purchasePrice + (bike.extraExpenses || 0);
    });

    res.json({
      success: true,
      stats: {
        totalBikes,
        availableBikes,
        soldBikes,
        creditBikes,
        totalProfit,
        totalLoss,
        totalInvestment,
        netProfit: totalProfit - totalLoss
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

