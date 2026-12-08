/**
 * Part K: Command Centre Overview Dashboard + Quick Subject & Module Cards.
 */

import { computeAnalytics, getRevisionBuckets, recommendNextActions } from "./engine.js";
import { todayIso } from "./store.js";
import { escapeHtml } from "./ui_shared.js";

export function renderOverviewView(root, { curriculum, state, submissions, onNavigate }) {
  const today = todayIso();
  const analytics = computeAnalytics(curriculum, state, submissions);
  const revisions = getRevisionBuckets(curriculum, state, today);
  const nextActions = recommendNextActions(curriculum, state, today);

  const overdueReminders = (state.reminders || []).filter(
    (r) => !r.completed && r.due_at && r.due_at.slice(0, 10) < today
  );
  const todayReminders = (state.reminders || []).filter(
    (r) => !r.completed && r.due_at && r.due_at.slice(0, 10) === today
  );
  const upcomingMocks = (state.reminders || []).filter(
    (r) => !r.completed && /interview|assessment|contest|deadline/i.test(`${r.category} ${r.title}`)
  );

  root.innerHTML = `
    <section class="card hero-overview">
      <div class="card-header">
        <div>
          <h2>Command Centre Overview</h2>
          <p class="muted">Industry-readiness telemetry across all 16 subjects, projects, revisions, and interviews</p>
        </div>
        <div class="readiness-pill">
          Industry Readiness: <strong>${analytics.industryReadiness}%</strong>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Planned Hours</span>
          <strong class="kpi-val">${analytics.totalPlannedHours}h</strong>
          <span class="muted">Editable across 16 subjects</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Completed Hours</span>
          <strong class="kpi-val">${analytics.totalActualHours}h</strong>
          <span class="muted">${analytics.remainingHours}h remaining</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Weekly Hours</span>
          <strong class="kpi-val">${analytics.hoursThisWeek}h</strong>
          <span class="muted">Target ${state.planner.weekly_target_hours}h/wk · ${analytics.avgDailyHours}h/day avg</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Syllabus Completion</span>
          <strong class="kpi-val">${analytics.syllabusPct}%</strong>
          <span class="muted">${analytics.masteredTopics} / ${analytics.totalTopics} topics mastered</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Questions Tracked</span>
          <strong class="kpi-val">${analytics.qMastered} / ${analytics.qTotal}</strong>
          <span class="muted">${analytics.qAttempted} attempted · ${analytics.cpSolved} CP synced</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Projects Completed</span>
          <strong class="kpi-val">${analytics.projectsCompleted} / ${analytics.projectsTotal}</strong>
          <span class="muted">Flagships + ML/GenAI builds</span>
        </div>
      </div>
    </section>

    <section class="panel-grid">
      <article class="card">
        <div class="card-header">
          <div>
            <h2>🎯 WHAT SHOULD I DO NEXT?</h2>
            <p class="muted">Prioritized automatically from overdue revisions, weak subjects, and pending topics</p>
          </div>
        </div>
        <div class="action-feed">
          ${nextActions
            .map(
              (act) => `
            <div class="action-card">
              <div>
                <span class="badge-pill">${escapeHtml(act.priority)}</span>
                <div class="action-title">${escapeHtml(act.title)}</div>
                <div class="muted">${escapeHtml(act.reason)}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm nav-jump-btn" data-nav="${escapeHtml(act.targetView)}">
                ${escapeHtml(act.cta)} →
              </button>
            </div>`
            )
            .join("")}
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2>Today's Pulse &amp; Deadlines</h2>
            <p class="muted">${today}</p>
          </div>
        </div>
        <div class="pulse-list">
          <div class="pulse-row">
            <span>Today's Revisions</span>
            <button type="button" class="chip-link nav-jump-btn" data-nav="revision">${revisions.today.length} due today · ${revisions.overdue.length} overdue →</button>
          </div>
          <div class="pulse-row">
            <span>Overdue &amp; Today Reminders</span>
            <button type="button" class="chip-link nav-jump-btn" data-nav="planner">${overdueReminders.length} overdue · ${todayReminders.length} today →</button>
          </div>
          <div class="pulse-row">
            <span>Upcoming Assessments / Interviews</span>
            <button type="button" class="chip-link nav-jump-btn" data-nav="interviews">${upcomingMocks.length} scheduled →</button>
          </div>
          <div class="pulse-row">
            <span>Daily CP &amp; Hackathons Hub</span>
            <button type="button" class="chip-link nav-jump-btn" data-nav="cp-hub">Open CP, Kaggle &amp; Unstop →</button>
          </div>
        </div>

        <h3 class="subhead-sm">Weakest Subjects</h3>
        <div class="weak-list">
          ${analytics.weakestSubjects
            .map(
              (s) => `
            <button type="button" class="weak-row nav-jump-btn" data-nav="subject:${escapeHtml(s.id)}">
              <span>${escapeHtml(s.title)}</span>
              <span class="muted">Conf ${s.avg_confidence}/5 · ${s.completion_pct}%</span>
            </button>`
            )
            .join("")}
        </div>
      </article>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Subject-Wise Progress &amp; Command Navigation</h2>
          <p class="muted">Click any subject or workspace module to open its dashboard</p>
        </div>
      </div>

      <div class="subject-nav-grid">
        ${analytics.subjectStats
          .map(
            (s) => `
          <button type="button" class="subj-dash-card nav-jump-btn" data-nav="${s.id === "dsa" ? "cp-hub" : `subject:${escapeHtml(s.id)}`}">
            <div class="subj-dash-top">
              <strong>${escapeHtml(s.nav_label)}</strong>
              <span class="badge-pill">${s.completion_pct}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${s.completion_pct}%"></div></div>
            <div class="subj-dash-meta">
              <span>${s.actual_hours}h / ${s.target_hours}h</span>
              <span>${s.topics_done}/${s.topics_total} topics</span>
            </div>
          </button>`
          )
          .join("")}
      </div>

      <div class="module-shortcuts">
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="cp-hub">⚡ Daily CP &amp; DSA Hub</button>
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="qbank">❓ Unified Question Bank</button>
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="projects">🚀 Projects &amp; Portfolio</button>
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="interviews">🎤 Interview Prep</button>
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="notes">📚 Notes &amp; Knowledge Library</button>
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="revision">🔁 Revision Centre</button>
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="planner">📅 Study Planner &amp; Reminders</button>
        <button type="button" class="btn btn-secondary nav-jump-btn" data-nav="analytics">📊 Progress Analytics</button>
      </div>
    </section>
  `;

  root.querySelectorAll(".nav-jump-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      onNavigate(btn.getAttribute("data-nav"));
    });
  });
}
