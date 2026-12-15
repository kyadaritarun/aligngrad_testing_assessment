const { getDB } = require('../../config/database');
const { bulkInviteBodySchema } = require('./bulkInvite.validator');
const { bulkCreateAndInviteStudents } = require('./bulkInvite.service');

exports.bulkInviteStudents = async (req, res, next) => {
  const parsed = bulkInviteBodySchema.safeParse(req.body || {});
  if (!parsed.success) {
    const firstIssue = parsed.error.issues?.[0];
    return res.status(400).json({
      success: false,
      error: firstIssue?.message || 'Invalid student upload payload.'
    });
  }

  try {
    const db = getDB();
    const report = await bulkCreateAndInviteStudents(db, parsed.data);
    res.status(200).json({
      success: true,
      ...report
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    next(err);
  }
};
