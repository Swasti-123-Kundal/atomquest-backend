import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { db } from './config/db.js';
import { seedDatabase } from './utils/seeder.js';

import authRoutes from './routes/auth.js';
import goalRoutes from './routes/goals.js';
import managerRoutes from './routes/manager.js';
import adminRoutes from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Routing
app.use('/api/auth', authRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/manager', managerRoutes);
app.use('/api/admin', adminRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    databaseMode: global.isMockDB ? 'Offline Local JSON Mock' : 'MongoDB Atlas Connected'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]:', err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error'
  });
});

// Database and Server Startup
const startServer = async () => {
  try {
    // 1. Connect to Database (real or local fallback)
    await db.connect();

    // 2. Proactive Database Seeding: Seed if no users exist
    const userCount = await db.User.countDocuments();
    if (userCount === 0) {
      console.log('No users found in database. Initializing pre-seeded environment data...');
      await seedDatabase();
    } else {
      console.log(`Database is already initialized with ${userCount} users. Skipping seeder.`);
    }

    // 3. Start server
    app.listen(PORT, () => {
      console.log('====================================================');
      console.log(`🚀 Server is flying on port ${PORT}`);
      console.log(`📡 URL: http://localhost:${PORT}`);
      console.log(`🩺 Health check: http://localhost:${PORT}/health`);
      console.log('====================================================');
    });
  } catch (err) {
    console.error('Server startup crashed:', err.stack);
    process.exit(1);
  }
};

startServer();
export default app;
