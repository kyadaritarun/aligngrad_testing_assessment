const { recordExternalTestStarted, finalizeExternalTestResult } = require('../students/proctorSync.service');

async function handleAssessmentStarted(req, res, next) {
  try {
    const updated = await recordExternalTestStarted(req.body || {});
    return res.json({
      success: true,
      updated: Boolean(updated),
      launchId: req.body?.launchId || null
    });
  } catch (err) {
    return next(err);
  }
}

async function handleAssessmentResult(req, res, next) {
  try {
    const saved = await finalizeExternalTestResult(req.body || {});
    if (!saved) {
      return res.status(404).json({
        success: false,
        error: 'Matching skill assessment launch not found.'
      });
    }
    return res.json({
      success: true,
      launchId: saved.launch.id,
      attemptId: saved.launch.externalAttemptId,
      scorePercent: saved.launch.scorePercent,
      rating: saved.launch.rating,
      passed: saved.launch.passed
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleAssessmentStarted,
  handleAssessmentResult
};
