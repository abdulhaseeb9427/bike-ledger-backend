import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import accountRoutes from './routes/accountRoutes.js';
import bikeRoutes from './routes/bikeRoutes.js';
import creditRoutes from './routes/creditRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import bankRoutes from './routes/bankRoutes.js';
import authRoutes from './routes/authRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import logger from './utils/logger.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.UPLOAD_TYPE === 'local') {
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
}

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bike-ledger');
    logger.info(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error('Error connecting to MongoDB:', error.message);
    process.exit(1);
  }
};

connectDB();

app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/bikes', bikeRoutes);
app.use('/api/credits', creditRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/bank', bankRoutes);
app.use('/api/upload', uploadRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Bike Ledger API is running' });
});

app.use((err, req, res, next) => {
  logger.error('Error:', err.stack);
  res.status(500).json({ 
    success: false, 
    message: err.message || 'Something went wrong!',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

