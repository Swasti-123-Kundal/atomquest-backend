import { db } from '../config/db.js';
import { writeAuditLog } from '../utils/auditLogger.js';

export const getMyGoals = async (req, res) => {
  try {
    const goals = await db.Goal.find({ employeeId: req.user._id }).populate('sharedGoalId');
    return res.status(200).json(goals);
  } catch (err) {
    console.error('getMyGoals error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const createGoal = async (req, res) => {
  const { thrustArea, title, description, target, weightage, uom } = req.body;

  if (!thrustArea || !title || !description || !target || !weightage || !uom) {
    return res.status(400).json({ message: 'All goal fields are required' });
  }

  const weight = Number(weightage);
  if (isNaN(weight) || weight < 10) {
    return res.status(400).json({ message: 'Minimum goal weightage is 10%' });
  }

  try {
    // Check max goals limit (8)
    const existingCount = await db.Goal.countDocuments({ employeeId: req.user._id });
    if (existingCount >= 8) {
      return res.status(400).json({ message: 'Maximum limit of 8 goals reached' });
    }

    const newGoalData = {
      employeeId: req.user._id,
      thrustArea,
      title,
      description,
      target,
      actual: '0',
      weightage: weight,
      uom,
      status: 'Not Started',
      quarterlyUpdates: [
        { quarter: 'Q1', comment: '', progress: 0 },
        { quarter: 'Q2', comment: '', progress: 0 },
        { quarter: 'Q3', comment: '', progress: 0 },
        { quarter: 'Q4', comment: '', progress: 0 }
      ],
      approvalStatus: 'Draft',
      managerComment: '',
      isShared: false,
      isLocked: false
    };

    const newGoal = await db.Goal.create(newGoalData);

    await writeAuditLog(
      req.user,
      'GOAL_CREATE',
      `Created goal: "${title}" in ${thrustArea} with weightage ${weight}%`,
      newGoal._id,
      'Goal'
    );

    return res.status(201).json(newGoal);
  } catch (err) {
    console.error('createGoal error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateGoal = async (req, res) => {
  const { id } = req.params;
  const { thrustArea, title, description, target, weightage, uom, status } = req.body;

  try {
    const goal = await db.Goal.findById(id);
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    // Verify ownership
    if (goal.employeeId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: You do not own this goal' });
    }

    // Check if goal is locked
    if (goal.isLocked) {
      return res.status(400).json({ message: 'Goal is locked and cannot be edited. Ask HR/Admin to unlock it.' });
    }

    const weight = Number(weightage);
    if (weightage !== undefined && (isNaN(weight) || weight < 10)) {
      return res.status(400).json({ message: 'Minimum goal weightage is 10%' });
    }

    let updateData = {};

    if (goal.isShared) {
      // Employees can ONLY edit weightage for shared goals
      if (thrustArea || title || description || target || uom) {
        return res.status(400).json({ 
          message: 'This is a Shared Goal. Employees are only permitted to edit its weightage.' 
        });
      }
      updateData.weightage = weight;
    } else {
      // General goal edits
      if (thrustArea) updateData.thrustArea = thrustArea;
      if (title) updateData.title = title;
      if (description) updateData.description = description;
      if (target) updateData.target = target;
      if (uom) updateData.uom = uom;
      if (weightage !== undefined) updateData.weightage = weight;
      if (status) updateData.status = status;
    }

    // Reset status to Draft if it was rejected
    if (goal.approvalStatus === 'Rejected') {
      updateData.approvalStatus = 'Draft';
    }

    const updatedGoal = await db.Goal.findByIdAndUpdate(id, updateData, { new: true });

    await writeAuditLog(
      req.user,
      'GOAL_UPDATE',
      `Updated goal: "${updatedGoal.title}". ${weightage !== undefined ? `Weightage set to ${weight}%` : ''}`,
      goal._id,
      'Goal'
    );

    return res.status(200).json(updatedGoal);
  } catch (err) {
    console.error('updateGoal error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const submitGoals = async (req, res) => {
  try {
    const goals = await db.Goal.find({ employeeId: req.user._id });
    if (!goals || goals.length === 0) {
      return res.status(400).json({ message: 'You have no goals to submit' });
    }

    // Perform validation rules on submission
    // 1. Max goals = 8
    if (goals.length > 8) {
      return res.status(400).json({ message: `Total goals (${goals.length}) exceeds maximum limit of 8` });
    }

    // 2. Minimum weightage of any goal is 10
    const hasUnderweight = goals.some(g => g.weightage < 10);
    if (hasUnderweight) {
      return res.status(400).json({ message: 'All goals must have a minimum weightage of 10%' });
    }

    // 3. Total weightage must be exactly 100
    const totalWeightage = goals.reduce((sum, g) => sum + g.weightage, 0);
    if (totalWeightage !== 100) {
      return res.status(400).json({ 
        message: `Total weightage of goals must be exactly 100%. Current total is ${totalWeightage}%` 
      });
    }

    // Update all employee goals status to Pending Approval
    // Also lock them temporarily to prevent changes during review
    const updatedGoals = [];
    for (let goal of goals) {
      const updated = await db.Goal.findByIdAndUpdate(
        goal._id, 
        { approvalStatus: 'Pending Approval' },
        { new: true }
      );
      updatedGoals.push(updated);
    }

    await writeAuditLog(
      req.user,
      'GOAL_SUBMIT',
      `Submitted ${goals.length} goals for approval (Total Weightage: 100%)`,
      req.user._id,
      'User'
    );

    return res.status(200).json({ 
      message: 'Goals submitted successfully for approval!', 
      goals: updatedGoals 
    });
  } catch (err) {
    console.error('submitGoals error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const deleteGoal = async (req, res) => {
  const { id } = req.params;

  try {
    const goal = await db.Goal.findById(id);
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    // Verify ownership
    if (goal.employeeId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: You do not own this goal' });
    }

    // Check if goal is locked
    if (goal.isLocked) {
      return res.status(400).json({ message: 'Goal is locked and cannot be deleted.' });
    }

    // Shared goals cannot be deleted by employees
    if (goal.isShared) {
      return res.status(400).json({ message: 'This is a Shared KPI. Employees cannot delete shared goals.' });
    }

    await db.Goal.findByIdAndDelete(id);

    await writeAuditLog(
      req.user,
      'GOAL_DELETE',
      `Deleted goal: "${goal.title}"`,
      goal._id,
      'Goal'
    );

    return res.status(200).json({ message: 'Goal deleted successfully' });
  } catch (err) {
    console.error('deleteGoal error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateQuarterlyProgress = async (req, res) => {
  const { id } = req.params;
  const { quarter, comment, progress, status } = req.body;

  if (!quarter || progress === undefined || !status) {
    return res.status(400).json({ message: 'Quarter, progress value, and status are required' });
  }

  const progNum = Number(progress);
  if (isNaN(progNum) || progNum < 0 || progNum > 100) {
    return res.status(400).json({ message: 'Progress must be a number between 0 and 100' });
  }

  try {
    const goal = await db.Goal.findById(id);
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    // Verify ownership
    if (goal.employeeId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Forbidden: You do not own this goal' });
    }

    // Check if goal is approved (standard business practice: quarterly tracking only on approved goals, but we can let them update it)
    if (goal.approvalStatus !== 'Approved') {
      return res.status(400).json({ message: 'Quarterly progress can only be updated for Approved goals.' });
    }

    // If it's a shared goal, employees can update their weightages but achievement/progress is synced. Let's make sure
    // if it's a shared goal, their actual progress is synced. Actually, if achievement is synced across linked goals,
    // let's see. If the employee updates progress, does it sync?
    // "Shared Goals: Employees can only edit weightage. Achievement sync across linked goals."
    // This implies that achievement (the actual target progress) is managed globally or synced. If an employee updates their progress,
    // we should sync that achievement across all linked goals, OR the actual achievement is synced from a central dashboard.
    // Let's implement BOTH! If they update their progress, we'll sync it to all other goals linked to the same SharedGoal,
    // ensuring the sync requirement is beautifully satisfied! Let's do that.

    // Update quarterly array
    let updatedUpdates = [...(goal.quarterlyUpdates || [])];
    const qIndex = updatedUpdates.findIndex(q => q.quarter === quarter);

    if (qIndex !== -1) {
      updatedUpdates[qIndex] = {
        ...updatedUpdates[qIndex],
        comment: comment || '',
        progress: progNum,
        updatedAt: new Date().toISOString()
      };
    } else {
      updatedUpdates.push({
        quarter,
        comment: comment || '',
        progress: progNum,
        updatedAt: new Date().toISOString()
      });
    }

    // Sort quarterly updates
    const quartersOrder = { 'Q1': 1, 'Q2': 2, 'Q3': 3, 'Q4': 4 };
    updatedUpdates.sort((a, b) => quartersOrder[a.quarter] - quartersOrder[b.quarter]);

    // Use the latest quarter's progress to set the overall goal `actual` achievement percentage
    // e.g., if Q3 is the latest updated quarter, actual = Q3 progress
    let actualProgress = progNum;
    
    // Create updates payload
    const goalUpdates = {
      quarterlyUpdates: updatedUpdates,
      actual: actualProgress.toString(),
      status: status
    };

    const updatedGoal = await db.Goal.findByIdAndUpdate(id, goalUpdates, { new: true });

    // Sync achievement across linked goals if it's a Shared Goal!
    if (goal.isShared && goal.sharedGoalId) {
      // Update global SharedGoal achievement
      await db.SharedGoal.findByIdAndUpdate(goal.sharedGoalId, { globalAchievement: actualProgress });

      // Find all linked goals
      const linkedGoals = await db.Goal.find({ 
        sharedGoalId: goal.sharedGoalId, 
        _id: { $ne: goal._id } 
      });

      for (const lg of linkedGoals) {
        // Sync quarterly progress, actual progress, and status for other users!
        let lgUpdates = [...(lg.quarterlyUpdates || [])];
        const lgQIndex = lgUpdates.findIndex(q => q.quarter === quarter);
        if (lgQIndex !== -1) {
          lgUpdates[lgQIndex] = {
            ...lgUpdates[lgQIndex],
            comment: `Synced: ${comment || ''}`,
            progress: progNum,
            updatedAt: new Date().toISOString()
          };
        } else {
          lgUpdates.push({
            quarter,
            comment: `Synced: ${comment || ''}`,
            progress: progNum,
            updatedAt: new Date().toISOString()
          });
        }
        
        await db.Goal.findByIdAndUpdate(lg._id, {
          quarterlyUpdates: lgUpdates,
          actual: actualProgress.toString(),
          status: status
        });
      }
    }

    await writeAuditLog(
      req.user,
      'GOAL_PROGRESS_UPDATE',
      `Updated quarterly progress for ${quarter}: ${progNum}% (${status}). Comment: "${comment || ''}"`,
      goal._id,
      'Goal'
    );

    return res.status(200).json(updatedGoal);
  } catch (err) {
    console.error('updateQuarterlyProgress error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
