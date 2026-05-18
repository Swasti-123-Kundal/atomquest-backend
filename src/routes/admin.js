import express from 'express';
import { 
  getEmployeesList,
  unlockEmployeeGoals, 
  createSharedGoal, 
  updateSharedGoalAchievement,
  getSharedGoalsList, 
  getAuditLogs, 
  getSystemReports 
} from '../controllers/adminController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole(['admin']));

router.get('/employees', getEmployeesList);
router.post('/unlock', unlockEmployeeGoals);
router.post('/shared-goal', createSharedGoal);
router.put('/shared-goal/:id/achievement', updateSharedGoalAchievement);
router.get('/shared-goals', getSharedGoalsList);
router.get('/audit-logs', getAuditLogs);
router.get('/reports', getSystemReports);

export default router;
