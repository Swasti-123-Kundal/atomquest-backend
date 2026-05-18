import express from 'express';
import { 
  getMyGoals, 
  createGoal, 
  updateGoal, 
  submitGoals, 
  deleteGoal, 
  updateQuarterlyProgress 
} from '../controllers/goalController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole(['employee']));

router.get('/my-goals', getMyGoals);
router.post('/', createGoal);
router.put('/:id', updateGoal);
router.post('/submit', submitGoals);
router.delete('/:id', deleteGoal);
router.put('/:id/quarterly', updateQuarterlyProgress);

export default router;
