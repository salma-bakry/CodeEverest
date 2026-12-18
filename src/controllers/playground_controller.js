const challenges = require('../models/challenge.model');
const learners = require('../models/learner.model');
const paths = require('../models/path.model');
const { parseId } = require('../validators/common.validator');

const MAX_CODE_LENGTH = 10000;

async function list(req, res) {
  res.json({ language: req.learner.language, challenges: await challenges.findAll(req.learner.id) });
}

// body: { code, outputs: [{ testId, output }] }
// The code runs in the student's browser, so the server cannot be sure the outputs are real.
// That is fine for practice. Do not use these results for real grades.
async function submit(req, res) {
  const { code, outputs } = req.body ?? {};
  if (typeof code !== 'string' || !code.trim() || code.length > MAX_CODE_LENGTH || !Array.isArray(outputs)) {
    return res.status(400).json({ message: `Send your code (at most ${MAX_CODE_LENGTH} characters) and the test outputs.` });
  }
  const id = parseId(req.params.id);
  const challenge = id && (await challenges.findPublished(id));
  if (!challenge) return res.status(404).json({ message: 'Challenge not found.' });

  const outputOf = new Map(outputs.map((o) => [o?.testId, o?.output]));
  const results = challenge.tests.map((test) => ({ testId: test.id, passed: outputOf.get(test.id) === test.expected }));
  const passedTests = results.filter((r) => r.passed).length;
  const passed = results.length > 0 && passedTests === results.length;
  const { learner } = req;

  const reward = await learners.withUserLock(learner.id, async (connection) => {
    await challenges.saveSubmission(connection, { userId: learner.id, challenge, code, passedTests, passed });
    await learners.touchStreak(connection, learner.id);
    if (!passed) return { xp: 0, pathFinished: false, achievements: [] };

    const xp = await learners.addXp(connection, learner.id, challenge.xp, 'challenge', challenge.id);
    const pathFinished = learner.path
      ? await paths.finishPathIfDone(connection, learner.id, learner.path.id)
      : false;
    const achievements = await learners.awardAchievements(connection, learner.id, learner.languageId);
    return { xp, pathFinished, achievements };
  });
  res.json({ passed, passedTests, totalTests: results.length, results, ...reward });
}

module.exports = { list, submit };
