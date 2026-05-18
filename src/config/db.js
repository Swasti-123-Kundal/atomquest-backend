import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../models/User.js';
import Goal from '../models/Goal.js';
import SharedGoal from '../models/SharedGoal.js';
import AuditLog from '../models/AuditLog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MOCK_DB_DIR = path.join(__dirname, '..', '..', 'data');
const MOCK_DB_FILE = path.join(MOCK_DB_DIR, 'mock-db.json');

// Ensure mock directory exists
if (!fs.existsSync(MOCK_DB_DIR)) {
  fs.mkdirSync(MOCK_DB_DIR, { recursive: true });
}

// Global flag to track if we are in mock mode
global.isMockDB = false;

// Mock database in-memory cache
let mockData = {
  users: [],
  goals: [],
  sharedgoals: [],
  auditlogs: []
};

// Save to mock file
const saveMockData = () => {
  try {
    fs.writeFileSync(MOCK_DB_FILE, JSON.stringify(mockData, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write mock database file:', err);
  }
};

// Load from mock file
const loadMockData = () => {
  try {
    if (fs.existsSync(MOCK_DB_FILE)) {
      const data = fs.readFileSync(MOCK_DB_FILE, 'utf8');
      if (data.trim()) {
        mockData = JSON.parse(data);
      }
    }
  } catch (err) {
    console.error('Failed to read mock database file:', err);
  }
};

// Mock Query Chain class (to support chaining like .sort() or .populate())
class MockQuery {
  constructor(data) {
    this.data = data;
  }

  sort(sortOption) {
    if (!this.data || !Array.isArray(this.data)) return this;
    if (typeof sortOption === 'string') {
      const field = sortOption.startsWith('-') ? sortOption.slice(1) : sortOption;
      const order = sortOption.startsWith('-') ? -1 : 1;
      this.data.sort((a, b) => {
        let valA = a[field];
        let valB = b[field];
        if (field === 'timestamp' || field === 'createdAt') {
          valA = new Date(valA).getTime();
          valB = new Date(valB).getTime();
        }
        if (valA < valB) return -1 * order;
        if (valA > valB) return 1 * order;
        return 0;
      });
    }
    return this;
  }

  populate(pathName) {
    if (!this.data) return this;
    const populateObj = (item) => {
      if (!item) return item;
      const cloned = { ...item };
      
      // Populate employeeId in Goal
      if (pathName === 'employeeId' && cloned.employeeId) {
        const found = mockData.users.find(u => u._id.toString() === cloned.employeeId.toString());
        if (found) cloned.employeeId = { ...found };
      }
      
      // Populate managerId in User
      if (pathName === 'managerId' && cloned.managerId) {
        const found = mockData.users.find(u => u._id.toString() === cloned.managerId.toString());
        if (found) cloned.managerId = { ...found };
      }

      // Populate sharedGoalId in Goal
      if (pathName === 'sharedGoalId' && cloned.sharedGoalId) {
        const found = mockData.sharedgoals.find(g => g._id.toString() === cloned.sharedGoalId.toString());
        if (found) cloned.sharedGoalId = { ...found };
      }
      
      return cloned;
    };

    if (Array.isArray(this.data)) {
      this.data = this.data.map(populateObj);
    } else {
      this.data = populateObj(this.data);
    }
    return this;
  }

  // To act like a promise
  then(resolve) {
    return Promise.resolve(this.data).then(resolve);
  }

  catch(reject) {
    return Promise.resolve(this.data).catch(reject);
  }
}

// Generates a mock ObjectId string
const generateId = () => {
  return new mongoose.Types.ObjectId().toString();
};

// Mock Model Class
class MockModel {
  constructor(collectionName) {
    this.collectionName = collectionName;
  }

  get collection() {
    return mockData[this.collectionName];
  }

  async find(query = {}) {
    loadMockData();
    let results = [...this.collection];
    
    // Simple query matching
    for (const [key, value] of Object.entries(query)) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        // Handle basic operators like $in or $ne
        if (value.$in) {
          const stringifiedIn = value.$in.map(v => v.toString());
          results = results.filter(item => {
            const val = item[key];
            return val && stringifiedIn.includes(val.toString());
          });
        }
        if (value.$ne) {
          results = results.filter(item => item[key] !== value.$ne);
        }
      } else {
        // Standard comparison
        results = results.filter(item => {
          if (!item[key]) return false;
          return item[key].toString() === value.toString();
        });
      }
    }
    
    return new MockQuery(results);
  }

  async findOne(query = {}) {
    loadMockData();
    const list = await this.find(query);
    const item = list.data[0] || null;
    return new MockQuery(item);
  }

  async findById(id) {
    if (!id) return new MockQuery(null);
    loadMockData();
    const item = this.collection.find(item => item._id.toString() === id.toString()) || null;
    return new MockQuery(item);
  }

  async create(data) {
    loadMockData();
    const now = new Date().toISOString();
    const newDoc = {
      _id: generateId(),
      ...data,
      createdAt: now,
      updatedAt: now
    };
    this.collection.push(newDoc);
    saveMockData();
    
    // Emulate save method behavior
    const docWithSave = {
      ...newDoc,
      save: async function() {
        loadMockData();
        const index = mockData[this.collectionName].findIndex(item => item._id === this._id);
        if (index !== -1) {
          this.updatedAt = new Date().toISOString();
          mockData[this.collectionName][index] = { ...this };
          delete mockData[this.collectionName][index].save;
          saveMockData();
        }
        return this;
      }.bind({ ...newDoc, collectionName: this.collectionName })
    };
    
    return docWithSave;
  }

  async findByIdAndUpdate(id, update, options = {}) {
    if (!id) return null;
    loadMockData();
    const index = this.collection.findIndex(item => item._id.toString() === id.toString());
    if (index === -1) return null;

    const original = this.collection[index];
    let updateFields = update;
    if (update.$set) {
      updateFields = update.$set;
    }

    // Merge updates
    const updated = {
      ...original,
      ...updateFields,
      updatedAt: new Date().toISOString()
    };

    // Apply specific operations like push
    if (update.$push) {
      for (const [key, val] of Object.entries(update.$push)) {
        if (!updated[key]) updated[key] = [];
        // handle array updates (quarterlyUpdates, etc)
        const toPush = { ...val };
        if (!toPush._id) toPush._id = generateId();
        toPush.updatedAt = new Date().toISOString();
        updated[key].push(toPush);
      }
    }

    this.collection[index] = updated;
    saveMockData();
    return updated;
  }

  async findByIdAndDelete(id) {
    if (!id) return null;
    loadMockData();
    const index = this.collection.findIndex(item => item._id.toString() === id.toString());
    if (index === -1) return null;
    const removed = this.collection.splice(index, 1)[0];
    saveMockData();
    return removed;
  }

  async countDocuments(query = {}) {
    const list = await this.find(query);
    return list.data.length;
  }
}

// Exported Database Manager
export const db = {
  connect: async () => {
    const mongoUri = process.env.MONGODB_URI;
    const forceMock = process.env.FORCE_MOCK === 'true';

    if (forceMock) {
      console.log('----------------------------------------------------');
      console.log('👉 FORCED MOCK MODE enabled in configuration.');
      console.log('📁 Using local JSON mock database at:', MOCK_DB_FILE);
      console.log('----------------------------------------------------');
      global.isMockDB = true;
      loadMockData();
      return;
    }

    try {
      // Connect to MongoDB using Mongoose
      console.log('Connecting to MongoDB...');
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000 // 5 seconds timeout
      });
      global.isMockDB = false;
      console.log('----------------------------------------------------');
      console.log('✅ MongoDB connected successfully!');
      console.log('----------------------------------------------------');
    } catch (err) {
      console.log('----------------------------------------------------');
      console.log('⚠️  MongoDB Connection Failed:', err.message);
      console.log('🔌 Falling back to OFFLINE LOCAL MOCK DATABASE!');
      console.log('📁 File-based DB active at:', MOCK_DB_FILE);
      console.log('----------------------------------------------------');
      global.isMockDB = true;
      loadMockData();
    }
  },

  // Dynamic models: Route to mongoose model if live, or custom mock if offline
  get User() {
    return global.isMockDB ? new MockModel('users') : User;
  },
  get Goal() {
    return global.isMockDB ? new MockModel('goals') : Goal;
  },
  get SharedGoal() {
    return global.isMockDB ? new MockModel('sharedgoals') : SharedGoal;
  },
  get AuditLog() {
    return global.isMockDB ? new MockModel('auditlogs') : AuditLog;
  }
};
export { mockData, saveMockData };
