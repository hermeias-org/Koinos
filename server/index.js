// Load environment variables
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const maxelpayService = require('./services/maxelpay');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Middleware
const corsOptions = {
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
};
app.use(cors(corsOptions));
app.use(express.json());

// Serve static files from React app (production)
const frontendPath = path.join(__dirname, '..', 'client', 'dist');
const fsSync = require('fs');
if (fsSync.existsSync(frontendPath)) {
  app.use(express.static(frontendPath));
}

// Data storage paths
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const TRANSACTIONS_FILE = path.join(DATA_DIR, 'transactions.json');
const RATINGS_FILE = path.join(DATA_DIR, 'ratings.json');
const BALANCES_FILE = path.join(DATA_DIR, 'balances.json');
const ESCROW_FILE = path.join(DATA_DIR, 'escrow.json');
const DISPUTES_FILE = path.join(DATA_DIR, 'disputes.json');
const FEES_FILE = path.join(DATA_DIR, 'fees.json');

// Ensure data directory exists
async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    // Initialize files if they don't exist
    const files = [
      { path: USERS_FILE, default: [] },
      { path: PRODUCTS_FILE, default: [] },
      { path: MESSAGES_FILE, default: [] },
      { path: TRANSACTIONS_FILE, default: [] },
      { path: RATINGS_FILE, default: [] },
      { path: BALANCES_FILE, default: [] },
      { path: ESCROW_FILE, default: [] },
      { path: DISPUTES_FILE, default: [] },
      { path: FEES_FILE, default: [] }
    ];
    for (const file of files) {
      try {
        await fs.access(file.path);
      } catch {
        await fs.writeFile(file.path, JSON.stringify(file.default, null, 2));
      }
    }
  } catch (error) {
    console.error('Error setting up data directory:', error);
  }
}

// Helper functions to read/write data
async function readData(file) {
  try {
    const data = await fs.readFile(file, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

async function writeData(file, data) {
  await fs.writeFile(file, JSON.stringify(data, null, 2));
}

// Authentication middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    
    // Check if user is banned
    const users = await readData(USERS_FILE);
    const userData = users.find(u => u.id === user.id);
    
    if (userData) {
      // Ensure user has role field (for existing users)
      if (!userData.role) {
        userData.role = 'user';
        const userIndex = users.findIndex(u => u.id === user.id);
        if (userIndex >= 0) {
          users[userIndex].role = 'user';
          await writeData(USERS_FILE, users);
        }
      }

      // Ensure user has ban fields (for existing users)
      if (userData.banned === undefined) {
        userData.banned = false;
        userData.banExpires = null;
        userData.banReason = null;
        const userIndex = users.findIndex(u => u.id === user.id);
        if (userIndex >= 0) {
          users[userIndex].banned = false;
          users[userIndex].banExpires = null;
          users[userIndex].banReason = null;
          await writeData(USERS_FILE, users);
        }
      }

      // Check if permanently banned
      if (userData.banned && !userData.banExpires) {
        return res.status(403).json({ error: 'Account is permanently banned' });
      }
      
      // Check if temporarily banned
      if (userData.banned && userData.banExpires) {
        const banExpiry = new Date(userData.banExpires);
        if (banExpiry > new Date()) {
          return res.status(403).json({ 
            error: `Account is banned until ${banExpiry.toLocaleString()}`,
            banExpires: userData.banExpires,
            banReason: userData.banReason
          });
        } else {
          // Ban expired, unban user
          userData.banned = false;
          userData.banExpires = null;
          userData.banReason = null;
          await writeData(USERS_FILE, users);
        }
      }
    }
    
    req.user = user;
    req.userData = userData;
    next();
  });
}

// Admin middleware
async function requireAdmin(req, res, next) {
  if (!req.userData) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  
  if (req.userData.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  
  next();
}

// Initialize data directory on startup
ensureDataDir();

// ==================== AUTH ROUTES ====================

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const users = await readData(USERS_FILE);

    if (users.find(u => u.email === email)) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    if (users.find(u => u.username === username)) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
      id: uuidv4(),
      username,
      email,
      password: hashedPassword,
      createdAt: new Date().toISOString(),
      role: 'user', // user or admin
      banned: false,
      banExpires: null,
      banReason: null,
      profile: {
        bio: '',
        location: '',
        rating: 0,
        totalSales: 0
      }
    };

    users.push(newUser);
    await writeData(USERS_FILE, users);

    const token = jwt.sign({ id: newUser.id, email: newUser.email }, JWT_SECRET);

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        profile: newUser.profile
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const users = await readData(USERS_FILE);
    const user = users.find(u => u.email === email);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);

    // Ensure user has role field (for existing users)
    if (!user.role) {
      user.role = 'user';
      const users = await readData(USERS_FILE);
      const userIndex = users.findIndex(u => u.id === user.id);
      if (userIndex >= 0) {
        users[userIndex].role = 'user';
        await writeData(USERS_FILE, users);
      }
    }

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role || 'user',
        profile: user.profile
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Get current user
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const users = await readData(USERS_FILE);
    const user = users.find(u => u.id === req.user.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role || 'user',
      profile: user.profile
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== PRODUCT ROUTES ====================

// Get all products
app.get('/api/products', async (req, res) => {
  try {
    const { search, category, minPrice, maxPrice, sellerId } = req.query;
    let products = await readData(PRODUCTS_FILE);

    // Filter by search term
    if (search) {
      const searchLower = search.toLowerCase();
      products = products.filter(p =>
        p.title.toLowerCase().includes(searchLower) ||
        p.description.toLowerCase().includes(searchLower)
      );
    }

    // Filter by category
    if (category) {
      products = products.filter(p => p.category === category);
    }

    // Filter by price range
    if (minPrice) {
      products = products.filter(p => p.price >= parseFloat(minPrice));
    }
    if (maxPrice) {
      products = products.filter(p => p.price <= parseFloat(maxPrice));
    }

    // Filter by seller
    if (sellerId) {
      products = products.filter(p => p.sellerId === sellerId);
    }

    // Sort by newest first
    products.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Populate seller info
    const users = await readData(USERS_FILE);
    products = products.map(product => {
      const seller = users.find(u => u.id === product.sellerId);
      return {
        ...product,
        seller: seller ? {
          id: seller.id,
          username: seller.username,
          profile: seller.profile
        } : null
      };
    });

    res.json(products);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single product
app.get('/api/products/:id', async (req, res) => {
  try {
    const products = await readData(PRODUCTS_FILE);
    const product = products.find(p => p.id === req.params.id);

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const users = await readData(USERS_FILE);
    const seller = users.find(u => u.id === product.sellerId);

    res.json({
      ...product,
      seller: seller ? {
        id: seller.id,
        username: seller.username,
        profile: seller.profile
      } : null
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create product
app.post('/api/products', authenticateToken, async (req, res) => {
  try {
    const { title, description, price, category, images } = req.body;

    if (!title || !description || !price || !category) {
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    const products = await readData(PRODUCTS_FILE);
    const newProduct = {
      id: uuidv4(),
      title,
      description,
      price: parseFloat(price),
      category,
      images: images || [],
      sellerId: req.user.id,
      status: 'available',
      createdAt: new Date().toISOString(),
      views: 0
    };

    products.push(newProduct);
    await writeData(PRODUCTS_FILE, products);

    res.status(201).json(newProduct);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update product
app.put('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    const products = await readData(PRODUCTS_FILE);
    const productIndex = products.findIndex(p => p.id === req.params.id);

    if (productIndex === -1) {
      return res.status(404).json({ error: 'Product not found' });
    }

    if (products[productIndex].sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to update this product' });
    }

    const { title, description, price, category, images, status } = req.body;
    products[productIndex] = {
      ...products[productIndex],
      ...(title && { title }),
      ...(description && { description }),
      ...(price && { price: parseFloat(price) }),
      ...(category && { category }),
      ...(images && { images }),
      ...(status && { status })
    };

    await writeData(PRODUCTS_FILE, products);
    res.json(products[productIndex]);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete product
app.delete('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    const products = await readData(PRODUCTS_FILE);
    const productIndex = products.findIndex(p => p.id === req.params.id);

    if (productIndex === -1) {
      return res.status(404).json({ error: 'Product not found' });
    }

    if (products[productIndex].sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to delete this product' });
    }

    products.splice(productIndex, 1);
    await writeData(PRODUCTS_FILE, products);

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get categories
app.get('/api/categories', async (req, res) => {
  try {
    const products = await readData(PRODUCTS_FILE);
    const categories = [...new Set(products.map(p => p.category))].filter(Boolean);
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== MESSAGE ROUTES ====================

// Get messages for a conversation
app.get('/api/messages', authenticateToken, async (req, res) => {
  try {
    const { productId, otherUserId } = req.query;
    const messages = await readData(MESSAGES_FILE);

    let conversationMessages = messages.filter(m =>
      (m.productId === productId || m.productId === null) &&
      ((m.senderId === req.user.id && m.receiverId === otherUserId) ||
       (m.senderId === otherUserId && m.receiverId === req.user.id))
    );

    conversationMessages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    res.json(conversationMessages);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all conversations for current user
app.get('/api/conversations', authenticateToken, async (req, res) => {
  try {
    const messages = await readData(MESSAGES_FILE);
    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);

    const userMessages = messages.filter(m =>
      m.senderId === req.user.id || m.receiverId === req.user.id
    );

    // Group by conversation
    const conversationsMap = new Map();
    userMessages.forEach(msg => {
      const otherUserId = msg.senderId === req.user.id ? msg.receiverId : msg.senderId;
      const key = `${msg.productId || 'general'}-${otherUserId}`;

      if (!conversationsMap.has(key) || new Date(msg.createdAt) > new Date(conversationsMap.get(key).lastMessage.createdAt)) {
        const otherUser = users.find(u => u.id === otherUserId);
        const product = msg.productId ? products.find(p => p.id === msg.productId) : null;

        conversationsMap.set(key, {
          id: key,
          otherUser: otherUser ? {
            id: otherUser.id,
            username: otherUser.username,
            profile: otherUser.profile
          } : null,
          product: product ? {
            id: product.id,
            title: product.title,
            price: product.price,
            images: product.images
          } : null,
          lastMessage: msg,
          unreadCount: messages.filter(m =>
            m.senderId === otherUserId &&
            m.receiverId === req.user.id &&
            !m.read &&
            (m.productId === msg.productId || (!m.productId && !msg.productId))
          ).length
        });
      }
    });

    const conversations = Array.from(conversationsMap.values());
    conversations.sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));

    res.json(conversations);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Send message
app.post('/api/messages', authenticateToken, async (req, res) => {
  try {
    const { receiverId, productId, content } = req.body;

    if (!receiverId || !content) {
      return res.status(400).json({ error: 'Receiver ID and content are required' });
    }

    // Get IP address and user agent for logging
    const ipAddress = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'] || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    // Basic suspicious content detection (can be enhanced)
    const suspiciousKeywords = ['scam', 'fraud', 'fake', 'phishing', 'bitcoin', 'crypto', 'wire transfer'];
    const contentLower = content.toLowerCase();
    const isFlagged = suspiciousKeywords.some(keyword => contentLower.includes(keyword));

    const messages = await readData(MESSAGES_FILE);
    const newMessage = {
      id: uuidv4(),
      senderId: req.user.id,
      receiverId,
      productId: productId || null,
      content,
      read: false,
      logged: true,
      flagged: isFlagged,
      ipAddress,
      userAgent,
      createdAt: new Date().toISOString()
    };

    messages.push(newMessage);
    await writeData(MESSAGES_FILE, messages);

    // Log flagged messages
    if (isFlagged) {
      console.warn(`Flagged message detected from user ${req.user.id}: ${content.substring(0, 50)}...`);
    }

    res.status(201).json(newMessage);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Mark messages as read
app.put('/api/messages/read', authenticateToken, async (req, res) => {
  try {
    const { senderId, productId } = req.body;
    const messages = await readData(MESSAGES_FILE);

    messages.forEach(msg => {
      if (
        msg.senderId === senderId &&
        msg.receiverId === req.user.id &&
        !msg.read &&
        (msg.productId === productId || (!msg.productId && !productId))
      ) {
        msg.read = true;
      }
    });

    await writeData(MESSAGES_FILE, messages);
    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== USER ROUTES ====================

// Get user profile
app.get('/api/users/:id', async (req, res) => {
  try {
    const users = await readData(USERS_FILE);
    const user = users.find(u => u.id === req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const products = await readData(PRODUCTS_FILE);
    const userProducts = products.filter(p => p.sellerId === user.id);
    
    // Get rating stats
    const ratings = await readData(RATINGS_FILE);
    const userRatings = ratings.filter(r => r.userId === user.id);
    const averageRating = userRatings.length > 0
      ? userRatings.reduce((sum, r) => sum + r.rating, 0) / userRatings.length
      : 0;

    // Update user profile with rating if not already set
    if (!user.profile.rating || user.profile.rating !== averageRating) {
      user.profile.rating = parseFloat(averageRating.toFixed(2));
      user.profile.totalRatings = userRatings.length;
    }

    res.json({
      id: user.id,
      username: user.username,
      profile: {
        ...user.profile,
        rating: user.profile.rating || 0,
        totalRatings: user.profile.totalRatings || 0
      },
      products: userProducts.length,
      createdAt: user.createdAt
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update user profile
app.put('/api/users/profile', authenticateToken, async (req, res) => {
  try {
    const users = await readData(USERS_FILE);
    const userIndex = users.findIndex(u => u.id === req.user.id);

    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { bio, location } = req.body;
    if (bio !== undefined) users[userIndex].profile.bio = bio;
    if (location !== undefined) users[userIndex].profile.location = location;

    await writeData(USERS_FILE, users);

    res.json({
      id: users[userIndex].id,
      username: users[userIndex].username,
      email: users[userIndex].email,
      profile: users[userIndex].profile
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== BALANCE ROUTES ====================

// Helper function to get or create user balance
async function getUserBalance(userId) {
  const balances = await readData(BALANCES_FILE);
  let balance = balances.find(b => b.userId === userId);
  
  if (!balance) {
    balance = {
      userId,
      balance: 0.00,
      pendingWithdrawal: 0.00,
      totalEarned: 0.00,
      transactions: []
    };
    balances.push(balance);
    await writeData(BALANCES_FILE, balances);
  }
  
  return balance;
}

// Get user balance
app.get('/api/balance', authenticateToken, async (req, res) => {
  try {
    const balance = await getUserBalance(req.user.id);
    res.json(balance);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get balance history
app.get('/api/balance/history', authenticateToken, async (req, res) => {
  try {
    const balance = await getUserBalance(req.user.id);
    res.json(balance.transactions || []);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Verify and update balance from payment success (fallback if webhook hasn't processed)
app.post('/api/balance/verify-topup', authenticateToken, async (req, res) => {
  try {
    const { topupId } = req.body;
    
    if (!topupId) {
      return res.status(400).json({ 
        error: 'Topup ID required',
        details: 'Please provide a topup ID to verify'
      });
    }
    
    console.log(`Verifying topup for user ${req.user.id}, topupId: ${topupId}`);
    
    const balances = await readData(BALANCES_FILE);
    const balanceIndex = balances.findIndex(b => b.userId === req.user.id);
    
    if (balanceIndex === -1) {
      return res.status(404).json({ 
        error: 'Balance not found',
        details: 'Your balance account could not be found'
      });
    }
    
    const balance = balances[balanceIndex];
    
    if (!balance.pendingTopups || !Array.isArray(balance.pendingTopups)) {
      return res.status(404).json({ 
        error: 'Topup not found',
        details: `No topup found with ID: ${topupId}`
      });
    }
    
    const topupIndex = balance.pendingTopups.findIndex(t => t.id === topupId);
    
    if (topupIndex === -1) {
      return res.status(404).json({ 
        error: 'Topup not found',
        details: `No topup found with ID: ${topupId}`
      });
    }
    
    const topup = balance.pendingTopups[topupIndex];
    
    // If already completed, return current status
    if (topup.status === 'completed') {
      return res.json({
        verified: true,
        alreadyCompleted: true,
        topupId,
        amount: topup.amount,
        completedAt: topup.completedAt,
        balance: balance.balance
      });
    }
    
    // Check if webhook has processed (check for webhook data)
    if (topup.webhookData && topup.webhookData.receivedAt) {
      // Webhook was received, but status might not be updated yet
      // Update status to completed
      balance.balance += topup.amount;
      balance.pendingTopups[topupIndex].status = 'completed';
      balance.pendingTopups[topupIndex].completedAt = topup.webhookData.receivedAt;
      
      // Ensure transaction record exists
      if (!balance.transactions) {
        balance.transactions = [];
      }
      
      const existingTransaction = balance.transactions.find(t => t.orderID === topupId);
      if (!existingTransaction) {
        balance.transactions.push({
          id: uuidv4(),
          type: 'topup',
          amount: topup.amount,
          status: 'completed',
          orderID: topupId,
          createdAt: topup.webhookData.receivedAt
        });
      }
      
      await writeData(BALANCES_FILE, balances);
      
      console.log(`Topup verified and updated via fallback for user ${req.user.id}, topupId: ${topupId}`);
      
      return res.json({
        verified: true,
        updated: true,
        topupId,
        amount: topup.amount,
        balance: balance.balance
      });
    }
    
    // If still pending, check if enough time has passed (webhook might be delayed)
    const topupAge = Date.now() - new Date(topup.createdAt).getTime();
    const fiveMinutes = 5 * 60 * 1000;
    
    if (topupAge < fiveMinutes) {
      // Too soon, webhook might still be processing
      return res.json({
        verified: false,
        pending: true,
        topupId,
        amount: topup.amount,
        message: 'Payment is still being processed. Please wait a moment and refresh.',
        waitTime: Math.ceil((fiveMinutes - topupAge) / 1000) // seconds remaining
      });
    }
    
    // If pending for more than 5 minutes, we assume payment succeeded but webhook failed
    // In a real scenario, you might want to verify with MaxelPay API
    // For now, we'll mark it as needing manual verification
    return res.json({
      verified: false,
      needsVerification: true,
      topupId,
      amount: topup.amount,
      message: 'Payment verification is taking longer than expected. Please contact support if your payment was successful.',
      createdAt: topup.createdAt
    });
  } catch (error) {
    console.error('Topup verification error:', {
      userId: req.user?.id,
      error: error.message,
      stack: error.stack
    });
    res.status(500).json({ 
      error: 'Verification failed',
      details: 'An error occurred while verifying the topup. Please try again or contact support.'
    });
  }
});

// Request withdrawal
app.post('/api/balance/withdraw', authenticateToken, async (req, res) => {
  try {
    const { amount } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Valid withdrawal amount required' });
    }
    
    const balance = await getUserBalance(req.user.id);
    
    if (balance.balance < amount) {
      return res.status(400).json({ error: 'Insufficient balance' });
    }
    
    // Update balance
    const balances = await readData(BALANCES_FILE);
    const balanceIndex = balances.findIndex(b => b.userId === req.user.id);
    
    balances[balanceIndex].balance -= amount;
    balances[balanceIndex].pendingWithdrawal += amount;
    
    // Add transaction record
    const transaction = {
      id: uuidv4(),
      type: 'withdrawal_request',
      amount: -amount,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    
    if (!balances[balanceIndex].transactions) {
      balances[balanceIndex].transactions = [];
    }
    balances[balanceIndex].transactions.push(transaction);
    
    await writeData(BALANCES_FILE, balances);
    
    res.json({
      message: 'Withdrawal request submitted. Pending admin approval.',
      balance: balances[balanceIndex]
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Topup balance (initiate payment)
app.post('/api/balance/topup', authenticateToken, async (req, res) => {
  try {
    const { amount } = req.body;
    
    // Validate amount input
    if (amount === undefined || amount === null || amount === '') {
      return res.status(400).json({ 
        error: 'Amount is required',
        details: 'Please provide a valid topup amount'
      });
    }
    
    const parsedAmount = parseFloat(amount);
    
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ 
        error: 'Invalid amount',
        details: 'Please provide a valid positive number for the topup amount'
      });
    }
    
    if (parsedAmount < 1) {
      return res.status(400).json({ 
        error: 'Minimum amount not met',
        details: 'Minimum topup amount is $1.00'
      });
    }
    
    // Check if MaxelPay service is configured
    if (!maxelpayService.isConfigured()) {
      console.error('Topup failed: MaxelPay service not configured');
      return res.status(503).json({ 
        error: 'Payment service unavailable',
        details: 'Payment processing is currently unavailable. Please contact support or try again later.'
      });
    }
    
    const users = await readData(USERS_FILE);
    const user = users.find(u => u.id === req.user.id);
    
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found',
        details: 'Your user account could not be found. Please try logging in again.'
      });
    }
    
    if (!user.email) {
      return res.status(400).json({ 
        error: 'Email required',
        details: 'Your account must have an email address to process payments'
      });
    }
    
    const topupId = uuidv4();
    const websiteUrl = process.env.WEBSITE_URL || 'http://localhost:3000';
    const apiUrl = process.env.API_URL || 'http://localhost:5000';
    
    console.log(`Initiating topup for user ${req.user.id}, amount: $${parsedAmount}, topupId: ${topupId}`);
    
    let checkoutUrl;
    try {
      checkoutUrl = await maxelpayService.createCheckout({
        orderID: topupId,
        amount: parsedAmount,
        currency: 'USD',
        userEmail: user.email,
        userName: user.username || user.email,
        redirectUrl: `${websiteUrl}/balance?topup=success&id=${topupId}`,
        cancelUrl: `${websiteUrl}/balance?topup=cancel&id=${topupId}`,
        webhookUrl: `${apiUrl}/api/webhooks/balance-topup`
      });
    } catch (checkoutError) {
      console.error('Failed to create checkout URL:', {
        userId: req.user.id,
        topupId,
        amount: parsedAmount,
        error: checkoutError.message
      });
      
      // Provide user-friendly error messages
      if (checkoutError.message.includes('not configured')) {
        return res.status(503).json({ 
          error: 'Payment service configuration error',
          details: 'Payment processing is currently unavailable. Please contact support.'
        });
      }
      
      return res.status(500).json({ 
        error: 'Failed to initiate payment',
        details: checkoutError.message || 'Unable to create payment checkout. Please try again or contact support.'
      });
    }
    
    // Store pending topup
    const balances = await readData(BALANCES_FILE);
    let balance = balances.find(b => b.userId === req.user.id);
    
    if (!balance) {
      balance = {
        userId: req.user.id,
        balance: 0.00,
        pendingWithdrawal: 0.00,
        totalEarned: 0.00,
        transactions: [],
        pendingTopups: []
      };
      balances.push(balance);
    }
    
    if (!balance.pendingTopups) {
      balance.pendingTopups = [];
    }
    
    balance.pendingTopups.push({
      id: topupId,
      amount: parsedAmount,
      status: 'pending',
      createdAt: new Date().toISOString()
    });
    
    await writeData(BALANCES_FILE, balances);
    
    console.log(`Topup initiated successfully for user ${req.user.id}, topupId: ${topupId}`);
    
    res.json({
      checkoutUrl,
      topupId,
      amount: parsedAmount
    });
  } catch (error) {
    console.error('Topup error:', {
      userId: req.user?.id,
      error: error.message,
      stack: error.stack
    });
    
    // Provide more specific error messages
    if (error.name === 'ValidationError') {
      return res.status(400).json({ 
        error: 'Validation error',
        details: error.message
      });
    }
    
    res.status(500).json({ 
      error: 'Internal server error',
      details: 'An unexpected error occurred while processing your topup request. Please try again or contact support.'
    });
  }
});

// Webhook for balance topup
app.post('/api/webhooks/balance-topup', express.json(), async (req, res) => {
  let webhookData = null;
  let paymentData = null;
  
  try {
    // Log incoming webhook
    console.log('Balance topup webhook received:', {
      headers: req.headers,
      bodyType: typeof req.body,
      timestamp: new Date().toISOString()
    });
    
    // Parse webhook data
    try {
      webhookData = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      console.log('Parsed webhook data:', JSON.stringify(webhookData, null, 2));
    } catch (parseError) {
      console.error('Failed to parse webhook body:', {
        error: parseError.message,
        body: req.body
      });
      return res.status(400).json({ 
        error: 'Invalid webhook payload',
        details: 'Failed to parse webhook data'
      });
    }
    
    // Validate webhook data structure
    if (!webhookData || typeof webhookData !== 'object') {
      console.error('Invalid webhook data structure:', webhookData);
      return res.status(400).json({ 
        error: 'Invalid webhook data',
        details: 'Webhook payload must be a valid object'
      });
    }
    
    // Process webhook data
    try {
      paymentData = maxelpayService.processWebhook(webhookData);
      console.log('Processed payment data:', paymentData);
    } catch (processError) {
      console.error('Failed to process webhook:', {
        error: processError.message,
        webhookData
      });
      return res.status(400).json({ 
        error: 'Webhook processing failed',
        details: processError.message
      });
    }
    
    // Only process successful payments
    const isSuccess = paymentData.status === 'success' || 
                     paymentData.status === 'completed' ||
                     paymentData.status === 'paid';
    
    if (!isSuccess) {
      console.log('Webhook received for non-successful payment:', {
        orderID: paymentData.orderID,
        status: paymentData.status
      });
      return res.status(200).json({ 
        received: true,
        message: 'Payment not successful, no action taken',
        status: paymentData.status
      });
    }
    
    if (!paymentData.orderID) {
      console.error('Webhook missing orderID:', paymentData);
      return res.status(400).json({ 
        error: 'Missing orderID',
        details: 'Webhook payload must include orderID'
      });
    }
    
    console.log(`Processing successful topup payment for orderID: ${paymentData.orderID}`);
    
    // Find and update balance
    const balances = await readData(BALANCES_FILE);
    const balanceIndex = balances.findIndex(b => {
      if (!b.pendingTopups || !Array.isArray(b.pendingTopups)) return false;
      return b.pendingTopups.some(t => t.id === paymentData.orderID);
    });
    
    if (balanceIndex === -1) {
      console.warn('Topup orderID not found in pending topups:', paymentData.orderID);
      return res.status(404).json({ 
        error: 'Topup not found',
        details: `No pending topup found for orderID: ${paymentData.orderID}`
      });
    }
    
    const balance = balances[balanceIndex];
    const topupIndex = balance.pendingTopups.findIndex(t => t.id === paymentData.orderID);
    
    if (topupIndex === -1) {
      console.warn('Topup not found in balance record:', {
        orderID: paymentData.orderID,
        userId: balance.userId
      });
      return res.status(404).json({ 
        error: 'Topup record not found',
        details: `Topup record not found for orderID: ${paymentData.orderID}`
      });
    }
    
    const topup = balance.pendingTopups[topupIndex];
    
    // Check if already processed
    if (topup.status === 'completed') {
      console.log('Topup already processed:', {
        orderID: paymentData.orderID,
        userId: balance.userId,
        completedAt: topup.completedAt
      });
      return res.status(200).json({ 
        received: true,
        message: 'Topup already processed',
        orderID: paymentData.orderID
      });
    }
    
    if (topup.status !== 'pending') {
      console.warn('Topup in unexpected status:', {
        orderID: paymentData.orderID,
        status: topup.status,
        userId: balance.userId
      });
    }
    
    // Update balance
    const previousBalance = balance.balance;
    balance.balance += topup.amount;
    balance.pendingTopups[topupIndex].status = 'completed';
    balance.pendingTopups[topupIndex].completedAt = new Date().toISOString();
    balance.pendingTopups[topupIndex].webhookData = {
      receivedAt: new Date().toISOString(),
      paymentStatus: paymentData.status,
      transactionId: paymentData.transactionId
    };
    
    // Add transaction record
    if (!balance.transactions) {
      balance.transactions = [];
    }
    balance.transactions.push({
      id: uuidv4(),
      type: 'topup',
      amount: topup.amount,
      status: 'completed',
      orderID: paymentData.orderID,
      transactionId: paymentData.transactionId,
      createdAt: new Date().toISOString()
    });
    
    await writeData(BALANCES_FILE, balances);
    
    console.log('Balance topup processed successfully:', {
      userId: balance.userId,
      orderID: paymentData.orderID,
      amount: topup.amount,
      previousBalance,
      newBalance: balance.balance
    });
    
    res.status(200).json({ 
      received: true,
      processed: true,
      orderID: paymentData.orderID,
      amount: topup.amount
    });
  } catch (error) {
    console.error('Topup webhook error:', {
      error: error.message,
      stack: error.stack,
      webhookData,
      paymentData
    });
    res.status(500).json({ 
      error: 'Webhook processing failed',
      details: 'An internal error occurred while processing the webhook'
    });
  }
});

// ==================== TRANSACTION ROUTES ====================

// Get transactions
app.get('/api/transactions', authenticateToken, async (req, res) => {
  try {
    const transactions = await readData(TRANSACTIONS_FILE);
    const escrowData = await readData(ESCROW_FILE);
    const disputes = await readData(DISPUTES_FILE);
    
    const userTransactions = transactions.filter(t =>
      t.buyerId === req.user.id || t.sellerId === req.user.id
    );

    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);

    const enrichedTransactions = userTransactions.map(t => {
      const buyer = users.find(u => u.id === t.buyerId);
      const seller = users.find(u => u.id === t.sellerId);
      const product = products.find(p => p.id === t.productId);
      const escrow = escrowData.find(e => e.transactionId === t.id);
      const dispute = disputes.find(d => d.transactionId === t.id && d.status === 'open');

      // Calculate days remaining for escrow
      let daysRemaining = null;
      if (t.status === 'paid_escrow' && t.escrowReleaseDate) {
        const releaseDate = new Date(t.escrowReleaseDate);
        const now = new Date();
        const diff = releaseDate - now;
        daysRemaining = Math.ceil(diff / (1000 * 60 * 60 * 24));
        if (daysRemaining < 0) daysRemaining = 0;
      }

      return {
        ...t,
        buyer: buyer ? { id: buyer.id, username: buyer.username } : null,
        seller: seller ? { id: seller.id, username: seller.username } : null,
        product: product ? { id: product.id, title: product.title, images: product.images } : null,
        escrow: escrow ? {
          holdUntil: escrow.holdUntil,
          status: escrow.status
        } : null,
        hasDispute: !!dispute,
        daysRemaining
      };
    });

    enrichedTransactions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(enrichedTransactions);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create transaction (escrow)
app.post('/api/transactions', authenticateToken, async (req, res) => {
  try {
    const { productId } = req.body;

    if (!productId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }

    const products = await readData(PRODUCTS_FILE);
    const product = products.find(p => p.id === productId);

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    if (product.sellerId === req.user.id) {
      return res.status(400).json({ error: 'Cannot purchase your own product' });
    }

    if (product.status !== 'available') {
      return res.status(400).json({ error: 'Product is not available' });
    }

    const users = await readData(USERS_FILE);
    const buyer = users.find(u => u.id === req.user.id);
    
    if (!buyer) {
      return res.status(404).json({ error: 'User not found' });
    }

    const transactions = await readData(TRANSACTIONS_FILE);
    const escrowData = await readData(ESCROW_FILE);
    
    const transactionId = uuidv4();
    const escrowHoldDays = parseInt(process.env.ESCROW_HOLD_DAYS || '14');
    const releaseDate = new Date(Date.now() + escrowHoldDays * 24 * 60 * 60 * 1000);
    
    // Calculate platform fee: 0.75% of transaction amount
    const platformFeeRate = parseFloat(process.env.PLATFORM_FEE_RATE || '0.0075'); // 0.75%
    const platformFee = parseFloat((product.price * platformFeeRate).toFixed(2));
    const sellerAmount = parseFloat((product.price - platformFee).toFixed(2)); // Amount seller receives after fee

    const newTransaction = {
      id: transactionId,
      productId,
      buyerId: req.user.id,
      sellerId: product.sellerId,
      amount: product.price, // Total amount buyer pays
      platformFee: platformFee, // Platform fee (0.75%)
      sellerAmount: sellerAmount, // Amount seller receives after fee
      status: 'pending_payment', // New escrow status
      paymentStatus: 'pending',
      escrowStatus: 'pending',
      escrowReleaseDate: releaseDate.toISOString(),
      maxelpayOrderId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const escrowRecord = {
      transactionId: transactionId,
      amount: product.price, // Total amount in escrow
      platformFee: platformFee,
      sellerAmount: sellerAmount,
      status: 'pending_payment',
      holdUntil: releaseDate.toISOString(),
      createdAt: new Date().toISOString(),
      disputeId: null
    };

    transactions.push(newTransaction);
    escrowData.push(escrowRecord);

    // Mark product as reserved (not sold yet, waiting for payment)
    const productIndex = products.findIndex(p => p.id === productId);
    products[productIndex].status = 'reserved';

    await writeData(TRANSACTIONS_FILE, transactions);
    await writeData(ESCROW_FILE, escrowData);
    await writeData(PRODUCTS_FILE, products);

    res.status(201).json(newTransaction);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update transaction status (limited - users can only update to completed)
app.put('/api/transactions/:id', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;
    const transactions = await readData(TRANSACTIONS_FILE);
    const transactionIndex = transactions.findIndex(t => t.id === req.params.id);

    if (transactionIndex === -1) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const transaction = transactions[transactionIndex];

    if (transaction.sellerId !== req.user.id && transaction.buyerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Users can only mark as completed if in paid_escrow status
    if (status === 'completed' && transaction.status === 'paid_escrow') {
      // Check if 14 days have passed or admin approved
      const escrowData = await readData(ESCROW_FILE);
      const escrow = escrowData.find(e => e.transactionId === transaction.id);
      
      if (escrow && new Date(escrow.holdUntil) <= new Date()) {
        transactions[transactionIndex].status = 'completed';
        transactions[transactionIndex].updatedAt = new Date().toISOString();
        await writeData(TRANSACTIONS_FILE, transactions);
        res.json(transactions[transactionIndex]);
      } else {
        return res.status(400).json({ error: 'Escrow period not completed yet' });
      }
    } else {
      return res.status(400).json({ error: 'Invalid status change' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== PAYMENT ROUTES ====================

// Initiate payment (generate MaxelPay checkout URL)
app.post('/api/payments/initiate', authenticateToken, async (req, res) => {
  try {
    const { transactionId } = req.body;

    if (!transactionId) {
      return res.status(400).json({ error: 'Transaction ID is required' });
    }

    const transactions = await readData(TRANSACTIONS_FILE);
    const transaction = transactions.find(t => t.id === transactionId);

    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    if (transaction.buyerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (transaction.status !== 'pending_payment') {
      return res.status(400).json({ error: 'Transaction is not in pending payment status' });
    }

    const users = await readData(USERS_FILE);
    const buyer = users.find(u => u.id === transaction.buyerId);
    const products = await readData(PRODUCTS_FILE);
    const product = products.find(p => p.id === transaction.productId);

    if (!buyer || !product) {
      return res.status(404).json({ error: 'User or product not found' });
    }

    const websiteUrl = process.env.WEBSITE_URL || 'http://localhost:3000';
    const checkoutUrl = await maxelpayService.createCheckout({
      orderID: transactionId,
      amount: transaction.amount,
      currency: 'USD',
      userEmail: buyer.email,
      userName: buyer.username,
      redirectUrl: `${websiteUrl}/payment/success?transactionId=${transactionId}`,
      cancelUrl: `${websiteUrl}/payment/cancel?transactionId=${transactionId}`,
      webhookUrl: `${process.env.API_URL || 'http://localhost:5000'}/api/webhooks/maxelpay`
    });

    // Update transaction with MaxelPay order ID
    const transactionIndex = transactions.findIndex(t => t.id === transactionId);
    transactions[transactionIndex].maxelpayOrderId = transactionId;
    transactions[transactionIndex].updatedAt = new Date().toISOString();
    await writeData(TRANSACTIONS_FILE, transactions);

    res.json({
      checkoutUrl,
      transactionId
    });
  } catch (error) {
    console.error('Payment initiation error:', error);
    res.status(500).json({ error: error.message || 'Failed to initiate payment' });
  }
});

// MaxelPay webhook handler
app.post('/api/webhooks/maxelpay', express.json(), async (req, res) => {
  let webhookData = null;
  let paymentData = null;
  
  try {
    // Log incoming webhook
    const signature = req.headers['x-maxelpay-signature'] || req.headers['signature'];
    console.log('MaxelPay webhook received:', {
      hasSignature: !!signature,
      headers: Object.keys(req.headers),
      timestamp: new Date().toISOString()
    });
    
    // Parse webhook data
    try {
      webhookData = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      console.log('Parsed webhook data:', JSON.stringify(webhookData, null, 2));
    } catch (parseError) {
      console.error('Failed to parse webhook body:', {
        error: parseError.message,
        body: req.body
      });
      return res.status(400).json({ 
        error: 'Invalid webhook payload',
        details: 'Failed to parse webhook data'
      });
    }
    
    // Validate webhook data structure
    if (!webhookData || typeof webhookData !== 'object') {
      console.error('Invalid webhook data structure:', webhookData);
      return res.status(400).json({ 
        error: 'Invalid webhook data',
        details: 'Webhook payload must be a valid object'
      });
    }
    
    // Process webhook data
    try {
      paymentData = maxelpayService.processWebhook(webhookData);
      console.log('Processed payment data:', paymentData);
    } catch (processError) {
      console.error('Failed to process webhook:', {
        error: processError.message,
        webhookData
      });
      return res.status(400).json({ 
        error: 'Webhook processing failed',
        details: processError.message
      });
    }
    
    // Only process successful payments
    const isSuccess = paymentData.status === 'success' || 
                     paymentData.status === 'completed' ||
                     paymentData.status === 'paid';
    
    if (!isSuccess) {
      console.log('Webhook received for non-successful payment:', {
        orderID: paymentData.orderID,
        status: paymentData.status
      });
      return res.status(200).json({ 
        received: true,
        message: 'Payment not successful, no action taken',
        status: paymentData.status
      });
    }
    
    if (!paymentData.orderID) {
      console.error('Webhook missing orderID:', paymentData);
      return res.status(400).json({ 
        error: 'Missing orderID',
        details: 'Webhook payload must include orderID'
      });
    }
    
    console.log(`Processing successful payment for orderID: ${paymentData.orderID}`);
    
    // Find transaction
    const transactions = await readData(TRANSACTIONS_FILE);
    const escrowData = await readData(ESCROW_FILE);
    const balances = await readData(BALANCES_FILE);
    
    const transactionIndex = transactions.findIndex(t => 
      t.id === paymentData.orderID || t.maxelpayOrderId === paymentData.orderID
    );

    if (transactionIndex === -1) {
      console.warn('Transaction not found for orderID:', paymentData.orderID);
      return res.status(404).json({ 
        error: 'Transaction not found',
        details: `No transaction found for orderID: ${paymentData.orderID}`
      });
    }

    const transaction = transactions[transactionIndex];
    
    // Check if already processed
    if (transaction.status === 'paid_escrow' || transaction.paymentStatus === 'paid') {
      console.log('Transaction already processed:', {
        transactionId: transaction.id,
        orderID: paymentData.orderID,
        status: transaction.status
      });
      return res.status(200).json({ 
        received: true,
        message: 'Transaction already processed',
        transactionId: transaction.id
      });
    }
    
    if (transaction.status !== 'pending_payment') {
      console.warn('Transaction in unexpected status:', {
        transactionId: transaction.id,
        status: transaction.status,
        orderID: paymentData.orderID
      });
    }
    
    // Update transaction status
    transactions[transactionIndex].status = 'paid_escrow';
    transactions[transactionIndex].paymentStatus = 'paid';
    transactions[transactionIndex].escrowStatus = 'held';
    transactions[transactionIndex].paymentDate = new Date().toISOString();
    transactions[transactionIndex].updatedAt = new Date().toISOString();
    transactions[transactionIndex].maxelpayOrderId = paymentData.orderID;
    transactions[transactionIndex].maxelpayTransactionId = paymentData.transactionId;

    // Update escrow record
    const escrowIndex = escrowData.findIndex(e => e.transactionId === transaction.id);
    if (escrowIndex >= 0) {
      escrowData[escrowIndex].status = 'paid_escrow';
      escrowData[escrowIndex].paymentDate = new Date().toISOString();
    } else {
      console.warn('Escrow record not found for transaction:', transaction.id);
    }

    // Mark product as sold
    const products = await readData(PRODUCTS_FILE);
    const productIndex = products.findIndex(p => p.id === transaction.productId);
    if (productIndex >= 0) {
      if (products[productIndex].status === 'reserved') {
        products[productIndex].status = 'sold';
      } else {
        console.warn('Product in unexpected status:', {
          productId: transaction.productId,
          status: products[productIndex].status
        });
      }
    } else {
      console.warn('Product not found for transaction:', transaction.productId);
    }

    await writeData(TRANSACTIONS_FILE, transactions);
    await writeData(ESCROW_FILE, escrowData);
    await writeData(PRODUCTS_FILE, products);

    console.log('Payment processed successfully:', {
      transactionId: transaction.id,
      orderID: paymentData.orderID,
      amount: transaction.amount,
      buyerId: transaction.buyerId,
      sellerId: transaction.sellerId
    });

    res.status(200).json({ 
      received: true,
      processed: true,
      transactionId: transaction.id,
      orderID: paymentData.orderID
    });
  } catch (error) {
    console.error('Webhook processing error:', {
      error: error.message,
      stack: error.stack,
      webhookData,
      paymentData
    });
    res.status(500).json({ 
      error: 'Webhook processing failed',
      details: 'An internal error occurred while processing the webhook'
    });
  }
});

// ==================== DISPUTE ROUTES ====================

// Open dispute
app.post('/api/transactions/:id/dispute', authenticateToken, async (req, res) => {
  try {
    const { reason, description } = req.body;

    if (!reason) {
      return res.status(400).json({ error: 'Dispute reason is required' });
    }

    const transactions = await readData(TRANSACTIONS_FILE);
    const transaction = transactions.find(t => t.id === req.params.id);

    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    if (transaction.buyerId !== req.user.id && transaction.sellerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (transaction.status !== 'paid_escrow') {
      return res.status(400).json({ error: 'Disputes can only be opened for paid escrow transactions' });
    }

    const disputes = await readData(DISPUTES_FILE);
    
    // Check if dispute already exists
    const existingDispute = disputes.find(d => 
      d.transactionId === transaction.id && d.status === 'open'
    );

    if (existingDispute) {
      return res.status(400).json({ error: 'Dispute already exists for this transaction' });
    }

    const newDispute = {
      id: uuidv4(),
      transactionId: transaction.id,
      openedBy: req.user.id,
      reason,
      description: description || '',
      status: 'open',
      adminNotes: '',
      resolution: null,
      createdAt: new Date().toISOString(),
      resolvedAt: null
    };

    disputes.push(newDispute);

    // Update transaction and escrow status
    const transactionIndex = transactions.findIndex(t => t.id === transaction.id);
    transactions[transactionIndex].status = 'in_dispute';
    transactions[transactionIndex].updatedAt = new Date().toISOString();

    const escrowData = await readData(ESCROW_FILE);
    const escrowIndex = escrowData.findIndex(e => e.transactionId === transaction.id);
    if (escrowIndex >= 0) {
      escrowData[escrowIndex].status = 'in_dispute';
      escrowData[escrowIndex].disputeId = newDispute.id;
    }

    await writeData(DISPUTES_FILE, disputes);
    await writeData(TRANSACTIONS_FILE, transactions);
    await writeData(ESCROW_FILE, escrowData);

    res.status(201).json(newDispute);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== ADMIN ROUTES ====================

// Get all users (admin only)
app.get('/api/admin/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);
    
    const usersWithStats = users.map(user => {
      const userProducts = products.filter(p => p.sellerId === user.id);
      return {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role || 'user',
        banned: user.banned || false,
        banExpires: user.banExpires || null,
        banReason: user.banReason || null,
        createdAt: user.createdAt,
        productsCount: userProducts.length,
        profile: user.profile
      };
    });
    
    res.json(usersWithStats);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all products (admin only)
app.get('/api/admin/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const products = await readData(PRODUCTS_FILE);
    const users = await readData(USERS_FILE);
    
    const productsWithSeller = products.map(product => {
      const seller = users.find(u => u.id === product.sellerId);
      return {
        ...product,
        seller: seller ? {
          id: seller.id,
          username: seller.username,
          email: seller.email
        } : null
      };
    });
    
    res.json(productsWithSeller);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete product (admin only)
app.delete('/api/admin/products/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const products = await readData(PRODUCTS_FILE);
    const productIndex = products.findIndex(p => p.id === req.params.id);
    
    if (productIndex === -1) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    products.splice(productIndex, 1);
    await writeData(PRODUCTS_FILE, products);
    
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Disable/Enable product (admin only)
app.put('/api/admin/products/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const products = await readData(PRODUCTS_FILE);
    const productIndex = products.findIndex(p => p.id === req.params.id);
    
    if (productIndex === -1) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    if (!['available', 'disabled', 'sold'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    products[productIndex].status = status;
    await writeData(PRODUCTS_FILE, products);
    
    res.json(products[productIndex]);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Ban user temporarily (admin only)
app.post('/api/admin/users/:id/ban', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { days, reason } = req.body;
    const users = await readData(USERS_FILE);
    const userIndex = users.findIndex(u => u.id === req.params.id);
    
    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (users[userIndex].role === 'admin') {
      return res.status(400).json({ error: 'Cannot ban admin users' });
    }
    
    const banExpires = days ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString() : null;
    
    users[userIndex].banned = true;
    users[userIndex].banExpires = banExpires;
    users[userIndex].banReason = reason || 'No reason provided';
    
    await writeData(USERS_FILE, users);
    
    res.json({
      message: banExpires ? `User banned for ${days} days` : 'User permanently banned',
      user: {
        id: users[userIndex].id,
        username: users[userIndex].username,
        banned: users[userIndex].banned,
        banExpires: users[userIndex].banExpires,
        banReason: users[userIndex].banReason
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Unban user (admin only)
app.post('/api/admin/users/:id/unban', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await readData(USERS_FILE);
    const userIndex = users.findIndex(u => u.id === req.params.id);
    
    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    users[userIndex].banned = false;
    users[userIndex].banExpires = null;
    users[userIndex].banReason = null;
    
    await writeData(USERS_FILE, users);
    
    res.json({
      message: 'User unbanned successfully',
      user: {
        id: users[userIndex].id,
        username: users[userIndex].username,
        banned: false
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Make user admin (admin only)
app.post('/api/admin/users/:id/make-admin', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await readData(USERS_FILE);
    const userIndex = users.findIndex(u => u.id === req.params.id);
    
    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    users[userIndex].role = 'admin';
    await writeData(USERS_FILE, users);
    
    res.json({
      message: 'User promoted to admin',
      user: {
        id: users[userIndex].id,
        username: users[userIndex].username,
        role: 'admin'
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update user role (admin only)
app.put('/api/admin/users/:id/role', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    const users = await readData(USERS_FILE);
    const userIndex = users.findIndex(u => u.id === req.params.id);
    
    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    
    // Prevent demoting the last admin
    if (users[userIndex].role === 'admin' && role === 'user') {
      const adminCount = users.filter(u => u.role === 'admin' && u.id !== users[userIndex].id).length;
      if (adminCount === 0) {
        return res.status(400).json({ error: 'Cannot demote the last admin' });
      }
    }
    
    users[userIndex].role = role;
    await writeData(USERS_FILE, users);
    
    res.json({
      message: 'User role updated successfully',
      user: {
        id: users[userIndex].id,
        username: users[userIndex].username,
        role: users[userIndex].role
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update user settings (admin only)
app.put('/api/admin/users/:id/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const settings = req.body;
    const users = await readData(USERS_FILE);
    const userIndex = users.findIndex(u => u.id === req.params.id);
    
    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (!users[userIndex].settings) {
      users[userIndex].settings = {};
    }
    
    Object.assign(users[userIndex].settings, settings);
    await writeData(USERS_FILE, users);
    
    res.json({
      message: 'User settings updated successfully',
      user: {
        id: users[userIndex].id,
        username: users[userIndex].username,
        settings: users[userIndex].settings
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get admin stats
app.get('/api/admin/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);
    const transactions = await readData(TRANSACTIONS_FILE);
    const disputes = await readData(DISPUTES_FILE);
    const escrowData = await readData(ESCROW_FILE);
    const messages = await readData(MESSAGES_FILE);
    
    const stats = {
      totalUsers: users.length,
      totalAdmins: users.filter(u => u.role === 'admin').length,
      bannedUsers: users.filter(u => u.banned).length,
      totalProducts: products.length,
      availableProducts: products.filter(p => p.status === 'available').length,
      disabledProducts: products.filter(p => p.status === 'disabled').length,
      soldProducts: products.filter(p => p.status === 'sold').length,
      totalTransactions: transactions.length,
      pendingPaymentTransactions: transactions.filter(t => t.status === 'pending_payment').length,
      paidEscrowTransactions: transactions.filter(t => t.status === 'paid_escrow').length,
      inDisputeTransactions: transactions.filter(t => t.status === 'in_dispute').length,
      releasedTransactions: transactions.filter(t => t.status === 'released').length,
      refundedTransactions: transactions.filter(t => t.status === 'refunded').length,
      openDisputes: disputes.filter(d => d.status === 'open').length,
      totalEscrowAmount: escrowData
        .filter(e => e.status === 'paid_escrow' || e.status === 'in_dispute')
        .reduce((sum, e) => sum + e.amount, 0),
      flaggedMessages: messages.filter(m => m.flagged).length,
      totalMessages: messages.length
    };
    
    // Calculate total fees collected
    const fees = await readData(FEES_FILE);
    stats.totalFeesCollected = fees.reduce((sum, f) => sum + f.amount, 0);
    stats.totalFeeTransactions = fees.length;
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all chats (admin only)
app.get('/api/admin/chats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { search, userId, flagged } = req.query;
    const messages = await readData(MESSAGES_FILE);
    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);

    let allMessages = messages;

    // Filter by user
    if (userId) {
      allMessages = allMessages.filter(m =>
        m.senderId === userId || m.receiverId === userId
      );
    }

    // Filter flagged messages
    if (flagged === 'true') {
      allMessages = allMessages.filter(m => m.flagged);
    }

    // Search by content
    if (search) {
      const searchLower = search.toLowerCase();
      allMessages = allMessages.filter(m =>
        m.content.toLowerCase().includes(searchLower)
      );
    }

    // Enrich with user and product info
    const enrichedMessages = allMessages.map(msg => {
      const sender = users.find(u => u.id === msg.senderId);
      const receiver = users.find(u => u.id === msg.receiverId);
      const product = msg.productId ? products.find(p => p.id === msg.productId) : null;

      return {
        ...msg,
        sender: sender ? {
          id: sender.id,
          username: sender.username,
          email: sender.email
        } : null,
        receiver: receiver ? {
          id: receiver.id,
          username: receiver.username,
          email: receiver.email
        } : null,
        product: product ? {
          id: product.id,
          title: product.title,
          price: product.price
        } : null
      };
    });

    enrichedMessages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(enrichedMessages);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get conversations (admin only)
app.get('/api/admin/conversations', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const messages = await readData(MESSAGES_FILE);
    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);

    // Group by conversation
    const conversationsMap = new Map();
    
    messages.forEach(msg => {
      const user1Id = msg.senderId;
      const user2Id = msg.receiverId;
      const key = `${msg.productId || 'general'}-${[user1Id, user2Id].sort().join('-')}`;

      if (!conversationsMap.has(key) || new Date(msg.createdAt) > new Date(conversationsMap.get(key).lastMessage.createdAt)) {
        const user1 = users.find(u => u.id === user1Id);
        const user2 = users.find(u => u.id === user2Id);
        const product = msg.productId ? products.find(p => p.id === msg.productId) : null;

        conversationsMap.set(key, {
          id: key,
          user1: user1 ? {
            id: user1.id,
            username: user1.username,
            email: user1.email
          } : null,
          user2: user2 ? {
            id: user2.id,
            username: user2.username,
            email: user2.email
          } : null,
          product: product ? {
            id: product.id,
            title: product.title,
            price: product.price
          } : null,
          lastMessage: msg,
          messageCount: messages.filter(m =>
            ((m.senderId === user1Id && m.receiverId === user2Id) ||
             (m.senderId === user2Id && m.receiverId === user1Id)) &&
            (m.productId === msg.productId || (!m.productId && !msg.productId))
          ).length,
          flaggedCount: messages.filter(m =>
            ((m.senderId === user1Id && m.receiverId === user2Id) ||
             (m.senderId === user2Id && m.receiverId === user1Id)) &&
            (m.productId === msg.productId || (!m.productId && !msg.productId)) &&
            m.flagged
          ).length
        });
      }
    });

    const conversations = Array.from(conversationsMap.values());
    conversations.sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));

    res.json(conversations);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get specific conversation (admin only)
app.get('/api/admin/chats/:conversationId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const messages = await readData(MESSAGES_FILE);
    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);

    // Parse conversation ID (format: productId-user1Id-user2Id or general-user1Id-user2Id)
    const parts = conversationId.split('-');
    const productId = parts[0] === 'general' ? null : parts[0];
    const userIds = parts.slice(1);

    const conversationMessages = messages.filter(m =>
      ((m.senderId === userIds[0] && m.receiverId === userIds[1]) ||
       (m.senderId === userIds[1] && m.receiverId === userIds[0])) &&
      (m.productId === productId || (!m.productId && !productId))
    );

    const enrichedMessages = conversationMessages.map(msg => {
      const sender = users.find(u => u.id === msg.senderId);
      const receiver = users.find(u => u.id === msg.receiverId);
      const product = msg.productId ? products.find(p => p.id === msg.productId) : null;

      return {
        ...msg,
        sender: sender ? {
          id: sender.id,
          username: sender.username,
          email: sender.email
        } : null,
        receiver: receiver ? {
          id: receiver.id,
          username: receiver.username,
          email: receiver.email
        } : null,
        product: product ? {
          id: product.id,
          title: product.title
        } : null
      };
    });

    enrichedMessages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    res.json(enrichedMessages);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Flag message (admin only)
app.post('/api/admin/chats/:messageId/flag', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const messages = await readData(MESSAGES_FILE);
    const messageIndex = messages.findIndex(m => m.id === req.params.messageId);

    if (messageIndex === -1) {
      return res.status(404).json({ error: 'Message not found' });
    }

    messages[messageIndex].flagged = true;
    messages[messageIndex].flaggedBy = req.user.id;
    messages[messageIndex].flaggedAt = new Date().toISOString();

    await writeData(MESSAGES_FILE, messages);

    res.json({
      message: 'Message flagged successfully',
      message: messages[messageIndex]
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Unflag message (admin only)
app.post('/api/admin/chats/:messageId/unflag', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const messages = await readData(MESSAGES_FILE);
    const messageIndex = messages.findIndex(m => m.id === req.params.messageId);

    if (messageIndex === -1) {
      return res.status(404).json({ error: 'Message not found' });
    }

    messages[messageIndex].flagged = false;
    messages[messageIndex].flaggedBy = null;
    messages[messageIndex].flaggedAt = null;

    await writeData(MESSAGES_FILE, messages);

    res.json({
      message: 'Message unflagged successfully',
      message: messages[messageIndex]
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all disputes (admin only)
app.get('/api/admin/disputes', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const disputes = await readData(DISPUTES_FILE);
    const transactions = await readData(TRANSACTIONS_FILE);
    const users = await readData(USERS_FILE);
    const products = await readData(PRODUCTS_FILE);

    const enrichedDisputes = disputes.map(dispute => {
      const transaction = transactions.find(t => t.id === dispute.transactionId);
      const opener = users.find(u => u.id === dispute.openedBy);
      const product = transaction ? products.find(p => p.id === transaction.productId) : null;

      return {
        ...dispute,
        transaction: transaction ? {
          id: transaction.id,
          amount: transaction.amount,
          buyerId: transaction.buyerId,
          sellerId: transaction.sellerId
        } : null,
        openedByUser: opener ? {
          id: opener.id,
          username: opener.username,
          email: opener.email
        } : null,
        product: product ? {
          id: product.id,
          title: product.title
        } : null
      };
    });

    enrichedDisputes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(enrichedDisputes);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Resolve dispute (admin only)
app.put('/api/admin/disputes/:id/resolve', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { resolution, adminNotes } = req.body;

    if (!resolution || !['approve', 'refund'].includes(resolution)) {
      return res.status(400).json({ error: 'Valid resolution (approve or refund) is required' });
    }

    const disputes = await readData(DISPUTES_FILE);
    const disputeIndex = disputes.findIndex(d => d.id === req.params.id);

    if (disputeIndex === -1) {
      return res.status(404).json({ error: 'Dispute not found' });
    }

    if (disputes[disputeIndex].status !== 'open') {
      return res.status(400).json({ error: 'Dispute is already resolved' });
    }

    const dispute = disputes[disputeIndex];
    const transactions = await readData(TRANSACTIONS_FILE);
    const transactionIndex = transactions.findIndex(t => t.id === dispute.transactionId);

    if (transactionIndex === -1) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const transaction = transactions[transactionIndex];
    const escrowData = await readData(ESCROW_FILE);
    const escrowIndex = escrowData.findIndex(e => e.transactionId === transaction.id);
    const balances = await readData(BALANCES_FILE);

    // Update dispute
    disputes[disputeIndex].status = 'resolved';
    disputes[disputeIndex].resolution = resolution;
    disputes[disputeIndex].adminNotes = adminNotes || '';
    disputes[disputeIndex].resolvedAt = new Date().toISOString();
    disputes[disputeIndex].resolvedBy = req.user.id;

    if (resolution === 'approve') {
      // Release funds to seller
      transactions[transactionIndex].status = 'released';
      transactions[transactionIndex].updatedAt = new Date().toISOString();

      if (escrowIndex >= 0) {
        escrowData[escrowIndex].status = 'released';
        escrowData[escrowIndex].releasedAt = new Date().toISOString();
      }

      // Add to seller balance (after platform fee)
      const sellerAmount = transaction.sellerAmount || (transaction.amount - (transaction.amount * 0.0075));
      const platformFee = transaction.platformFee || (transaction.amount * 0.0075);
      
      let sellerBalance = balances.find(b => b.userId === transaction.sellerId);
      if (!sellerBalance) {
        sellerBalance = {
          userId: transaction.sellerId,
          balance: 0.00,
          pendingWithdrawal: 0.00,
          totalEarned: 0.00,
          transactions: []
        };
        balances.push(sellerBalance);
      }

      sellerBalance.balance += sellerAmount;
      sellerBalance.totalEarned += sellerAmount;
      sellerBalance.transactions.push({
        id: uuidv4(),
        type: 'escrow_release',
        amount: sellerAmount,
        transactionId: transaction.id,
        createdAt: new Date().toISOString()
      });

      // Record platform fee
      const fees = await readData(FEES_FILE);
      fees.push({
        id: uuidv4(),
        transactionId: transaction.id,
        amount: platformFee,
        type: 'transaction_fee',
        createdAt: new Date().toISOString()
      });
      await writeData(FEES_FILE, fees);

    } else if (resolution === 'refund') {
      // Refund to buyer
      transactions[transactionIndex].status = 'refunded';
      transactions[transactionIndex].updatedAt = new Date().toISOString();

      if (escrowIndex >= 0) {
        escrowData[escrowIndex].status = 'refunded';
        escrowData[escrowIndex].refundedAt = new Date().toISOString();
      }

      // Refund to buyer balance (if they have one, otherwise just mark as refunded)
      let buyerBalance = balances.find(b => b.userId === transaction.buyerId);
      if (!buyerBalance) {
        buyerBalance = {
          userId: transaction.buyerId,
          balance: 0.00,
          pendingWithdrawal: 0.00,
          totalEarned: 0.00,
          transactions: []
        };
        balances.push(buyerBalance);
      }

      buyerBalance.balance += transaction.amount;
      buyerBalance.transactions.push({
        id: uuidv4(),
        type: 'refund',
        amount: transaction.amount,
        transactionId: transaction.id,
        createdAt: new Date().toISOString()
      });
    }

    await writeData(DISPUTES_FILE, disputes);
    await writeData(TRANSACTIONS_FILE, transactions);
    await writeData(ESCROW_FILE, escrowData);
    await writeData(BALANCES_FILE, balances);

    res.json({
      message: `Dispute resolved: ${resolution}`,
      dispute: disputes[disputeIndex]
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get platform fees (admin only)
app.get('/api/admin/fees', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const fees = await readData(FEES_FILE);
    const transactions = await readData(TRANSACTIONS_FILE);
    
    const enrichedFees = fees.map(fee => {
      const transaction = transactions.find(t => t.id === fee.transactionId);
      return {
        ...fee,
        transaction: transaction ? {
          id: transaction.id,
          amount: transaction.amount,
          buyerId: transaction.buyerId,
          sellerId: transaction.sellerId
        } : null
      };
    });
    
    const totalFees = fees.reduce((sum, f) => sum + f.amount, 0);
    
    res.json({
      fees: enrichedFees.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
      totalFees: totalFees,
      totalTransactions: fees.length
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Admin resolve transaction (manual release/refund)
app.put('/api/admin/transactions/:id/resolve', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { action } = req.body; // 'release' or 'refund'

    if (!action || !['release', 'refund'].includes(action)) {
      return res.status(400).json({ error: 'Valid action (release or refund) is required' });
    }

    const transactions = await readData(TRANSACTIONS_FILE);
    const transactionIndex = transactions.findIndex(t => t.id === req.params.id);

    if (transactionIndex === -1) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const transaction = transactions[transactionIndex];

    if (transaction.status !== 'paid_escrow' && transaction.status !== 'in_dispute') {
      return res.status(400).json({ error: 'Transaction is not in escrow or dispute' });
    }

    const escrowData = await readData(ESCROW_FILE);
    const escrowIndex = escrowData.findIndex(e => e.transactionId === transaction.id);
    const balances = await readData(BALANCES_FILE);

    if (action === 'release') {
      transactions[transactionIndex].status = 'released';
      transactions[transactionIndex].updatedAt = new Date().toISOString();

      if (escrowIndex >= 0) {
        escrowData[escrowIndex].status = 'released';
        escrowData[escrowIndex].releasedAt = new Date().toISOString();
      }

      // Add to seller balance (after platform fee)
      const sellerAmount = transaction.sellerAmount || (transaction.amount - (transaction.amount * 0.0075));
      const platformFee = transaction.platformFee || (transaction.amount * 0.0075);
      
      let sellerBalance = balances.find(b => b.userId === transaction.sellerId);
      if (!sellerBalance) {
        sellerBalance = {
          userId: transaction.sellerId,
          balance: 0.00,
          pendingWithdrawal: 0.00,
          totalEarned: 0.00,
          transactions: []
        };
        balances.push(sellerBalance);
      }

      sellerBalance.balance += sellerAmount;
      sellerBalance.totalEarned += sellerAmount;
      sellerBalance.transactions.push({
        id: uuidv4(),
        type: 'escrow_release',
        amount: sellerAmount,
        transactionId: transaction.id,
        createdAt: new Date().toISOString()
      });

      // Record platform fee
      const fees = await readData(FEES_FILE);
      fees.push({
        id: uuidv4(),
        transactionId: transaction.id,
        amount: platformFee,
        type: 'transaction_fee',
        createdAt: new Date().toISOString()
      });
      await writeData(FEES_FILE, fees);

    } else if (action === 'refund') {
      transactions[transactionIndex].status = 'refunded';
      transactions[transactionIndex].updatedAt = new Date().toISOString();

      if (escrowIndex >= 0) {
        escrowData[escrowIndex].status = 'refunded';
        escrowData[escrowIndex].refundedAt = new Date().toISOString();
      }

      // Refund to buyer
      let buyerBalance = balances.find(b => b.userId === transaction.buyerId);
      if (!buyerBalance) {
        buyerBalance = {
          userId: transaction.buyerId,
          balance: 0.00,
          pendingWithdrawal: 0.00,
          totalEarned: 0.00,
          transactions: []
        };
        balances.push(buyerBalance);
      }

      buyerBalance.balance += transaction.amount;
      buyerBalance.transactions.push({
        id: uuidv4(),
        type: 'refund',
        amount: transaction.amount,
        transactionId: transaction.id,
        createdAt: new Date().toISOString()
      });
    }

    await writeData(TRANSACTIONS_FILE, transactions);
    await writeData(ESCROW_FILE, escrowData);
    await writeData(BALANCES_FILE, balances);

    res.json({
      message: `Transaction ${action}ed successfully`,
      transaction: transactions[transactionIndex]
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== RATING ROUTES ====================

// Create or update rating
app.post('/api/ratings', authenticateToken, async (req, res) => {
  try {
    const { userId, rating, comment, transactionId } = req.body;

    if (!userId || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Valid userId and rating (1-5) are required' });
    }

    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Cannot rate yourself' });
    }

    const users = await readData(USERS_FILE);
    const ratedUser = users.find(u => u.id === userId);
    
    if (!ratedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const ratings = await readData(RATINGS_FILE);
    
    // Check if user already rated this person
    const existingRatingIndex = ratings.findIndex(
      r => r.raterId === req.user.id && r.userId === userId
    );

    const ratingData = {
      id: existingRatingIndex >= 0 ? ratings[existingRatingIndex].id : uuidv4(),
      userId,
      raterId: req.user.id,
      rating: parseInt(rating),
      comment: comment || '',
      transactionId: transactionId || null,
      createdAt: existingRatingIndex >= 0 
        ? ratings[existingRatingIndex].createdAt 
        : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (existingRatingIndex >= 0) {
      ratings[existingRatingIndex] = ratingData;
    } else {
      ratings.push(ratingData);
    }

    await writeData(RATINGS_FILE, ratings);

    // Calculate and update user's average rating
    const userRatings = ratings.filter(r => r.userId === userId);
    const averageRating = userRatings.reduce((sum, r) => sum + r.rating, 0) / userRatings.length;
    
    const userIndex = users.findIndex(u => u.id === userId);
    if (userIndex >= 0) {
      users[userIndex].profile.rating = parseFloat(averageRating.toFixed(2));
      users[userIndex].profile.totalRatings = userRatings.length;
      await writeData(USERS_FILE, users);
    }

    // Populate rater info
    const rater = users.find(u => u.id === req.user.id);
    res.status(existingRatingIndex >= 0 ? 200 : 201).json({
      ...ratingData,
      rater: rater ? {
        id: rater.id,
        username: rater.username
      } : null
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get ratings for a user
app.get('/api/ratings/user/:userId', async (req, res) => {
  try {
    const ratings = await readData(RATINGS_FILE);
    const users = await readData(USERS_FILE);
    
    const userRatings = ratings
      .filter(r => r.userId === req.params.userId)
      .map(rating => {
        const rater = users.find(u => u.id === rating.raterId);
        return {
          ...rating,
          rater: rater ? {
            id: rater.id,
            username: rater.username
          } : null
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(userRatings);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get average rating for a user
app.get('/api/ratings/user/:userId/average', async (req, res) => {
  try {
    const ratings = await readData(RATINGS_FILE);
    const userRatings = ratings.filter(r => r.userId === req.params.userId);
    
    if (userRatings.length === 0) {
      return res.json({
        average: 0,
        count: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
      });
    }

    const average = userRatings.reduce((sum, r) => sum + r.rating, 0) / userRatings.length;
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    userRatings.forEach(r => distribution[r.rating]++);

    res.json({
      average: parseFloat(average.toFixed(2)),
      count: userRatings.length,
      distribution
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get rating by current user for a specific user
app.get('/api/ratings/user/:userId/my-rating', authenticateToken, async (req, res) => {
  try {
    const ratings = await readData(RATINGS_FILE);
    const rating = ratings.find(
      r => r.raterId === req.user.id && r.userId === req.params.userId
    );

    if (!rating) {
      return res.json(null);
    }

    res.json(rating);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== ESCROW AUTO-RELEASE SCHEDULER ====================

// Function to check and release escrow funds
async function checkAndReleaseEscrow() {
  try {
    const transactions = await readData(TRANSACTIONS_FILE);
    const escrowData = await readData(ESCROW_FILE);
    const balances = await readData(BALANCES_FILE);
    const disputes = await readData(DISPUTES_FILE);

    const now = new Date();
    let releasedCount = 0;

    for (const escrow of escrowData) {
      // Only process paid escrow transactions that are not in dispute
      if (escrow.status !== 'paid_escrow') continue;

      const transaction = transactions.find(t => t.id === escrow.transactionId);
      if (!transaction) continue;

      // Check if there's an open dispute
      const hasOpenDispute = disputes.some(
        d => d.transactionId === transaction.id && d.status === 'open'
      );

      if (hasOpenDispute) continue;

      // Check if hold period has passed
      const holdUntil = new Date(escrow.holdUntil);
      if (holdUntil <= now) {
        // Release funds to seller
        const transactionIndex = transactions.findIndex(t => t.id === transaction.id);
        if (transactionIndex >= 0) {
          transactions[transactionIndex].status = 'released';
          transactions[transactionIndex].updatedAt = new Date().toISOString();
        }

        const escrowIndex = escrowData.findIndex(e => e.transactionId === transaction.id);
        if (escrowIndex >= 0) {
          escrowData[escrowIndex].status = 'released';
          escrowData[escrowIndex].releasedAt = new Date().toISOString();
        }

        // Add to seller balance (after platform fee)
        const sellerAmount = transaction.sellerAmount || (transaction.amount - (transaction.amount * 0.0075));
        const platformFee = transaction.platformFee || (transaction.amount * 0.0075);
        
        let sellerBalance = balances.find(b => b.userId === transaction.sellerId);
        if (!sellerBalance) {
          sellerBalance = {
            userId: transaction.sellerId,
            balance: 0.00,
            pendingWithdrawal: 0.00,
            totalEarned: 0.00,
            transactions: []
          };
          balances.push(sellerBalance);
        }

        sellerBalance.balance += sellerAmount;
        sellerBalance.totalEarned += sellerAmount;
        sellerBalance.transactions.push({
          id: uuidv4(),
          type: 'escrow_release',
          amount: sellerAmount,
          transactionId: transaction.id,
          createdAt: new Date().toISOString()
        });

        // Record platform fee
        const fees = await readData(FEES_FILE);
        fees.push({
          id: uuidv4(),
          transactionId: transaction.id,
          amount: platformFee,
          type: 'transaction_fee',
          createdAt: new Date().toISOString()
        });
        await writeData(FEES_FILE, fees);

        releasedCount++;
      }
    }

    if (releasedCount > 0) {
      await writeData(TRANSACTIONS_FILE, transactions);
      await writeData(ESCROW_FILE, escrowData);
      await writeData(BALANCES_FILE, balances);
      console.log(`Auto-released ${releasedCount} escrow transaction(s)`);
    }
  } catch (error) {
    console.error('Error in escrow auto-release:', error);
  }
}

// Run escrow check every hour
setInterval(checkAndReleaseEscrow, 60 * 60 * 1000);
// Also run immediately on startup
checkAndReleaseEscrow();

// Serve React app for all non-API routes (production)
if (fsSync.existsSync(frontendPath)) {
  app.get('*', (req, res) => {
    // Don't serve frontend for API routes
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  if (fsSync.existsSync(frontendPath)) {
    console.log('Frontend build detected - serving static files');
  }
  console.log('Escrow auto-release scheduler started (runs every hour)');
});




