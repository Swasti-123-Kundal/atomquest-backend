import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../config/db.js';
import { writeAuditLog } from '../utils/auditLogger.js';

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const user = await db.User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Compare passwords
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Generate JWT
    const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123_abc';
    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      designation: user.designation,
      managerId: user.managerId
    };

    // Log the successful login
    await writeAuditLog(
      { _id: user._id, name: user.name, role: user.role },
      'USER_LOGIN',
      `User ${user.email} successfully logged in`,
      user._id,
      'User'
    );

    return res.status(200).json({
      token,
      user: userResponse
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await db.User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const userResponse = user.toObject ? user.toObject() : { ...user };
    delete userResponse.password;
    return res.status(200).json(userResponse);
  } catch (err) {
    console.error('getMe error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
