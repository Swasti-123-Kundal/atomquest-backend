import express from 'express';
import { 
  getTeamMembers, 
  getTeamGoals, 
  evaluateGoal, 
  addCheckInComment, 
  getTeamPlannedVsActual 
} from '../controllers/managerController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole(['manager']));

router.get('/team', getTeamMembers);
router.get('/team-goals', getTeamGoals);
router.put('/evaluate/:id', evaluateGoal);
router.post('/check-in/:id', addCheckInComment);
router.get('/planned-vs-actual', getTeamPlannedVsActual);

export default router;
