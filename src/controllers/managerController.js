import { db } from '../config/db.js';
import { writeAuditLog } from '../utils/auditLogger.js';

export const getTeamMembers = async (req, res) => {
  try {
    const team = await db.User.find({ managerId: req.user._id });
    return res.status(200).json(team);
  } catch (err) {
    console.error('getTeamMembers error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const getTeamGoals = async (req, res) => {
  try {
    // 1. Get all employees reporting to this manager
    const team = await db.User.find({ managerId: req.user._id });
    const employeeIds = team.map(u => u._id);

    if (employeeIds.length === 0) {
      return res.status(200).json([]);
    }

    // 2. Fetch goals for these employees
    const goals = await db.Goal.find({ employeeId: { $in: employeeIds } })
      .populate('employeeId')
      .populate('sharedGoalId');

    return res.status(200).json(goals);
  } catch (err) {
    console.error('getTeamGoals error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const evaluateGoal = async (req, res) => {
  const { id } = req.params;
  const { approvalStatus, managerComment, target, weightage } = req.body;

  if (!approvalStatus) {
    return res.status(400).json({ message: 'Approval status is required' });
  }

  if (!['Approved', 'Rejected'].includes(approvalStatus)) {
    return res.status(400).json({ message: 'Status must be Approved or Rejected' });
  }

  try {
    const goal = await db.Goal.findById(id).populate('employeeId');
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    // Validate that the employee reports to this manager
    const employee = await db.User.findById(goal.employeeId._id);
    if (!employee || !employee.managerId || employee.managerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: This employee does not report to you' });
    }

    const updates = {
      approvalStatus,
      managerComment: managerComment || goal.managerComment
    };

    // If manager updated target or weightage inline
    if (target !== undefined) {
      updates.target = target;
    }

    if (weightage !== undefined) {
      const weight = Number(weightage);
      if (isNaN(weight) || weight < 10) {
        return res.status(400).json({ message: 'Minimum goal weightage is 10%' });
      }
      updates.weightage = weight;
    }

    // When approving, we lock the goal. When rejecting, we unlock it for the employee to edit.
    if (approvalStatus === 'Approved') {
      updates.isLocked = true;
    } else if (approvalStatus === 'Rejected') {
      updates.isLocked = false;
    }

    const updatedGoal = await db.Goal.findByIdAndUpdate(id, updates, { new: true });

    // Fetch all goals for this employee to see if they're in a consistent state
    const allEmployeeGoals = await db.Goal.find({ employeeId: employee._id });
    const totalWeight = allEmployeeGoals.reduce((sum, g) => {
      // Use the updated weightage if this is the goal being updated
      if (g._id.toString() === id.toString()) {
        return sum + (updates.weightage !== undefined ? updates.weightage : g.weightage);
      }
      return sum + g.weightage;
    }, 0);

    // Write audit log
    await writeAuditLog(
      req.user,
      approvalStatus === 'Approved' ? 'GOAL_APPROVE' : 'GOAL_REJECT',
      `Evaluated goal: "${goal.title}" for ${employee.name} as ${approvalStatus}. Total employee weightage is ${totalWeight}%. Comment: "${managerComment || ''}"`,
      goal._id,
      'Goal'
    );

    return res.status(200).json({
      goal: updatedGoal,
      warning: totalWeight !== 100 ? `Warning: Employee's total goal weightage is now ${totalWeight}%. It must be adjusted to exactly 100%.` : null
    });
  } catch (err) {
    console.error('evaluateGoal error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const addCheckInComment = async (req, res) => {
  const { id } = req.params;
  const { comment } = req.body;

  if (!comment) {
    return res.status(400).json({ message: 'Comment is required' });
  }

  try {
    const goal = await db.Goal.findById(id).populate('employeeId');
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    const employee = await db.User.findById(goal.employeeId._id);
    if (!employee || !employee.managerId || employee.managerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: This employee does not report to you' });
    }

    // Append check-in comment into managerComment
    const timestamp = new Date().toLocaleDateString();
    const updatedComment = goal.managerComment 
      ? `${goal.managerComment}\n[Check-in ${timestamp}]: ${comment}`
      : `[Check-in ${timestamp}]: ${comment}`;

    const updatedGoal = await db.Goal.findByIdAndUpdate(
      id, 
      { managerComment: updatedComment }, 
      { new: true }
    );

    await writeAuditLog(
      req.user,
      'GOAL_CHECK_IN',
      `Added check-in comment on "${goal.title}" for ${employee.name}: "${comment}"`,
      goal._id,
      'Goal'
    );

    return res.status(200).json(updatedGoal);
  } catch (err) {
    console.error('addCheckInComment error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const getTeamPlannedVsActual = async (req, res) => {
  try {
    // 1. Get reports
    const team = await db.User.find({ managerId: req.user._id });
    const employeeIds = team.map(u => u._id);

    if (employeeIds.length === 0) {
      return res.status(200).json([]);
    }

    // 2. Fetch all team goals
    const goals = await db.Goal.find({ employeeId: { $in: employeeIds } }).populate('employeeId');

    // 3. Compile planned vs actual data
    const analytics = team.map(member => {
      const memberGoals = goals.filter(g => g.employeeId._id.toString() === member._id.toString());
      
      let totalWeightage = 0;
      let weightedActualProgress = 0; // sum(weightage * actual_progress) / 100

      memberGoals.forEach(g => {
        totalWeightage += g.weightage;
        const progress = parseFloat(g.actual) || 0;
        weightedActualProgress += (g.weightage * progress) / 100;
      });

      return {
        employeeId: member._id,
        name: member.name,
        department: member.department,
        designation: member.designation,
        goalCount: memberGoals.length,
        plannedWeight: totalWeightage,
        actualAchievement: Math.round(weightedActualProgress * 100) / 100, // round to 2 decimal points
        goalsList: memberGoals.map(g => ({
          title: g.title,
          thrustArea: g.thrustArea,
          weightage: g.weightage,
          actual: g.actual,
          status: g.status,
          approvalStatus: g.approvalStatus
        }))
      };
    });

    return res.status(200).json(analytics);
  } catch (err) {
    console.error('getTeamPlannedVsActual error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
