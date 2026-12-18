const challengeModel = require('../models/challenge.model');
const submissionModel = require('../models/submission.model');
const progressModel = require('../models/progress.model');
const { parseId, validateSubmission } = require('../validators/playground.validator');
const { evaluateTestResults } = require('../services/evaluation.service');
const { shouldAwardXp } = require('../services/xp.service');
const { recordActivity } = require('../services/activity.service');

const SERVER_ERROR = { message: 'Something went wrong. Please try again.' };

// The browser needs every test input to run it, but never the expected output of hidden tests.
function toPublicTestCase(testCase) {
  return {
    id: testCase.id,
    inputText: testCase.input_text,
    isHidden: testCase.is_hidden,
    expectedOutput: testCase.is_hidden ? null : testCase.expected_output,
  };
}

async function list(req, res) {
  try {
    res.json({ challenges: await challengeModel.listPublished() });
  } catch (error) {
    console.error(error);
    res.status(500).json(SERVER_ERROR);
  }
}

async function getOne(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid challenge id.' });

  try {
    const challenge = await challengeModel.findPublishedById(id);
    if (!challenge) return res.status(404).json({ message: 'Challenge not found.' });

    const testCases = await challengeModel.getTestCases(id);
    res.json({ challenge: { ...challenge, testCases: testCases.map(toPublicTestCase) } });
  } catch (error) {
    console.error(error);
    res.status(500).json(SERVER_ERROR);
  }
}

async function submit(req, res) {
  const errors = validateSubmission(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ errors });

  const userId = req.session.user.id;
  const { challengeId, code, outputs } = req.body;

  try {
    const challenge = await challengeModel.findPublishedById(challengeId);
    if (!challenge) return res.status(404).json({ message: 'Challenge not found.' });

    const testCases = await challengeModel.getTestCases(challengeId);
    const result = evaluateTestResults(testCases, outputs);
    const alreadyPassedBefore = await submissionModel.hasPassed(userId, challengeId);

    const submissionId = await submissionModel.create({
      userId,
      challengeId,
      languageId: challenge.languageId,
      code,
      passedTests: result.passedTests,
      totalTests: result.totalTests,
      passed: result.passed,
    });

    let xpAwarded = 0;
    if (shouldAwardXp({ passedNow: result.passed, alreadyPassedBefore })) {
      xpAwarded = challenge.xpReward;
      await progressModel.addXp(userId, xpAwarded, 'challenge', challengeId);
    }

    const streak = await recordActivity(userId);

    res.status(201).json({
      submissionId,
      passed: result.passed,
      passedTests: result.passedTests,
      totalTests: result.totalTests,
      details: result.details,
      xpAwarded,
      streak: { currentStreak: streak.currentStreak, longestStreak: streak.longestStreak },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json(SERVER_ERROR);
  }
}

module.exports = { list, getOne, submit };