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
