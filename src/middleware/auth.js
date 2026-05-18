import jwt from 'jsonwebtoken';
import { db } from '../config/db.js';

export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  try {
    const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_123_abc';
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Fetch user to confirm they still exist
    const user = await db.User.findById(decoded.id);
    if (!user) {
      return res.status(403).json({ message: 'User no longer exists or session invalid' });
    }

    // Attach user (without password) to the request object
    const userObj = user.toObject ? user.toObject() : { ...user };
    delete userObj.password;
    req.user = userObj;
    
    next();
  } catch (err) {
    console.error('JWT Verification Error:', err.message);
    return res.status(403).json({ message: 'Invalid or expired token' });
  }
};

export const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const hasRole = roles.includes(req.user.role);
    if (!hasRole) {
      return res.status(403).json({ 
        message: `Forbidden: This action requires one of the following roles: ${roles.join(', ')}` 
      });
    }

    next();
  };
};
