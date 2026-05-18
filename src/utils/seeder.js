import bcrypt from 'bcryptjs';
import { db, saveMockData, mockData } from '../config/db.js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

import mongoose from 'mongoose';

const seedDatabase = async () => {
  console.log('Seeding database...');
  
  // Encrypt passwords
  const salt = bcrypt.genSaltSync(10);
  const adminPassword = bcrypt.hashSync('Admin@123', salt);
  const userPassword = bcrypt.hashSync('Password@123', salt);

  // Pre-generate valid ObjectIDs for all accounts to satisfy eager Mongoose validation
  const adminId = new mongoose.Types.ObjectId();
  const manager1Id = new mongoose.Types.ObjectId();
  const manager2Id = new mongoose.Types.ObjectId();
  const employee1Id = new mongoose.Types.ObjectId();
  const employee2Id = new mongoose.Types.ObjectId();
  const employee3Id = new mongoose.Types.ObjectId();
  const employee4Id = new mongoose.Types.ObjectId();

  const usersList = [
    // Admin
    {
      _id: adminId,
      name: 'HR Director Sarah',
      email: 'admin@company.com',
      password: adminPassword,
      role: 'admin',
      managerId: null,
      department: 'Human Resources',
      designation: 'HR Director'
    },
    // Managers
    {
      _id: manager1Id,
      name: 'Manager Marcus (Tech)',
      email: 'manager1@company.com',
      password: userPassword,
      role: 'manager',
      managerId: null,
      department: 'Engineering',
      designation: 'Engineering Manager'
    },
    {
      _id: manager2Id,
      name: 'Manager Mia (Product)',
      email: 'manager2@company.com',
      password: userPassword,
      role: 'manager',
      managerId: null,
      department: 'Product Management',
      designation: 'Product Director'
    },
    // Employees reporting to Marcus
    {
      _id: employee1Id,
      name: 'Employee Ethan (Frontend)',
      email: 'employee1@company.com',
      password: userPassword,
      role: 'employee',
      managerId: manager1Id,
      department: 'Engineering',
      designation: 'Senior UI Engineer'
    },
    {
      _id: employee2Id,
      name: 'Employee Elena (Backend)',
      email: 'employee2@company.com',
      password: userPassword,
      role: 'employee',
      managerId: manager1Id,
      department: 'Engineering',
      designation: 'Backend Architect'
    },
    // Employees reporting to Mia
    {
      _id: employee3Id,
      name: 'Employee Emma (UX)',
      email: 'employee3@company.com',
      password: userPassword,
      role: 'employee',
      managerId: manager2Id,
      department: 'Product Management',
      designation: 'Lead Product Designer'
    },
    {
      _id: employee4Id,
      name: 'Employee Eric (PO)',
      email: 'employee4@company.com',
      password: userPassword,
      role: 'employee',
      managerId: manager2Id,
      department: 'Product Management',
      designation: 'Product Manager'
    }
  ];

  if (global.isMockDB) {
    console.log('Seeding in MOCK JSON database mode...');
    
    // Clear and initialize mockData
    mockData.users = [];
    mockData.goals = [];
    mockData.sharedgoals = [];
    mockData.auditlogs = [];

    // 1. Seed users
    const createdUsers = usersList.map(u => ({
      ...u,
      _id: u._id.toString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }));

    mockData.users = createdUsers;

    // 2. Seed some sample goals for Ethan (employee1)
    const ethan = createdUsers.find(u => u.email === 'employee1@company.com');
    const manager1 = createdUsers.find(u => u.email === 'manager1@company.com');
    
    const sampleGoals = [
      {
        _id: new mongoose.Types.ObjectId().toString(),
        employeeId: ethan._id,
        thrustArea: 'Operational Excellence',
        title: 'Revamp Dashboard Response Times',
        description: 'Optimize queries and configure global CDNs to reduce frontend latency from 1.2s to 300ms.',
        target: 'Latency under 300ms across 95% of active users',
        actual: '60',
        weightage: 40,
        uom: 'Percentage',
        status: 'On Track',
        approvalStatus: 'Approved',
        managerComment: '[Check-in 5/10/2026]: Latency has improved to 450ms. Good progress!',
        isShared: false,
        sharedGoalId: null,
        isLocked: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        quarterlyUpdates: [
          { quarter: 'Q1', comment: 'Initial benchmark reports finalized.', progress: 15, updatedAt: new Date().toISOString() },
          { quarter: 'Q2', comment: 'Added bundle analyzer and lazy loaded modules. Response is down to 500ms.', progress: 60, updatedAt: new Date().toISOString() },
          { quarter: 'Q3', comment: '', progress: 0, updatedAt: new Date().toISOString() },
          { quarter: 'Q4', comment: '', progress: 0, updatedAt: new Date().toISOString() }
        ]
      },
      {
        _id: new mongoose.Types.ObjectId().toString(),
        employeeId: ethan._id,
        thrustArea: 'Customer Centricity',
        title: 'Design and Ship Goal Workspace',
        description: 'Build premium dark-mode portal supporting role-based filters and seamless Excel reports.',
        target: '100% production rollout with positive CSAT feedback',
        actual: '100',
        weightage: 30,
        uom: 'Milestone',
        status: 'Completed',
        approvalStatus: 'Approved',
        managerComment: 'Outstanding job on the visual styles and local database fallbacks! Completed.',
        isShared: false,
        sharedGoalId: null,
        isLocked: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        quarterlyUpdates: [
          { quarter: 'Q1', comment: 'Designs approved.', progress: 50, updatedAt: new Date().toISOString() },
          { quarter: 'Q2', comment: 'Frontend fully built and integrated.', progress: 100, updatedAt: new Date().toISOString() },
          { quarter: 'Q3', comment: '', progress: 0, updatedAt: new Date().toISOString() },
          { quarter: 'Q4', comment: '', progress: 0, updatedAt: new Date().toISOString() }
        ]
      },
      {
        _id: new mongoose.Types.ObjectId().toString(),
        employeeId: ethan._id,
        thrustArea: 'People & Culture',
        title: 'Mentor Junior Frontends',
        description: 'Conduct weekly pair programming reviews and guide onboarding process for 2 engineers.',
        target: 'Successful standalone tasks delivery by both juniors',
        actual: '20',
        weightage: 30,
        uom: 'Numeric',
        status: 'Not Started',
        approvalStatus: 'Draft',
        managerComment: '',
        isShared: false,
        sharedGoalId: null,
        isLocked: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        quarterlyUpdates: [
          { quarter: 'Q1', comment: 'Onboarded successfully.', progress: 20, updatedAt: new Date().toISOString() },
          { quarter: 'Q2', comment: '', progress: 0, updatedAt: new Date().toISOString() },
          { quarter: 'Q3', comment: '', progress: 0, updatedAt: new Date().toISOString() },
          { quarter: 'Q4', comment: '', progress: 0, updatedAt: new Date().toISOString() }
        ]
      }
    ];

    mockData.goals = sampleGoals;

    // 3. Seed some Audit Logs
    mockData.auditlogs = [
      {
        _id: new mongoose.Types.ObjectId().toString(),
        actorId: ethan._id,
        actorName: ethan.name,
        actorRole: ethan.role,
        action: 'GOAL_CREATE',
        details: 'Created goal "Revamp Dashboard Response Times" with weightage 40%',
        entityId: mockData.goals[0]._id,
        entityType: 'Goal',
        timestamp: new Date(Date.now() - 3600000 * 2).toISOString()
      },
      {
        _id: new mongoose.Types.ObjectId().toString(),
        actorId: manager1._id,
        actorName: manager1.name,
        actorRole: manager1.role,
        action: 'GOAL_APPROVE',
        details: 'Approved goal "Revamp Dashboard Response Times" and locked it.',
        entityId: mockData.goals[0]._id,
        entityType: 'Goal',
        timestamp: new Date(Date.now() - 3600000).toISOString()
      }
    ];

    saveMockData();
    console.log('✅ Mock JSON database seeded successfully with Org Chart, Sample Goals & Audit Logs!');
  } else {
    // MongoDB mode seeding
    try {
      // Clean collections
      await db.User.deleteMany({});
      await db.Goal.deleteMany({});
      await db.SharedGoal.deleteMany({});
      await db.AuditLog.deleteMany({});

      // Create users in MongoDB
      const dbUsers = [];
      for (const u of usersList) {
        const created = await db.User.create(u);
        dbUsers.push(created);
      }

      const dbEthan = dbUsers.find(u => u.email === 'employee1@company.com');
      const dbManager1 = dbUsers.find(u => u.email === 'manager1@company.com');
      
      // Seed Ethan's goals in MongoDB
      const g1 = await db.Goal.create({
        employeeId: dbEthan._id,
        thrustArea: 'Operational Excellence',
        title: 'Revamp Dashboard Response Times',
        description: 'Optimize queries and configure CDNs to reduce frontend latency from 1.2s to 300ms.',
        target: 'Latency under 300ms across 95% of active users',
        actual: '60',
        weightage: 40,
        uom: 'Percentage',
        status: 'On Track',
        approvalStatus: 'Approved',
        managerComment: '[Check-in 5/10/2026]: Latency has improved to 450ms. Good progress!',
        isShared: false,
        isLocked: true,
        quarterlyUpdates: [
          { quarter: 'Q1', comment: 'Initial benchmark reports finalized.', progress: 15 },
          { quarter: 'Q2', comment: 'Added bundle analyzer and lazy loaded modules.', progress: 60 },
          { quarter: 'Q3', comment: '', progress: 0 },
          { quarter: 'Q4', comment: '', progress: 0 }
        ]
      });

      const g2 = await db.Goal.create({
        employeeId: dbEthan._id,
        thrustArea: 'Customer Centricity',
        title: 'Design and Ship Goal Workspace',
        description: 'Build premium dark-mode portal supporting role-based filters and seamless Excel reports.',
        target: '100% production rollout with positive CSAT feedback',
        actual: '100',
        weightage: 30,
        uom: 'Milestone',
        status: 'Completed',
        approvalStatus: 'Approved',
        managerComment: 'Outstanding job on the visual styles and local database fallbacks! Completed.',
        isShared: false,
        isLocked: true,
        quarterlyUpdates: [
          { quarter: 'Q1', comment: 'Designs approved.', progress: 50 },
          { quarter: 'Q2', comment: 'Frontend fully built and integrated.', progress: 100 },
          { quarter: 'Q3', comment: '', progress: 0 },
          { quarter: 'Q4', comment: '', progress: 0 }
        ]
      });

      const g3 = await db.Goal.create({
        employeeId: dbEthan._id,
        thrustArea: 'People & Culture',
        title: 'Mentor Junior Frontends',
        description: 'Conduct weekly pair programming reviews and guide onboarding process for 2 engineers.',
        target: 'Successful standalone tasks delivery by both juniors',
        actual: '20',
        weightage: 30,
        uom: 'Numeric',
        status: 'Not Started',
        approvalStatus: 'Draft',
        managerComment: '',
        isShared: false,
        isLocked: false,
        quarterlyUpdates: [
          { quarter: 'Q1', comment: 'Onboarded successfully.', progress: 20 },
          { quarter: 'Q2', comment: '', progress: 0 },
          { quarter: 'Q3', comment: '', progress: 0 },
          { quarter: 'Q4', comment: '', progress: 0 }
        ]
      });

      // Create Audit Logs in MongoDB
      await db.AuditLog.create({
        actorId: dbEthan._id,
        actorName: dbEthan.name,
        actorRole: dbEthan.role,
        action: 'GOAL_CREATE',
        details: 'Created goal "Revamp Dashboard Response Times" with weightage 40%',
        entityId: g1._id,
        entityType: 'Goal'
      });

      await db.AuditLog.create({
        actorId: dbManager1._id,
        actorName: dbManager1.name,
        actorRole: dbManager1.role,
        action: 'GOAL_APPROVE',
        details: 'Approved goal "Revamp Dashboard Response Times" and locked it.',
        entityId: g1._id,
        entityType: 'Goal'
      });

      console.log('✅ MongoDB database seeded successfully!');
    } catch (err) {
      console.error('Failed to seed MongoDB database:', err.message);
    }
  }
};

// If run directly via node seeder.js
const runSeeder = async () => {
  await db.connect();
  await seedDatabase();
  if (!global.isMockDB) {
    // only close mongoose connection if in mongo mode
    const { default: mongoose } = await import('mongoose');
    await mongoose.connection.close();
    console.log('Database connection closed.');
  }
  process.exit(0);
};

// Run seeder if executed directly
if (process.argv[1] && process.argv[1].endsWith('seeder.js')) {
  runSeeder();
}

export { seedDatabase };
