import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// Minimal in-memory localStorage polyfill for testing store.js in Node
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

test("Persistence round-trips notes, external links, and topic updates", () => {
  localStorage.clear();
  const state = store.loadState(curriculum);
  state.topics["ml-05"].notes.body = "# Logistic Regression\n- Sigmoid output";
  state.topics["ml-05"].notes.favorite = true;
  state.topics["ml-05"].links.push({
    id: "lk-1",
    label: "Open my Google Docs notes",
    url: "https://docs.google.com/document/d/demo",
    category: "Google Docs",
  });
  store.saveState(state);

  const reloaded = store.loadState(curriculum);
  assert.equal(reloaded.topics["ml-05"].notes.favorite, true);
  assert.equal(reloaded.topics["ml-05"].links.length, 1);
  assert.equal(reloaded.topics["ml-05"].links[0].label, "Open my Google Docs notes");
});

test("MASTERED status enforces learning, practice, and assessment requirements", () => {
  const state = store.createInitialState(curriculum);
  const ts = state.topics["ml-04"];
  const blocked = engine.applyTopicStatusChange(ts, "MASTERED", state.revisionIntervals, "2026-12-09");
  assert.equal(blocked.allowed, false);
  assert.equal(ts.status, "COMPLETED");

  ts.completion_pct = 95;
  ts.questions_solved = 2;
  ts.assessment_passed = true;
  const ok = engine.applyTopicStatusChange(ts, "MASTERED", state.revisionIntervals, "2026-12-09");
  assert.equal(ok.allowed, true);
  assert.equal(ts.status, "MASTERED");
});

test("Spaced repetition schedules intervals and flags weak <3 ratings", () => {
  const state = store.createInitialState(curriculum);
  const mlSubj = curriculum.subjects.find((s) => s.id === "ml");
  const ml05 = mlSubj.topics.find((t) => t.id === "ml-05");
  const ts = state.topics["ml-05"];

  const weakOutcome = engine.recordTopicRevision(
    ml05,
    ts,
    2,
    state.revisionIntervals,
    curriculum,
    "2026-12-09"
  );
  assert.equal(weakOutcome.needsRevision, true);
  assert.equal(ts.status, "NEEDS REVISION");
  assert.equal(weakOutcome.nextRevision, "2026-12-10");
  assert.ok(weakOutcome.recommendedPrereqs.some((p) => p.id === "ml-04"));
  assert.ok(weakOutcome.queuedQuestions.includes("qb-ml-1"));

  const strongOutcome = engine.recordTopicRevision(
    ml05,
    ts,
    5,
    state.revisionIntervals,
    curriculum,
    "2026-12-10"
  );
  assert.equal(strongOutcome.needsRevision, false);
  assert.equal(ts.status, "COMPLETED");
  assert.equal(strongOutcome.nextRevision, "2026-12-13");
});

test("Weekly schedule respects daily available hours and generates next actions", () => {
  const state = store.createInitialState(curriculum);
  const schedule = engine.generateWeeklySchedule(curriculum, state, "2026-12-09");
  assert.equal(Object.keys(schedule).length, 7);
  for (const dayInfo of Object.values(schedule)) {
    assert.ok(dayInfo.planned_minutes <= dayInfo.available_minutes);
    assert.ok(dayInfo.sessions.length > 0);
  }
  const actions = engine.recommendNextActions(curriculum, state, "2026-12-09");
  assert.ok(actions.length >= 2);
});
