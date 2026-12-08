/**
 * Parts B, C & D: Subject-Wise Learning Dashboard + Individual Topic Tracking + Notes/Links + Study Timer.
 */

import { applyTopicStatusChange, computeAnalytics } from "./engine.js";
import { saveState, todayIso } from "./store.js";
import { formatDurationMs, getElapsedMs, pauseTopicTimer, startTopicTimer, stopAndLogTimer } from "./timer.js";
import { escapeHtml, mountNotesAndLinksEditor } from "./ui_shared.js";

export function renderSubjectView(root, { subjectId, curriculum, state, submissions, onStateChange, onNavigate }) {
  const subj = (curriculum.subjects || []).find((s) => s.id === subjectId);
  if (!subj) {
    root.innerHTML = `<section class="card"><p>Subject not found.</p></section>`;
    return;
  }

  const analytics = computeAnalytics(curriculum, state, submissions);
  const sStat = analytics.subjectStats.find((s) => s.id === subjectId) || {
    target_hours: subj.target_hours,
    actual_hours: 0,
    remaining_hours: subj.target_hours,
    completion_pct: 0,
    avg_confidence: 3,
    topics_done: 0,
    topics_total: subj.topics.length,
  };

  const subjNotesContainerState = state.subjectNotes[subjectId];
  const subjQuestions = (curriculum.questions || []).filter((q) => q.subject_id === subjectId);

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>${escapeHtml(subj.title)}</h2>
          <p class="muted">${escapeHtml(subj.description)}</p>
        </div>
        <div class="subj-target-editor">
          <label for="subj-target-hours-input">Target Hours:</label>
          <input id="subj-target-hours-input" type="number" min="1" step="1" value="${sStat.target_hours}" />
          <button id="save-subj-hours-btn" class="btn btn-primary btn-sm" type="button">Save Target</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Completion</span>
          <strong class="kpi-val">${sStat.completion_pct}%</strong>
          <span class="muted">${sStat.topics_done} / ${sStat.topics_total} topics completed</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Actual vs Planned</span>
          <strong class="kpi-val">${sStat.actual_hours}h / ${sStat.target_hours}h</strong>
          <span class="muted">${sStat.remaining_hours}h remaining</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Confidence Avg</span>
          <strong class="kpi-val">${sStat.avg_confidence} / 5</strong>
          <span class="muted">Priority ${subj.priority}/5</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Practice Questions</span>
          <strong class="kpi-val">${subjQuestions.length}</strong>
          <button type="button" class="chip-link" id="open-subj-qbank-btn">Open in Question Bank →</button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Topics &amp; Individual Progress (${subj.topics.length})</h2>
          <p class="muted">Track hours, live study timer, status, revision dates, notes &amp; document links per topic</p>
        </div>
        <div class="archive-controls">
          <input id="topic-search-input" type="search" placeholder="Filter topics…" />
          <select id="topic-status-filter">
            <option value="ALL">All statuses</option>
            ${(curriculum.statuses || []).map((st) => `<option value="${st}">${st}</option>`).join("")}
          </select>
        </div>
      </div>
      <div id="topic-cards-list" class="topic-cards-list"></div>
      <div id="topic-feedback-msg" class="muted"></div>
    </section>

    <section class="card" id="subject-notes-mount"></section>
  `;

  document.getElementById("save-subj-hours-btn")?.addEventListener("click", () => {
    const val = Math.max(1, Number(document.getElementById("subj-target-hours-input").value || subj.target_hours));
    state.subjectSettings[subjectId].target_hours = val;
    saveState(state);
    onStateChange();
  });

  document.getElementById("open-subj-qbank-btn")?.addEventListener("click", () => {
    onNavigate("qbank", { subjectId });
  });

  mountNotesAndLinksEditor(document.getElementById("subject-notes-mount"), {
    title: `${subj.title} — Subject-Level Notes & Links`,
    noteObj: subjNotesContainerState.notes,
    linksArr: subjNotesContainerState.links,
    onSave: () => saveState(state),
  });

  const renderTopics = () => {
    const list = document.getElementById("topic-cards-list");
    const q = (document.getElementById("topic-search-input").value || "").trim().toLowerCase();
    const stFilter = document.getElementById("topic-status-filter").value;

    const filtered = (subj.topics || []).filter((t) => {
      const ts = state.topics[t.id];
      if (stFilter !== "ALL" && ts.status !== stFilter) return false;
      if (!q) return true;
      return `${t.title} ${(t.subtopics || []).join(" ")}`.toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      list.innerHTML = `<p class="muted">No topics match this filter.</p>`;
      return;
    }

    list.innerHTML = "";
    for (const t of filtered) {
      const ts = state.topics[t.id];
      const isTimerActive = state.activeTimer.topic_id === t.id;
      const clockText = isTimerActive ? formatDurationMs(getElapsedMs(state.activeTimer)) : "00:00:00";

      const card = document.createElement("article");
      card.className = "topic-card";
      card.innerHTML = `
        <div class="topic-card-top">
          <div>
            <h3>${escapeHtml(t.title)}</h3>
            <div class="topic-subtopics">
              ${(t.subtopics || []).map((sub) => `<span class="badge-pill">${escapeHtml(sub)}</span>`).join("")}
            </div>
            <p class="muted topic-assign">Assignment: ${escapeHtml(t.assignment || "")}</p>
          </div>
          <div class="topic-timer-box">
            <span class="timer-clock" data-topic-clock="${escapeHtml(t.id)}">${clockText}</span>
            <button type="button" class="btn btn-primary btn-xs topic-timer-start">
              ${isTimerActive && state.activeTimer.running ? "⏸ Pause" : "▶ Study Timer"}
            </button>
            ${
              isTimerActive
                ? `<button type="button" class="btn btn-secondary btn-xs topic-timer-stop">⏹ Log</button>`
                : ""
            }
          </div>
        </div>

        <div class="topic-fields-grid">
          <label>Status
            <select class="t-field" data-prop="status">
              ${(curriculum.statuses || [])
                .map((st) => `<option value="${st}" ${ts.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </label>
          <label>Planned (h)
            <input type="number" step="0.5" min="0" class="t-field" data-prop="planned_hours" value="${ts.planned_hours}" />
          </label>
          <label>Actual (h)
            <input type="number" step="0.1" min="0" class="t-field" data-prop="actual_hours" value="${ts.actual_hours}" />
          </label>
          <label>Completion %
            <input type="number" min="0" max="100" class="t-field" data-prop="completion_pct" value="${ts.completion_pct}" />
          </label>
          <label>Start Date
            <input type="date" class="t-field" data-prop="start_date" value="${escapeHtml(ts.start_date || "")}" />
          </label>
          <label>Target Date
            <input type="date" class="t-field" data-prop="target_date" value="${escapeHtml(ts.target_date || "")}" />
          </label>
          <label>Q Attempted
            <input type="number" min="0" class="t-field" data-prop="questions_attempted" value="${ts.questions_attempted}" />
          </label>
          <label>Q Solved
            <input type="number" min="0" class="t-field" data-prop="questions_solved" value="${ts.questions_solved}" />
          </label>
          <label>Confidence (1–5)
            <input type="number" min="1" max="5" class="t-field" data-prop="confidence" value="${ts.confidence}" />
          </label>
          <label>Last Studied
            <input type="date" class="t-field" data-prop="last_studied" value="${escapeHtml(ts.last_studied || "")}" />
          </label>
          <label>Next Revision
            <input type="date" class="t-field" data-prop="next_revision" value="${escapeHtml(ts.next_revision || "")}" />
          </label>
          <label class="assess-check">
            <input type="checkbox" class="t-assess-check" ${ts.assessment_passed ? "checked" : ""} />
            Assessment Passed (needed for MASTERED)
          </label>
        </div>

        ${
          (t.resources || []).length
            ? `<div class="platform-links">
                <span class="muted">Curated Resources:</span>
                ${t.resources
                  .map(
                    (r) =>
                      `<a class="chip-link" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)} ↗</a>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        <div class="topic-card-actions">
          <button type="button" class="btn btn-secondary btn-sm toggle-topic-notes-btn">
            📝 Notes &amp; MY NOTES Links (${(ts.links || []).length} links)
          </button>
        </div>
        <div class="topic-notes-drawer" hidden></div>
      `;

      card.querySelector(".topic-timer-start")?.addEventListener("click", () => {
        if (state.activeTimer.topic_id === t.id && state.activeTimer.running) {
          pauseTopicTimer(state);
        } else {
          startTopicTimer(state, subjectId, t.id);
        }
        onStateChange();
      });

      card.querySelector(".topic-timer-stop")?.addEventListener("click", () => {
        stopAndLogTimer(state);
        onStateChange();
      });

      card.querySelectorAll(".t-field").forEach((inp) => {
        inp.addEventListener("change", () => {
          const prop = inp.getAttribute("data-prop");
          if (prop === "status") {
            const res = applyTopicStatusChange(ts, inp.value, state.revisionIntervals, todayIso());
            const msgEl = document.getElementById("topic-feedback-msg");
            if (!res.allowed && msgEl) {
              msgEl.textContent = `⚠ ${t.title}: ${res.reason}`;
              inp.value = ts.status;
            } else if (msgEl) {
              msgEl.textContent = "";
            }
          } else if (inp.type === "number") {
            ts[prop] = Number(inp.value || 0);
          } else {
            ts[prop] = inp.value;
          }
          saveState(state);
          renderTopics();
        });
      });

      card.querySelector(".t-assess-check")?.addEventListener("change", (ev) => {
        ts.assessment_passed = ev.target.checked;
        saveState(state);
      });

      const drawer = card.querySelector(".topic-notes-drawer");
      card.querySelector(".toggle-topic-notes-btn")?.addEventListener("click", () => {
        drawer.hidden = !drawer.hidden;
        if (!drawer.hidden && !drawer.dataset.mounted) {
          drawer.dataset.mounted = "1";
          mountNotesAndLinksEditor(drawer, {
            title: `${t.title} — Topic Notes & Document Links`,
            noteObj: ts.notes,
            linksArr: ts.links,
            onSave: () => saveState(state),
          });
        }
      });

      list.appendChild(card);
    }
  };

  document.getElementById("topic-search-input")?.addEventListener("input", renderTopics);
  document.getElementById("topic-status-filter")?.addEventListener("change", renderTopics);
  renderTopics();
}
