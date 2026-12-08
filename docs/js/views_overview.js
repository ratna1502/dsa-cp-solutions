/**
 * Simple Self-Paced Main Dashboard for LUNA's Centre with Daily Practice Streak Questions.
 */

import {
  computeSelfPacedSummary,
  getContinueTarget,
  getDailyStreakQuestions,
  getTopicQuestionCounts,
} from "./engine.js";
import { recordPracticeDay, saveState } from "./store.js";
import { escapeHtml } from "./ui_shared.js";

export function renderOverviewView(root, { curriculum, state, onNavigate, onStateChange }) {
  const summary = computeSelfPacedSummary(curriculum, state);
  const target = getContinueTarget(curriculum, state);
  const qCounts = target ? getTopicQuestionCounts(target.topic, state) : { practiced: 0, solved: 0, total: 0 };
  const streakPicks = getDailyStreakQuestions(curriculum, state);

  root.innerHTML = `
    <section class="card hero-continue-card">
      <div class="continue-main">
        <div>
          <span class="badge-pill">Resume From Last Position</span>
          <h2>${target ? escapeHtml(target.topic.title) : "All Topics Completed"}</h2>
          <p class="muted">
            ${
              target
                ? `Current Subject: <strong>${escapeHtml(target.subject.title)}</strong> · Current Chapter: <strong>${escapeHtml(target.chapter.title)}</strong> · Questions: ${qCounts.practiced} practiced · ${qCounts.solved} / ${qCounts.total} solved`
                : "You have completed the full syllabus. Revisit any topic or question at your own pace."
            }
          </p>
        </div>
        ${
          target
            ? `<button id="continue-learning-btn" type="button" class="btn btn-primary">▶ Continue Learning</button>`
            : `<button id="continue-learning-btn" type="button" class="btn btn-primary">Open Revision</button>`
        }
      </div>

      <div class="progress-wrap" style="margin-top:0.85rem; margin-bottom:0;">
        <div class="progress-bar"><div class="progress-fill" style="width:${summary.overallPct}%"></div></div>
        <span class="progress-text">Overall Learning Progress: <strong>${summary.overallPct}%</strong> (${summary.completedTopics} / ${summary.totalTopics} topics)</span>
      </div>
    </section>

    <section class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Practice Streak</span>
        <strong class="kpi-val">🔥 ${summary.streakDays}d</strong>
        <span class="muted">${summary.practicedToday} question(s) practiced today</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Overall Progress</span>
        <strong class="kpi-val">${summary.overallPct}%</strong>
        <span class="muted">${summary.completedTopics} / ${summary.totalTopics} topics complete</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Questions Completed</span>
        <strong class="kpi-val">${summary.solvedQuestions} / ${summary.totalQuestions}</strong>
        <span class="muted">${summary.wrongOrReviseQuestions} to revisit</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Bookmarked Questions</span>
        <strong class="kpi-val">${summary.bookmarkedQuestions}</strong>
        <button type="button" class="chip-link nav-jump-btn" data-nav="revision">Open Bookmarks →</button>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Topics Needing Revision</span>
        <strong class="kpi-val">${summary.topicsNeedingRevision}</strong>
        <button type="button" class="chip-link nav-jump-btn" data-nav="revision">Revise When Ready →</button>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total Study Hours</span>
        <strong class="kpi-val">${summary.totalStudyHours}h</strong>
        <span class="muted">Today: ${summary.todayStudyHours}h${state.optionalDailyHours > 0 ? ` · Goal: ${state.optionalDailyHours}h` : ""}</span>
      </div>
    </section>

    <!-- Today's Streak Questions across Python, DSA, SQL, Math/Data & ML/AI -->
    <section class="card">
      <div class="card-header">
        <div>
          <h2>🔥 Today's Streak Questions (Keep Your Daily Momentum)</h2>
          <p class="muted">Solve or attempt at least 1 question across Python, DSA, SQL, Math/Data, or ML/AI to extend your streak</p>
        </div>
        <span class="streak-badge">🔥 ${summary.streakDays}d streak · ${summary.practicedToday} today</span>
      </div>
      <div class="streak-questions-grid">
        ${streakPicks
          .map((item) => {
            const qp = state.questionProgress[item.question.id] || { status: "Not attempted" };
            return `
            <article class="streak-q-card">
              <div class="qbank-badges">
                <span class="badge-pill accent">${escapeHtml(item.pillar)}</span>
                <span class="badge-pill diff-${String(item.question.difficulty || "medium").toLowerCase()}">${escapeHtml(item.question.difficulty)}</span>
                <span class="badge-pill">${escapeHtml(item.question.source)}</span>
              </div>
              <a class="topic-q-link" href="${escapeHtml(item.question.url)}" target="_blank" rel="noopener noreferrer">
                ${escapeHtml(item.question.title)} ↗
              </a>
              <span class="muted">${escapeHtml(item.subject.nav_label)} · ${escapeHtml(item.topic.title)}</span>
              <div class="topic-q-actions" style="margin-top:auto;">
                <select class="streak-q-status" data-qid="${escapeHtml(item.question.id)}" aria-label="Status for ${escapeHtml(item.question.title)}">
                  ${(curriculum.question_statuses || ["Not attempted", "Attempted", "Solved", "Needs revision"])
                    .map((st) => `<option value="${st}" ${qp.status === st ? "selected" : ""}>${st}</option>`)
                    .join("")}
                </select>
                <button type="button" class="btn btn-secondary btn-xs streak-open-topic" data-subj="${escapeHtml(item.subject.id)}" data-top="${escapeHtml(item.topic.id)}">Topic →</button>
                <a class="btn btn-primary btn-xs" href="${escapeHtml(item.question.url)}" target="_blank" rel="noopener noreferrer">Solve ↗</a>
              </div>
            </article>`;
          })
          .join("")}
      </div>
    </section>

    <section class="panel-grid">
      <article class="card">
        <div class="card-header">
          <div>
            <h2>All Subjects (${summary.subjectSummaries.length})</h2>
            <p class="muted">Ordered self-paced syllabus — pick up anywhere at your own pace</p>
          </div>
          <div class="subj-target-editor">
            <label title="Optional personal daily study goal (0 = none)">Optional Daily Goal (h):
              <input id="opt-daily-goal-inp" type="number" min="0" max="16" step="0.5" value="${state.optionalDailyHours || 0}" />
            </label>
            <button id="save-opt-goal-btn" type="button" class="btn btn-secondary btn-xs">Save</button>
          </div>
        </div>

        <div class="subject-nav-grid">
          ${summary.subjectSummaries
            .map(
              (s) => `
            <button type="button" class="subj-dash-card nav-jump-btn" data-nav="subject:${escapeHtml(s.id)}">
              <div class="subj-dash-top">
                <strong>${escapeHtml(s.nav_label)}</strong>
                <span class="badge-pill">${s.pct}%</span>
              </div>
              <div class="progress-bar"><div class="progress-fill" style="width:${s.pct}%"></div></div>
              <div class="subj-dash-meta">
                <span>${s.topics_done}/${s.topics_total} topics</span>
                <span>${s.questions_practiced} prac · ${s.questions_solved}/${s.questions_total} Qs · ${s.actual_hours}h</span>
              </div>
            </button>`
            )
            .join("")}
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2>CP, Contests &amp; Practice Portals</h2>
            <p class="muted">Your connected coding accounts, solved archive, hackathons &amp; tutorials</p>
          </div>
        </div>
        <div class="pulse-list">
          <div class="pulse-row">
            <span><strong>CP &amp; DSA Practice Dashboard</strong></span>
            <button type="button" class="btn btn-primary btn-sm nav-jump-btn" data-nav="cp-hub">Open CP &amp; DSA →</button>
          </div>
          <div class="pulse-row">
            <span><strong>All ${summary.totalQuestions} Questions (Search &amp; Filter)</strong></span>
            <button type="button" class="btn btn-secondary btn-sm nav-jump-btn" data-nav="qbank">Question Bank →</button>
          </div>
          <div class="pulse-row">
            <span><strong>Simple Revision (3 Queues)</strong></span>
            <button type="button" class="btn btn-secondary btn-sm nav-jump-btn" data-nav="revision">Revision →</button>
          </div>
          <div class="pulse-row">
            <span><strong>Notes &amp; Resource Library</strong></span>
            <button type="button" class="btn btn-secondary btn-sm nav-jump-btn" data-nav="notes">Notes Library →</button>
          </div>
          <div class="pulse-row">
            <span><strong>Projects &amp; Interviews</strong></span>
            <div class="day-nav-btns">
              <button type="button" class="btn btn-secondary btn-xs nav-jump-btn" data-nav="projects">Projects</button>
              <button type="button" class="btn btn-secondary btn-xs nav-jump-btn" data-nav="interviews">Interviews</button>
            </div>
          </div>
        </div>
      </article>
    </section>
  `;

  document.getElementById("continue-learning-btn")?.addEventListener("click", () => {
    if (target) {
      onNavigate(`subject:${target.subject.id}`, { topicId: target.topic.id });
    } else {
      onNavigate("revision");
    }
  });

  document.getElementById("save-opt-goal-btn")?.addEventListener("click", () => {
    state.optionalDailyHours = Math.max(0, Number(document.getElementById("opt-daily-goal-inp").value || 0));
    saveState(state);
    onStateChange();
  });

  root.querySelectorAll(".streak-q-status").forEach((sel) => {
    sel.addEventListener("change", () => {
      const qid = sel.getAttribute("data-qid");
      if (!state.questionProgress[qid]) {
        state.questionProgress[qid] = { status: "Not attempted", notes: "", bookmarked: false };
      }
      state.questionProgress[qid].status = sel.value;
      recordPracticeDay(state, qid, sel.value);
      saveState(state);
      window.dispatchEvent(new CustomEvent("luna:streak-updated"));
      onStateChange();
    });
  });

  root.querySelectorAll(".streak-open-topic").forEach((btn) => {
    btn.addEventListener("click", () => {
      onNavigate(`subject:${btn.getAttribute("data-subj")}`, {
        topicId: btn.getAttribute("data-top"),
      });
    });
  });

  root.querySelectorAll(".nav-jump-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      onNavigate(btn.getAttribute("data-nav"));
    });
  });
}
