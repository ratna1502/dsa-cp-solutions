/**
 * Simple Revision Centre: 3 categories (Wrong/Needs Revision Questions, Topics to Revise, Bookmarked Questions)
 * + optional spaced-repetition self-check without forced dates or overdue warnings.
 */

import { getRevisionQueues, recordOptionalRevision } from "./engine.js";
import { recordPracticeDay, saveState } from "./store.js";
import { escapeHtml } from "./ui_shared.js";

export function renderRevisionCentreView(root, { curriculum, state, onStateChange, onNavigate }) {
  const queues = getRevisionQueues(curriculum, state);

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>🔁 Simple Revision Centre</h2>
          <p class="muted">Revise whenever you want — zero forced dates or overdue pressure</p>
        </div>
        <div class="subj-target-editor">
          <label>Optional Spaced Intervals (days):
            <input id="opt-rev-intervals" type="text" value="${escapeHtml((state.revisionIntervals || [1, 3, 7, 14, 30]).join(","))}" />
          </label>
          <button id="save-opt-rev-btn" type="button" class="btn btn-secondary btn-sm">Save</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Questions I Got Wrong / Revise</span>
          <strong class="kpi-val">${queues.wrongQuestions.length}</strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Topics I Want to Revise</span>
          <strong class="kpi-val">${queues.revisionTopics.length}</strong>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Bookmarked Questions</span>
          <strong class="kpi-val">${queues.bookmarkedQuestions.length}</strong>
        </div>
      </div>
      <p id="rev-gentle-msg" class="muted" style="margin-top:0.65rem"></p>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h3>1. Questions I Got Wrong / Need Revision (${queues.wrongQuestions.length})</h3>
          <p class="muted">Questions marked Attempted or Needs revision</p>
        </div>
      </div>
      <div class="rev-list">
        ${
          queues.wrongQuestions.length === 0
            ? `<p class="muted">None right now. Any question marked "Attempted" or "Needs revision" appears here automatically.</p>`
            : queues.wrongQuestions
                .map(
                  (item) => `
                <div class="rev-item-row">
                  <div>
                    <strong>${escapeHtml(item.question.title)}</strong>
                    <div class="muted">${escapeHtml(item.subject.title)} · ${escapeHtml(item.topic.title)} · Status: ${escapeHtml(item.progress.status)}</div>
                    ${item.progress.notes ? `<div class="muted">Note: ${escapeHtml(item.progress.notes)}</div>` : ""}
                  </div>
                  <div class="day-nav-btns">
                    <a class="chip-link" href="${escapeHtml(item.question.url)}" target="_blank" rel="noopener noreferrer">Practice ↗</a>
                    <button type="button" class="btn btn-secondary btn-xs mark-q-solved-btn" data-qid="${escapeHtml(item.question.id)}">Mark Solved</button>
                    <button type="button" class="btn btn-primary btn-xs open-q-topic-btn" data-subj="${escapeHtml(item.subject.id)}" data-top="${escapeHtml(item.topic.id)}">Open Topic →</button>
                  </div>
                </div>`
                )
                .join("")
        }
      </div>
    </section>

    <section class="panel-grid">
      <article class="card">
        <div class="card-header">
          <div>
            <h3>2. Topics I Want to Revise (${queues.revisionTopics.length})</h3>
            <p class="muted">Optional self-rating (1–5) suggests your next review cadence</p>
          </div>
        </div>
        <div class="rev-list">
          ${
            queues.revisionTopics.length === 0
              ? `<p class="muted">No topics flagged for revision. Use "Flag for Revision" inside any topic anytime.</p>`
              : queues.revisionTopics
                  .map(
                    (item) => `
                  <div class="rev-item-row">
                    <div>
                      <strong>${escapeHtml(item.topic.title)}</strong>
                      <div class="muted">${escapeHtml(item.subject.title)}</div>
                    </div>
                    <div class="day-nav-btns">
                      <span class="muted">Rate 1–5:</span>
                      ${[1, 2, 3, 4, 5]
                        .map(
                          (sc) =>
                            `<button type="button" class="btn btn-secondary btn-xs rate-topic-rev-btn" data-top="${escapeHtml(item.topic.id)}" data-score="${sc}">${sc}</button>`
                        )
                        .join("")}
                      <button type="button" class="btn btn-primary btn-xs open-q-topic-btn" data-subj="${escapeHtml(item.subject.id)}" data-top="${escapeHtml(item.topic.id)}">Open →</button>
                    </div>
                  </div>`
                  )
                  .join("")
          }
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h3>3. Bookmarked Questions (${queues.bookmarkedQuestions.length})</h3>
            <p class="muted">Your starred questions for quick review</p>
          </div>
        </div>
        <div class="rev-list">
          ${
            queues.bookmarkedQuestions.length === 0
              ? `<p class="muted">Bookmark any question inside a topic to save it here.</p>`
              : queues.bookmarkedQuestions
                  .map(
                    (item) => `
                  <div class="rev-item-row">
                    <div>
                      <strong>${escapeHtml(item.question.title)}</strong>
                      <div class="muted">${escapeHtml(item.subject.title)} · ${escapeHtml(item.question.difficulty)} · ${escapeHtml(item.progress.status)}</div>
                    </div>
                    <div class="day-nav-btns">
                      <a class="chip-link" href="${escapeHtml(item.question.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
                      <button type="button" class="btn btn-secondary btn-xs unbookmark-btn" data-qid="${escapeHtml(item.question.id)}">Remove ★</button>
                    </div>
                  </div>`
                  )
                  .join("")
          }
        </div>
      </article>
    </section>
  `;

  document.getElementById("save-opt-rev-btn")?.addEventListener("click", () => {
    const parsed = document
      .getElementById("opt-rev-intervals")
      .value.split(",")
      .map((x) => Math.max(1, parseInt(x.trim(), 10)))
      .filter((n) => !Number.isNaN(n));
    if (parsed.length) {
      state.revisionIntervals = parsed;
      saveState(state);
      document.getElementById("rev-gentle-msg").textContent = `Saved optional intervals: ${parsed.join(", ")} days.`;
    }
  });

  root.querySelectorAll(".mark-q-solved-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const qid = btn.getAttribute("data-qid");
      if (state.questionProgress[qid]) {
        state.questionProgress[qid].status = "Solved";
        recordPracticeDay(state, qid, "Solved");
        saveState(state);
        window.dispatchEvent(new CustomEvent("luna:streak-updated"));
        onStateChange();
      }
    });
  });

  root.querySelectorAll(".unbookmark-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const qid = btn.getAttribute("data-qid");
      if (state.questionProgress[qid]) {
        state.questionProgress[qid].bookmarked = false;
        saveState(state);
        onStateChange();
      }
    });
  });

  root.querySelectorAll(".rate-topic-rev-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tid = btn.getAttribute("data-top");
      const score = Number(btn.getAttribute("data-score"));
      const ts = state.topics[tid];
      if (!ts) return;
      const res = recordOptionalRevision(ts, score, state.revisionIntervals);
      saveState(state);
      onStateChange();
      const msg = document.getElementById("rev-gentle-msg");
      if (msg) {
        msg.textContent = res.needsRevision
          ? `Kept in revision queue (rating ${res.rating}/5). Optional suggested revisit: ~${res.suggestedGapDays} day(s).`
          : `Marked reviewed (rating ${res.rating}/5). Optional next check-in suggestion: ~${res.suggestedGapDays} day(s).`;
      }
    });
  });

  root.querySelectorAll(".open-q-topic-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      onNavigate(`subject:${btn.getAttribute("data-subj")}`, {
        topicId: btn.getAttribute("data-top"),
      });
    });
  });
}
