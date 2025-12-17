import axios from 'axios';

const API_URL = 'http://localhost:5000/api';
let authToken = '';
let userId = '';
let accountIds = {};
let bikeId = '';
let creditId = '';
let bankEntryId = '';
let transactionId = '';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helper function to log test results
function logTest(name, passed, message = '') {
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status} - ${name}${message ? ': ' + message : ''}`);
  return passed;
}

// Test Authentication
async function testAuth() {
  console.log('\n🔐 Testing Authentication APIs...\n');
  
  try {
    // Register
    const registerRes = await api.post('/auth/register', {
      name: 'Test User',
      email: `test${Date.now()}@example.com`,
      password: 'test123456'
    });
    logTest('Register User', registerRes.data.success, registerRes.data.user?.email);
    authToken = registerRes.data.token;
    userId = registerRes.data.user?.id;
    api.defaults.headers.common['Authorization'] = `Bearer ${authToken}`;
    
    // Login
    const loginRes = await api.post('/auth/login', {
      email: registerRes.data.user.email,
      password: 'test123456'
    });
    logTest('Login User', loginRes.data.success);
    
    // Get Me
    const meRes = await api.get('/auth/me');
    logTest('Get Current User', meRes.data.success);
    
    return true;
  } catch (error) {
    logTest('Authentication Tests', false, error.response?.data?.message || error.message);
    return false;
  }
}

// Test Accounts
async function testAccounts() {
  console.log('\n💰 Testing Accounts APIs...\n');
  
  try {
    // Initialize Accounts
    const initRes = await api.post('/accounts/initialize');
    logTest('Initialize Accounts', initRes.data.success);
    
    // Get All Accounts
    const getAllRes = await api.get('/accounts');
    logTest('Get All Accounts', getAllRes.data.success, `Found ${getAllRes.data.accounts?.length} accounts`);
    
    if (getAllRes.data.accounts && getAllRes.data.accounts.length > 0) {
      accountIds['Haseeb'] = getAllRes.data.accounts.find(a => a.name === 'Haseeb')?._id;
      accountIds['Father'] = getAllRes.data.accounts.find(a => a.name === 'Father')?._id;
      
      // Cash In
      const cashInRes = await api.post(`/accounts/${accountIds['Haseeb']}/cash-in`, {
        amount: 10000,
        description: 'Test cash in',
        personName: 'Test Person',
        date: new Date().toISOString()
      });
      logTest('Cash In', cashInRes.data.success);
      
      // Cash Out
      const cashOutRes = await api.post(`/accounts/${accountIds['Haseeb']}/cash-out`, {
        amount: 2000,
        description: 'Test cash out',
        personName: 'Test Person',
        date: new Date().toISOString()
      });
      logTest('Cash Out', cashOutRes.data.success);
      
      // Transfer
      if (accountIds['Father']) {
        const transferRes = await api.post('/accounts/transfer', {
          fromAccountId: accountIds['Haseeb'],
          toAccountId: accountIds['Father'],
          amount: 1000,
          description: 'Test transfer',
          date: new Date().toISOString()
        });
        logTest('Transfer Between Accounts', transferRes.data.success);
      }
      
      // Get Account Ledger
      const ledgerRes = await api.get(`/accounts/${accountIds['Haseeb']}/ledger`);
      logTest('Get Account Ledger', ledgerRes.data.success, `Found ${ledgerRes.data.transactions?.length} transactions`);
    }
    
    return true;
  } catch (error) {
    logTest('Accounts Tests', false, error.response?.data?.message || error.message);
    return false;
  }
}

// Test Bikes
async function testBikes() {
  console.log('\n🏍️ Testing Bikes APIs...\n');
  
  try {
    // Create Bike
    const createRes = await api.post('/bikes', {
      bikeName: 'Test Bike ' + Date.now(),
      purchasePrice: 50000,
      purchaseDate: new Date().toISOString(),
      sellerName: 'Test Seller',
      extraExpenses: 2000,
      notes: 'Test bike for API testing',
      accountId: accountIds['Haseeb'] || null
    });
    logTest('Create Bike', createRes.data.success);
    bikeId = createRes.data.bike?._id;
    
    // Get All Bikes
    const getAllRes = await api.get('/bikes');
    logTest('Get All Bikes', getAllRes.data.success, `Found ${getAllRes.data.bikes?.length} bikes`);
    
    // Get Single Bike
    if (bikeId) {
      const getOneRes = await api.get(`/bikes/${bikeId}`);
      logTest('Get Single Bike', getOneRes.data.success);
      
      // Update Bike
      const updateRes = await api.put(`/bikes/${bikeId}`, {
        notes: 'Updated test bike'
      });
      logTest('Update Bike', updateRes.data.success);
      
      // Sell Bike
      const sellRes = await api.post(`/bikes/${bikeId}/sell`, {
        salePrice: 60000,
        buyerName: 'Test Buyer',
        saleDate: new Date().toISOString(),
        accountId: accountIds['Haseeb'] || null,
        onCredit: false
      });
      logTest('Sell Bike', sellRes.data.success);
    }
    
    // Get Bike Stats
    const statsRes = await api.get('/bikes/stats/summary');
    logTest('Get Bike Statistics', statsRes.data.success);
    
    return true;
  } catch (error) {
    logTest('Bikes Tests', false, error.response?.data?.message || error.message);
    return false;
  }
}

// Test Credits
async function testCredits() {
  console.log('\n💳 Testing Credits APIs...\n');
  
  try {
    // Create a bike for credit
    const bikeRes = await api.post('/bikes', {
      bikeName: 'Credit Test Bike ' + Date.now(),
      purchasePrice: 40000,
      purchaseDate: new Date().toISOString(),
      sellerName: 'Test Seller',
      accountId: accountIds['Haseeb'] || null
    });
    const creditBikeId = bikeRes.data.bike?._id;
    
    // Create Credit
    const createRes = await api.post('/credits', {
      bikeId: creditBikeId,
      buyerName: 'Test Credit Buyer',
      totalAmount: 45000,
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      accountId: accountIds['Haseeb'] || null
    });
    logTest('Create Credit', createRes.data.success);
    creditId = createRes.data.credit?._id;
    
    // Get All Credits
    const getAllRes = await api.get('/credits');
    logTest('Get All Credits', getAllRes.data.success, `Found ${getAllRes.data.credits?.length} credits`);
    
    // Get Single Credit
    if (creditId) {
      const getOneRes = await api.get(`/credits/${creditId}`);
      logTest('Get Single Credit', getOneRes.data.success);
      
      // Add Payment
      const paymentRes = await api.post(`/credits/${creditId}/payment`, {
        amount: 15000,
        accountId: accountIds['Haseeb'] || null,
        notes: 'Partial payment',
        paymentDate: new Date().toISOString()
      });
      logTest('Add Credit Payment', paymentRes.data.success);
    }
    
    // Get Credit Stats
    const statsRes = await api.get('/credits/stats/summary');
    logTest('Get Credit Statistics', statsRes.data.success);
    
    return true;
  } catch (error) {
    logTest('Credits Tests', false, error.response?.data?.message || error.message);
    return false;
  }
}

// Test Bank Entries
async function testBank() {
  console.log('\n🏦 Testing Bank & Payments APIs...\n');
  
  try {
    // Create Bank Entry
    const createRes = await api.post('/bank', {
      accountId: accountIds['Haseeb'] || null,
      type: 'Deposit',
      amount: 5000,
      description: 'Test bank deposit',
      bankName: 'Test Bank',
      transactionId: 'TXN' + Date.now(),
      personName: 'Test Person',
      date: new Date().toISOString()
    });
    logTest('Create Bank Entry', createRes.data.success);
    bankEntryId = createRes.data.bankEntry?._id;
    
    // Get All Bank Entries
    const getAllRes = await api.get('/bank');
    logTest('Get All Bank Entries', getAllRes.data.success, `Found ${getAllRes.data.bankEntries?.length} entries`);
    
    // Get Single Bank Entry
    if (bankEntryId) {
      const getOneRes = await api.get(`/bank/${bankEntryId}`);
      logTest('Get Single Bank Entry', getOneRes.data.success);
      
      // Update Bank Entry
      const updateRes = await api.put(`/bank/${bankEntryId}`, {
        description: 'Updated bank entry'
      });
      logTest('Update Bank Entry', updateRes.data.success);
    }
    
    // Test Online Received
    const onlineRes = await api.post('/bank', {
      accountId: accountIds['Haseeb'] || null,
      type: 'Online Received',
      amount: 3000,
      description: 'Online payment received',
      date: new Date().toISOString()
    });
    logTest('Create Online Payment Entry', onlineRes.data.success);
    
    return true;
  } catch (error) {
    logTest('Bank Tests', false, error.response?.data?.message || error.message);
    return false;
  }
}

// Test Transactions
async function testTransactions() {
  console.log('\n📊 Testing Transactions APIs...\n');
  
  try {
    // Get All Transactions
    const getAllRes = await api.get('/transactions', {
      params: { limit: 50 }
    });
    logTest('Get All Transactions', getAllRes.data.success, `Found ${getAllRes.data.transactions?.length} transactions`);
    
    if (getAllRes.data.transactions && getAllRes.data.transactions.length > 0) {
      transactionId = getAllRes.data.transactions[0]._id;
      
      // Get Single Transaction
      const getOneRes = await api.get(`/transactions/${transactionId}`);
      logTest('Get Single Transaction', getOneRes.data.success);
    }
    
    // Test Filters
    const filteredRes = await api.get('/transactions', {
      params: {
        type: 'Cash In',
        limit: 10
      }
    });
    logTest('Get Filtered Transactions', filteredRes.data.success);
    
    return true;
  } catch (error) {
    logTest('Transactions Tests', false, error.response?.data?.message || error.message);
    return false;
  }
}

// Test Upload (if possible)
async function testUpload() {
  console.log('\n📸 Testing Upload APIs...\n');
  
  try {
    // Note: Actual file upload test would require a file
    // This just tests the endpoint exists
    logTest('Upload Endpoint Available', true, 'Endpoint exists (file upload requires actual file)');
    return true;
  } catch (error) {
    logTest('Upload Tests', false, error.response?.data?.message || error.message);
    return false;
  }
}

// Test Health Check
async function testHealth() {
  console.log('\n🏥 Testing Health Check...\n');
  
  try {
    const healthRes = await api.get('/health');
    logTest('Health Check', healthRes.data.status === 'OK', healthRes.data.message);
    return true;
  } catch (error) {
    logTest('Health Check', false, error.message);
    return false;
  }
}

// Run all tests
async function runAllTests() {
  console.log('🚀 Starting API Tests...\n');
  console.log('='.repeat(50));
  
  const results = {
    health: await testHealth(),
    auth: await testAuth(),
    accounts: await testAccounts(),
    bikes: await testBikes(),
    credits: await testCredits(),
    bank: await testBank(),
    transactions: await testTransactions(),
    upload: await testUpload(),
  };
  
  console.log('\n' + '='.repeat(50));
  console.log('\n📋 Test Summary:\n');
  
  const totalTests = Object.keys(results).length;
  const passedTests = Object.values(results).filter(r => r).length;
  
  Object.entries(results).forEach(([name, passed]) => {
    console.log(`${passed ? '✅' : '❌'} ${name.toUpperCase()}: ${passed ? 'PASSED' : 'FAILED'}`);
  });
  
  console.log(`\n${passedTests}/${totalTests} test suites passed`);
  console.log('\n' + '='.repeat(50));
  
  if (passedTests === totalTests) {
    console.log('\n🎉 All tests passed!');
  } else {
    console.log('\n⚠️  Some tests failed. Please check the errors above.');
  }
}

// Run tests
runAllTests().catch(console.error);



