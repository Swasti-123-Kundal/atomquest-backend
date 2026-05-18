import { db } from '../config/db.js';
import { writeAuditLog } from '../utils/auditLogger.js';

export const getEmployeesList = async (req, res) => {
  try {
    const employees = await db.User.find({ role: 'employee' });
    return res.status(200).json(employees);
  } catch (err) {
    console.error('getEmployeesList error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const unlockEmployeeGoals = async (req, res) => {
  const { employeeId } = req.body;

  if (!employeeId) {
    return res.status(400).json({ message: 'Employee ID is required to unlock goals' });
  }

  try {
    const employee = await db.User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Unlock all goals for this employee and set them to Draft status
    const goals = await db.Goal.find({ employeeId });
    
    for (let goal of goals) {
      await db.Goal.findByIdAndUpdate(goal._id, { 
        isLocked: false,
        approvalStatus: 'Draft'
      });
    }

    await writeAuditLog(
      req.user,
      'GOALS_UNLOCK',
      `Unlocked all goals for employee ${employee.name} (${employee.email}) and set them back to Draft.`,
      employee._id,
      'User'
    );

    return res.status(200).json({ message: `Successfully unlocked goals for ${employee.name}` });
  } catch (err) {
    console.error('unlockEmployeeGoals error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const createSharedGoal = async (req, res) => {
  const { title, description, thrustArea, target, uom, assignedEmployees } = req.body;

  if (!title || !description || !thrustArea || !target || !uom || !assignedEmployees || !Array.isArray(assignedEmployees)) {
    return res.status(400).json({ message: 'Missing fields for Shared Goal creation' });
  }

  try {
    // 1. Create the SharedGoal
    const sharedGoal = await db.SharedGoal.create({
      title,
      description,
      thrustArea,
      target,
      uom,
      assignedEmployees,
      globalAchievement: 0
    });

    // 2. Create individual linked Goals for all assigned employees
    const createdGoals = [];
    for (let empId of assignedEmployees) {
      const emp = await db.User.findById(empId);
      if (!emp) continue;

      // Check if employee already has 8 goals (max goal limit)
      const empGoalCount = await db.Goal.countDocuments({ employeeId: empId });
      if (empGoalCount >= 8) {
        console.warn(`Employee ${emp.name} already has 8 goals, skipping shared goal instantiation`);
        continue; // skip if limit exceeded
      }

      const linkedGoal = await db.Goal.create({
        employeeId: empId,
        thrustArea,
        title,
        description,
        target,
        actual: '0',
        weightage: 10, // Default minimum weightage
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
        isShared: true,
        sharedGoalId: sharedGoal._id,
        isLocked: false
      });

      createdGoals.push(linkedGoal);

      await writeAuditLog(
        req.user,
        'SHARED_GOAL_ASSIGN',
        `Assigned Shared Goal "${title}" to employee ${emp.name}`,
        linkedGoal._id,
        'Goal'
      );
    }

    await writeAuditLog(
      req.user,
      'SHARED_GOAL_CREATE',
      `Created Shared KPI: "${title}" in ${thrustArea} assigned to ${assignedEmployees.length} employees`,
      sharedGoal._id,
      'SharedGoal'
    );

    return res.status(201).json({
      message: `Shared Goal created and linked to ${createdGoals.length} employees!`,
      sharedGoal
    });
  } catch (err) {
    console.error('createSharedGoal error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateSharedGoalAchievement = async (req, res) => {
  const { id } = req.params;
  const { globalAchievement } = req.body;

  const achievement = Number(globalAchievement);
  if (globalAchievement === undefined || isNaN(achievement) || achievement < 0 || achievement > 100) {
    return res.status(400).json({ message: 'Global achievement must be a number between 0 and 100' });
  }

  try {
    const sharedGoal = await db.SharedGoal.findById(id);
    if (!sharedGoal) {
      return res.status(404).json({ message: 'Shared Goal not found' });
    }

    // 1. Update shared goal global achievement
    const updatedSharedGoal = await db.SharedGoal.findByIdAndUpdate(
      id, 
      { globalAchievement: achievement }, 
      { new: true }
    );

    // 2. Sync achievement to all linked employee goals
    const linkedGoals = await db.Goal.find({ sharedGoalId: id });
    for (let lg of linkedGoals) {
      // Determine new status based on achievement
      let newStatus = 'Not Started';
      if (achievement > 0 && achievement < 100) {
        newStatus = 'On Track';
      } else if (achievement === 100) {
        newStatus = 'Completed';
      }

      // Update their actual progress and sync the last updated quarter
      let updates = [...(lg.quarterlyUpdates || [])];
      // Update Q1-Q4 with global achievement
      const activeQuarter = 'Q1'; // default Q1 as starting placeholder sync
      const qIndex = updates.findIndex(q => q.quarter === activeQuarter);
      if (qIndex !== -1) {
        updates[qIndex].progress = achievement;
        updates[qIndex].comment = `Globally synced achievement update: ${achievement}%`;
      }

      await db.Goal.findByIdAndUpdate(lg._id, {
        actual: achievement.toString(),
        status: newStatus,
        quarterlyUpdates: updates
      });
    }

    await writeAuditLog(
      req.user,
      'SHARED_GOAL_SYNC',
      `Synchronized Shared Goal "${sharedGoal.title}" achievement to ${achievement}% for all linked members.`,
      sharedGoal._id,
      'SharedGoal'
    );

    return res.status(200).json({
      message: `Global achievement synchronized to ${achievement}% for all linked employee goals!`,
      sharedGoal: updatedSharedGoal
    });
  } catch (err) {
    console.error('updateSharedGoalAchievement error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const getSharedGoalsList = async (req, res) => {
  try {
    const list = await db.SharedGoal.find({}).populate('assignedEmployees');
    return res.status(200).json(list);
  } catch (err) {
    console.error('getSharedGoalsList error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const getAuditLogs = async (req, res) => {
  try {
    const logs = await db.AuditLog.find({}).sort('-timestamp');
    return res.status(200).json(logs);
  } catch (err) {
    console.error('getAuditLogs error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const getSystemReports = async (req, res) => {
  try {
    // 1. Fetch total counts
    const totalEmployees = await db.User.countDocuments({ role: 'employee' });
    const totalGoals = await db.Goal.countDocuments({});
    
    // 2. Fetch all goals
    const allGoals = await db.Goal.find({}).populate('employeeId');

    // 3. Goal approval status counts
    const statusCounts = {
      Draft: 0,
      PendingApproval: 0,
      Approved: 0,
      Rejected: 0
    };

    // 4. Progress execution status counts
    const progressCounts = {
      'Not Started': 0,
      'On Track': 0,
      'Completed': 0
    };

    // 5. Thrust area distribution
    const thrustAreas = {};

    let totalProgressSum = 0;
    const submittedEmployeeIds = new Set();

    allGoals.forEach(g => {
      // Approval counts
      if (g.approvalStatus === 'Draft') statusCounts.Draft++;
      else if (g.approvalStatus === 'Pending Approval') statusCounts.PendingApproval++;
      else if (g.approvalStatus === 'Approved') statusCounts.Approved++;
      else if (g.approvalStatus === 'Rejected') statusCounts.Rejected++;

      // Progress status counts
      if (progressCounts[g.status] !== undefined) {
        progressCounts[g.status]++;
      }

      // Thrust area counts
      thrustAreas[g.thrustArea] = (thrustAreas[g.thrustArea] || 0) + 1;

      // Sum progress
      totalProgressSum += parseFloat(g.actual) || 0;

      // Check for submitted employees (anything that has pending approval or approved/rejected, i.e., not draft)
      if (g.approvalStatus !== 'Draft') {
        submittedEmployeeIds.add(g.employeeId?._id?.toString() || g.employeeId?.toString());
      }
    });

    const averageProgress = totalGoals > 0 ? Math.round(totalProgressSum / totalGoals) : 0;
    const submissionRate = totalEmployees > 0 
      ? Math.round((submittedEmployeeIds.size / totalEmployees) * 100) 
      : 0;

    // Compile thrust area chart format
    const thrustAreaData = Object.entries(thrustAreas).map(([name, count]) => ({
      name,
      value: count
    }));

    return res.status(200).json({
      summary: {
        totalEmployees,
        totalGoals,
        averageProgress,
        submissionRate,
        submittedEmployeesCount: submittedEmployeeIds.size
      },
      statusCounts,
      progressCounts,
      thrustAreaData,
      goalsReport: allGoals.map(g => ({
        employeeName: g.employeeId?.name || 'Unknown',
        employeeEmail: g.employeeId?.email || '',
        department: g.employeeId?.department || '',
        thrustArea: g.thrustArea,
        title: g.title,
        weightage: g.weightage,
        target: g.target,
        actual: g.actual,
        status: g.status,
        approvalStatus: g.approvalStatus,
        isShared: g.isShared
      }))
    });
  } catch (err) {
    console.error('getSystemReports error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
