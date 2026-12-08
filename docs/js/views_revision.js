/**
 * Part G: Spaced Repetition & Revision Centre (1, 3, 7, 14, 30 days adjustable + 1-5 rating + Weakest 10 + SVG accuracy chart).
 */

import { getRevisionBuckets, recordTopicRevision } from "./engine.js";
import { saveState, todayIso } from "./store.js";
import { escapeHtml } from "./ui_shared.js";

function renderAccuracySvg(ratings) {
  if (!ratings.length) {
    return `<p class="muted">Complete your first revision check-in below to populate your revision accuracy chart.</p>`;
  }
  const recent = ratings.slice(-20);
  const w = 480;
  const h = 110;
  const step = recent.length > 1 ? (w - 40) / (recent.length - 1) : 0;
  const pts = recent
    .map((r, i) => {
      const x = 20 + i * step;
      const y = h - 18 - ((Number(r.rating || 3) - 1) / 4) * (h - 36);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return `
    <svg viewBox="0 0 ${w} ${h}" class="rev-chart" role="img" aria-label="Revision rating trend">
      <line x1="20" y1="${h - 18}" x2="${w - 20}" y2="${h - 18}" stroke="var(--border)" />
      <line x1="20" y1="${h / 2}" x2="${w - 20}" y2="${h / 2}" stroke="var(--border)" stroke-dasharray="4 4" />
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${pts}" />
      ${recent
        .map((r, i) => {
          const x = 20 + i * step;
          const y = h - 18 - ((Number(r.rating || 3) - 1) / 4) * (h - 36);
          const color = r.rating < 3 ? "#f43f5e" : "var(--ok)";
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${color}" />`;
        })
        .join("")}
    </svg>
  `;
}

export function renderRevisionCentreView(root, { curriculum, state, onStateChange, onNavigate }) {
  const today = todayIso();
  const buckets = getRevisionBuckets(curriculum, state, today);

  const renderBucketList = (entries, emptyLabel) => {
    if (!entries.length) return `<p class="muted">${emptyLabel}</p>`;
    return entries
      .map(
        (e) => `
      <div class="rev-item-row">
        <div>
          <strong>${escapeHtml(e.topic.title)}</strong>
          <div class="muted">
            ${escapeHtml(e.subjectTitle)} · Status: ${escapeHtml(e.state.status)} ·
            Confidence: ${e.state.confidence}/5 · Next: ${escapeHtml(e.state.next_revision || "Immediate")}
          </div>
        </div>
        <div class="day-nav-btns">
          <span class="muted">Rate 1–5:</span>
          ${[1, 2, 3, 4, 5]
            .map(
              (score) =>
                `<button type="button" class="btn btn-secondary btn-xs rate-rev-btn" data-subj="${escapeHtml(e.subjectId)}" data-top="${escapeHtml(e.topic.id)}" data-score="${score}">${score}</button>`
            )
            .join("")}
        </div>
      </div>`
      )
      .join("");
  };

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>🔁 Spaced Repetition &amp; Revision Centre</h2>
          <p class="muted">Automatic Day 1, 3, 7, 14, 30 intervals · Rating &lt; 3 marks Needs Revision, queues questions &amp; suggests prerequisites</p>
        </div>
        <div class="subj-target-editor">
          <label>Intervals (days):
            <input id="rev-intervals-input" type="text" value="${escapeHtml((state.revisionIntervals || [1, 3, 7, 14, 30]).join(","))}" />
          </label>
          <button id="save-intervals-btn" class="btn btn-primary btn-sm" type="button">Save Intervals</button>
        </div>
      </div>

      <div id="rev-action-feedback" class="rev-feedback-banner" hidden></div>

      <div class="kpi-grid">
        <div class="kpi-card"><span class="kpi-label">Today's Revisions</span><strong class="kpi-val">${buckets.today.length}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Overdue Revisions</span><strong class="kpi-val">${buckets.overdue.length}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Upcoming Scheduled</span><strong class="kpi-val">${buckets.upcoming.length}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Logged Reviews</span><strong class="kpi-val">${buckets.historyRatings.length}</strong></div>
      </div>
    </section>

    <section class="panel-grid">
      <article class="card">
        <div class="card-header"><div><h2>Overdue Revisions</h2><p class="muted">Needs immediate attention or rated &lt; 3</p></div></div>
        <div class="rev-list">${renderBucketList(buckets.overdue, "No overdue revisions!")}</div>

        <div class="card-header" style="margin-top:1.1rem"><div><h2>Today's Revision List</h2><p class="muted">Due ${today}</p></div></div>
        <div class="rev-list">${renderBucketList(buckets.today, "No revisions due today. Rate any topic below to schedule it.")}</div>
      </article>

      <article class="card">
        <div class="card-header"><div><h2>Revision Accuracy Chart</h2><p class="muted">Understanding ratings (1–5) across recent sessions</p></div></div>
        ${renderAccuracySvg(buckets.historyRatings)}

        <div class="card-header" style="margin-top:1rem"><div><h2>Weakest 10 Topics</h2><p class="muted">Lowest confidence scores</p></div></div>
        <div class="rev-list">${renderBucketList(buckets.weakest10, "No topics tracked yet.")}</div>
      </article>
    </section>

    <section class="card">
      <div class="card-header"><div><h2>Upcoming Revision Schedule</h2><p class="muted">Next 20 scheduled spaced-repetition checkpoints</p></div></div>
      <div class="rev-list">${renderBucketList(buckets.upcoming, "Complete any topic inside a subject dashboard to schedule Day 1 / 3 / 7 / 14 / 30 reviews.")}</div>
    </section>
  `;

  document.getElementById("save-intervals-btn")?.addEventListener("click", () => {
    const parsed = document
      .getElementById("rev-intervals-input")
      .value.split(",")
      .map((x) => Math.max(1, parseInt(x.trim(), 10)))
      .filter((n) => !Number.isNaN(n));
    if (parsed.length) {
      state.revisionIntervals = parsed;
      saveState(state);
      onStateChange();
    }
  });

  root.querySelectorAll(".rate-rev-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.getAttribute("data-subj");
      const tid = btn.getAttribute("data-top");
      const score = Number(btn.getAttribute("data-score"));
      const subj = (curriculum.subjects || []).find((s) => s.id === sid);
      const topMeta = subj?.topics?.find((t) => t.id === tid);
      const tState = state.topics[tid];
      if (!tState) return;

      const outcome = recordTopicRevision(topMeta, tState, score, state.revisionIntervals, curriculum, today);

      // Queue related questions into revision status
      for (const qid of outcome.queuedQuestions) {
        const qp = state.questionProgress[qid] || { status: "TODO", confidence: 2, attempts: [] };
        qp.status = "NEEDS REVISION";
        state.questionProgress[qid] = qp;
      }

      saveState(state);

      const banner = document.getElementById("rev-action-feedback");
      if (outcome.needsRevision) {
        const prereqText = outcome.recommendedPrereqs.length
          ? ` Recommended prerequisites: ${outcome.recommendedPrereqs.map((p) => p.title).join(", ")}.`
          : "";
        const qText = outcome.queuedQuestions.length
          ? ` Added ${outcome.queuedQuestions.length} related question(s) to your revision queue.`
          : "";
        banner.hidden = false;
        banner.innerHTML = `<strong>Marked NEEDS REVISION:</strong> "${escapeHtml(topMeta?.title || tid)}" rated ${score}/5. Rescheduled for ${outcome.nextRevision}.${escapeHtml(prereqText + qText)}`;
      } else {
        onStateChange();
      }
    });
  });

  // Allow quick jump to question bank if needed
  void onNavigate;
}
