import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const memStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => memStorage.set(k, String(v)),
  removeItem: (k) => memStorage.delete(k),
  clear: () => memStorage.clear(),
};

const store = await import("../docs/js/store.js");
const engine = await import("../docs/js/engine.js");

const curriculum = JSON.parse(
  fs.readFileSync(path.join(rootDir, "docs", "data", "curriculum.json"), "utf8")
);

test("URL validation rejects unsafe/invalid links and accepts https", () => {
  assert.equal(store.validateHttpUrl("https://docs.google.com/doc/1").valid, true);
  assert.equal(store.validateHttpUrl("javascript:alert(1)").valid, false);
  assert.equal(store.validateHttpUrl("not-a-url").valid, false);
});

test("Migrates and preserves existing v1 notes, links, hours, and progress", () => {
  localStorage.clear();
  localStorage.setItem(
    store.STORAGE_KEY,
    JSON.stringify({
      version: 1,
      topics: {
        "ml-05": {
          status: "COMPLETED",
          actual_hours: 2.5,
          notes: { body: "# Saved v1 Note", favorite: true },
          links: [{ id: "l1", label: "My Doc", url: "https://docs.google.com/d/1", category: "Google Docs" }],
        },
      },
      questionProgress: {
        "ml-q5": { status: "MASTERED", notes: "Solved cleanly" },
      },
    })
  );

  const migrated = store.loadState(curriculum);
  assert.equal(migrated.topics["ml-05"].completed, true);
  assert.equal(migrated.topics["ml-05"].actual_hours, 2.5);
  assert.equal(migrated.topics["ml-05"].notes.body, "# Saved v1 Note");
  assert.equal(migrated.topics["ml-05"].notes.favorite, true);
  assert.equal(migrated.topics["ml-05"].links.length, 1);
  assert.equal(migrated.questionProgress["ml-q5"].status, "Solved");
});

test("Sequential progression classifies Completed, Current topic, Up next, Remaining", () => {
  localStorage.clear();
  const state = store.createInitialState(curriculum);
  const py = curriculum.subjects.find((s) => s.id === "python");
  state.topics["py-core"].completed = true;

  const seq = engine.classifySubjectSequence(py, state);
  assert.equal(seq.get("py-core"), "Completed");
  assert.equal(seq.get("py-collections"), "Current topic");
  assert.equal(seq.get("py-oop"), "Up next");
  assert.equal(seq.get("py-func"), "Remaining");

  const resume = engine.getContinueTarget(curriculum, state);
  assert.equal(resume.topic.id, "py-collections");
  state.lastPosition.topicId = "py-oop";
  const resume2 = engine.getContinueTarget(curriculum, state);
  assert.equal(resume2.topic.id, "py-oop");
});

test("Three-category Revision Centre and optional spaced repetition work without forced dates", () => {
  const state = store.createInitialState(curriculum);
  state.topics["ml-05"].needs_revision = true;
  state.questionProgress["py-q2"] = { status: "Needs revision", notes: "Check O(n)", bookmarked: true };

  const queues = engine.getRevisionQueues(curriculum, state);
  assert.equal(queues.revisionTopics.length, 1);
  assert.equal(queues.wrongQuestions.length, 1);
  assert.equal(queues.bookmarkedQuestions.length, 1);

  const res = engine.recordOptionalRevision(state.topics["ml-05"], 4, state.revisionIntervals);
  assert.equal(res.needsRevision, false);
  assert.equal(res.suggestedGapDays, 3);
});

test("Self-paced summary aggregates topic, question, bookmark, and hour counts", () => {
  const state = store.createInitialState(curriculum);
  state.topics["py-core"].completed = true;
  state.topics["py-core"].actual_hours = 1.5;
  state.questionProgress["py-q1"] = { status: "Solved", notes: "", bookmarked: true };

  const summary = engine.computeSelfPacedSummary(curriculum, state);
  assert.equal(summary.completedTopics, 1);
  assert.equal(summary.solvedQuestions, 1);
  assert.equal(summary.bookmarkedQuestions, 1);
  assert.equal(summary.totalStudyHours, 1.5);
});

test("Practice streak, daily streak questions, and practiced count work across subjects", () => {
  const state = store.createInitialState(curriculum);
  store.recordPracticeDay(state, "py-q1", "Attempted", "2026-12-08");
  store.recordPracticeDay(state, "sql-q1", "Solved", "2026-12-09");
  const s = engine.computePracticeStreak(state, "2026-12-09");
  assert.equal(s.streak, 2);
  assert.equal(s.practicedToday, 1);

  const picks = engine.getDailyStreakQuestions(curriculum, state, "2026-12-09");
  assert.equal(picks.length, 5);
  assert.deepEqual(
    picks.map((p) => p.pillar),
    ["Python", "DSA", "SQL", "Math / Stats / Data", "ML / AI / Systems"]
  );

  const pySubj = curriculum.subjects.find((x) => x.id === "python");
  const pyCore = pySubj.chapters[0].topics[0];
  state.questionProgress[pyCore.questions[0].id] = { status: "Attempted", notes: "", bookmarked: false };
  state.questionProgress[pyCore.questions[1].id] = { status: "Solved", notes: "", bookmarked: false };
  const counts = engine.getTopicQuestionCounts(pyCore, state);
  assert.equal(counts.practiced, 2);
  assert.equal(counts.solved, 1);
  assert.ok(counts.total >= 6);
});

const genaiEngine = await import("../docs/js/genai_engine.js");
const genaiData = JSON.parse(
  fs.readFileSync(path.join(rootDir, "docs", "data", "genai_mastery.json"), "utf8")
);

test("GenAI Mastery tracks 22 modules, checkboxes, Needs Revision rule, and persistence", () => {
  localStorage.clear();
  const state = store.createInitialState(curriculum);
  const gm = genaiEngine.ensureGenAIMasteryState(state, genaiData);

  // Initial progress
  let prog = genaiEngine.computeGenAIProgress(genaiData, gm);
  assert.equal(prog.totalModules, 22);
  assert.equal(prog.completedTopics, 0);
  assert.equal(prog.overallPct, 0);

  // Check first topic -> recalculates progress & sets lastCompletedTopic
  genaiEngine.setGenAITopicCheckbox(gm, "gm-m01-t01", true);
  prog = genaiEngine.computeGenAIProgress(genaiData, gm);
  assert.equal(prog.completedTopics, 1);
  assert.equal(prog.lastCompletedTopic.id, "gm-m01-t01");
  assert.equal(prog.nextTopic.id, "gm-m01-t02");

  // Needs Revision keeps topic incomplete even if previously checked
  genaiEngine.setGenAITopicStatus(gm, "gm-m01-t01", "Needs Revision");
  assert.equal(gm.topics["gm-m01-t01"].completed, false);
  assert.equal(gm.topics["gm-m01-t01"].status, "Needs Revision");

  // Unchecking resets completion cleanly
  genaiEngine.setGenAITopicCheckbox(gm, "gm-m01-t02", true);
  genaiEngine.setGenAITopicCheckbox(gm, "gm-m01-t02", false);
  assert.equal(gm.topics["gm-m01-t02"].completed, false);

  // Notes, bookmarks, resource links, and projects persist across reload without altering syllabus %
  gm.topics["gm-m06-t06"].bookmarked = true;
  gm.topics["gm-m06-t06"].notes.formulas = "Attention(Q,K,V) = softmax(QK^T / sqrt(d_k)) V";
  gm.topics["gm-m06-t06"].links.push({
    id: "gl1",
    title: "Attention Paper",
    url: "https://arxiv.org/abs/1706.03762",
    category: "Research Paper",
  });
  gm.projects["gp-01"].completed = true;
  store.saveState(state);

  const reloaded = store.loadState(curriculum);
  const gm2 = genaiEngine.ensureGenAIMasteryState(reloaded, genaiData);
  assert.equal(gm2.topics["gm-m06-t06"].bookmarked, true);
  assert.match(gm2.topics["gm-m06-t06"].notes.formulas, /sqrt\(d_k\)/);
  assert.equal(gm2.topics["gm-m06-t06"].links.length, 1);

  const prog2 = genaiEngine.computeGenAIProgress(genaiData, gm2);
  assert.equal(prog2.completedProjects, 1);
  assert.equal(prog2.completedTopics, 0);

  // Search and filter across all 22 modules
  const bmMatches = genaiEngine.filterGenAITopics(genaiData, gm2, "dot-product", "Bookmarked");
  assert.equal(bmMatches.length, 1);
  assert.equal(bmMatches[0].topic.id, "gm-m06-t06");
});
