/**
 * Part J: Interview Preparation Tracker (9 Target Roles + 14 Interview Rounds + Mock Interview Logger).
 */

import { saveState, todayIso } from "./store.js";
import { escapeHtml, mountNotesAndLinksEditor } from "./ui_shared.js";

export function renderInterviewsView(root, { curriculum, state, onStateChange }) {
  const roles = curriculum.interview_roles || [];
  const rounds = curriculum.interview_rounds || [];
  const mocks = state.interviews.mocks || [];

  const weakRounds = rounds
    .map((r) => ({ ...r, state: state.interviews.rounds[r.id] }))
    .filter((r) => Number(r.state.confidence || 3) < 4)
    .sort((a, b) => a.state.confidence - b.state.confidence);

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>🎤 Technical Interview Preparation</h2>
          <p class="muted">Track readiness across 9 AI/Data target roles, 14 interview rounds, and mock scores</p>
        </div>
        <div class="subj-target-editor">
          <label>Target Role:
            <select id="target-role-sel">
              ${roles
                .map((r) => `<option value="${escapeHtml(r)}" ${state.interviews.selected_role === r ? "selected" : ""}>${escapeHtml(r)}</option>`)
                .join("")}
            </select>
          </label>
        </div>
      </div>

      <div class="pill-tabs">
        ${roles
          .map(
            (r) =>
              `<button type="button" class="pill-tab role-pill-btn ${state.interviews.selected_role === r ? "active" : ""}" data-role="${escapeHtml(r)}">${escapeHtml(r)}</button>`
          )
          .join("")}
      </div>
    </section>

    <section class="panel-grid">
      <article class="card">
        <div class="card-header">
          <div>
            <h2>Log Mock Interview</h2>
            <p class="muted">Record scores and identify weak rounds automatically</p>
          </div>
        </div>
        <form id="mock-form" class="add-q-form">
          <input id="mock-date" type="date" value="${todayIso()}" />
          <select id="mock-round">
            ${rounds.map((r) => `<option value="${escapeHtml(r.name)}">${escapeHtml(r.name)}</option>`).join("")}
          </select>
          <input id="mock-score" type="number" min="0" max="100" placeholder="Score (e.g. 78)" required />
          <input id="mock-weak" type="text" placeholder="Weak areas noticed..." />
          <button type="submit" class="btn btn-primary btn-sm">+ Log Mock Score</button>
        </form>
        <div class="rev-list" style="margin-top:0.85rem">
          ${
            mocks.length === 0
              ? `<p class="muted">No mock interviews logged yet.</p>`
              : mocks
                  .slice(0, 10)
                  .map(
                    (m) => `
                <div class="rev-item-row">
                  <div>
                    <strong>${escapeHtml(m.round)} (${escapeHtml(m.role)}) — ${m.score}/100</strong>
                    <div class="muted">${escapeHtml(m.date)} · Weak areas: ${escapeHtml(m.weak_areas || "None noted")}</div>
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
            <h2>Focus / Weak Rounds (${escapeHtml(state.interviews.selected_role)})</h2>
            <p class="muted">Rounds below 4/5 confidence</p>
          </div>
        </div>
        <div class="rev-list">
          ${
            weakRounds.length === 0
              ? `<p class="muted">All 14 rounds are at 4+/5 confidence!</p>`
              : weakRounds
                  .slice(0, 7)
                  .map(
                    (r) => `
                <div class="rev-item-row">
                  <span><strong>${escapeHtml(r.name)}</strong> · ${escapeHtml(r.state.status)}</span>
                  <span class="badge-pill">Confidence ${r.state.confidence}/5</span>
                </div>`
                  )
                  .join("")
          }
        </div>
      </article>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>14 Interview Rounds Checklist &amp; Notes</h2>
          <p class="muted">Dedicated status, confidence, practice count, internal notes &amp; document links per round</p>
        </div>
      </div>
      <div id="rounds-grid" class="topic-cards-list"></div>
    </section>
  `;

  document.getElementById("target-role-sel")?.addEventListener("change", (ev) => {
    state.interviews.selected_role = ev.target.value;
    saveState(state);
    onStateChange();
  });

  root.querySelectorAll(".role-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.interviews.selected_role = btn.getAttribute("data-role");
      saveState(state);
      onStateChange();
    });
  });

  document.getElementById("mock-form")?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const score = Number(document.getElementById("mock-score").value || 0);
    state.interviews.mocks.unshift({
      id: `mock-${Date.now()}`,
      date: document.getElementById("mock-date").value || todayIso(),
      role: state.interviews.selected_role,
      round: document.getElementById("mock-round").value,
      score,
      weak_areas: document.getElementById("mock-weak").value.trim(),
    });
    saveState(state);
    onStateChange();
  });

  const roundsGrid = document.getElementById("rounds-grid");
  for (const r of rounds) {
    const rs = state.interviews.rounds[r.id];
    const card = document.createElement("article");
    card.className = "topic-card";
    card.innerHTML = `
      <div class="topic-card-top">
        <h3>${escapeHtml(r.name)}</h3>
        <div class="topic-fields-grid" style="grid-template-columns: repeat(3, minmax(110px, 1fr));">
          <label>Status
            <select class="r-status-sel">
              ${(curriculum.statuses || [])
                .map((st) => `<option value="${st}" ${rs.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </label>
          <label>Confidence (1–5)
            <input type="number" min="1" max="5" class="r-conf-inp" value="${rs.confidence}" />
          </label>
          <label>Drills Done
            <input type="number" min="0" class="r-cnt-inp" value="${rs.practiced_count}" />
          </label>
        </div>
      </div>
      <div class="topic-card-actions">
        <button type="button" class="btn btn-secondary btn-sm toggle-round-notes-btn">
          📝 Round Notes &amp; MY NOTES Links (${(rs.links || []).length} links)
        </button>
      </div>
      <div class="round-notes-drawer" hidden></div>
    `;

    card.querySelector(".r-status-sel")?.addEventListener("change", (ev) => {
      rs.status = ev.target.value;
      saveState(state);
    });
    card.querySelector(".r-conf-inp")?.addEventListener("change", (ev) => {
      rs.confidence = Number(ev.target.value || 3);
      saveState(state);
    });
    card.querySelector(".r-cnt-inp")?.addEventListener("change", (ev) => {
      rs.practiced_count = Number(ev.target.value || 0);
      saveState(state);
    });

    const drawer = card.querySelector(".round-notes-drawer");
    card.querySelector(".toggle-round-notes-btn")?.addEventListener("click", () => {
      drawer.hidden = !drawer.hidden;
      if (!drawer.hidden && !drawer.dataset.mounted) {
        drawer.dataset.mounted = "1";
        mountNotesAndLinksEditor(drawer, {
          title: `${r.name} Round — Notes & Links`,
          noteObj: rs.notes,
          linksArr: rs.links,
          onSave: () => saveState(state),
        });
      }
    });

    roundsGrid.appendChild(card);
  }
}
