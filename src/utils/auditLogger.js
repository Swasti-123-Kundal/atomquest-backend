import { db } from '../config/db.js';

/**
 * Creates an audit log entry in the system
 * @param {Object} actor - The user performing the action (must have _id, name, role)
 * @param {string} action - Action string (e.g., 'GOAL_CREATE')
 * @param {string} details - Detailed human-readable text of what happened
 * @param {string|null} entityId - Optional ID of the changed goal, shared goal or user
 * @param {string} entityType - Entity type: 'Goal', 'SharedGoal', 'User', 'System'
 */
export const writeAuditLog = async (actor, action, details, entityId = null, entityType = 'System') => {
  try {
    if (!actor) {
      console.warn('Attempted to write audit log without actor context');
      return null;
    }

    const logData = {
      actorId: actor._id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      details,
      entityId,
      entityType,
      timestamp: new Date().toISOString()
    };

    const newLog = await db.AuditLog.create(logData);
    console.log(`[AUDIT LOG] ${actor.name} (${actor.role}) -> ${action}: ${details}`);
    return newLog;
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
    return null;
  }
};
