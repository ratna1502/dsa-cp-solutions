/**
 * Self-paced Interview Preparation Tracker (9 Target Roles + 14 Rounds + Mock Notes).
 */

import { saveState } from "./store.js";
import { escapeHtml, mountNotesAndLinksEditor } from "./ui_shared.js";

export function renderInterviewsView(root, { curriculum, state, onStateChange }) {
  const roles = curriculum.interview_roles || [];
  const rounds = curriculum.interview_rounds || [];
  const mocks = state.interviews.mocks || [];

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Technical Interview Preparation</h2>
          <p class="muted">Self-paced readiness across 9 AI/Data target roles, 14 interview rounds, and mock reflections</p>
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

    <section class="card">
      <div class="card-header">
        <div>
          <h3>Log Mock Interview Reflection</h3>
          <p class="muted">Capture score and topics to revisit without pressure</p>
        </div>
      </div>
      <form id="mock-form" class="add-q-form">
        <select id="mock-round">
          ${rounds.map((r) => `<option value="${escapeHtml(r.name)}">${escapeHtml(r.name)}</option>`).join("")}
        </select>
        <input id="mock-score" type="number" min="0" max="100" placeholder="Score (0–100)" required />
        <input id="mock-weak" type="text" placeholder="Takeaways / topics to revisit..." />
        <button type="submit" class="btn btn-primary btn-sm">+ Save Mock Note</button>
      </form>
      <div class="rev-list" style="margin-top:0.85rem">
        ${
          mocks.length === 0
            ? `<p class="muted">No mock reflections logged yet.</p>`
            : mocks
                .slice(0, 10)
                .map(
                  (m) => `
              <div class="rev-item-row">
                <div>
                  <strong>${escapeHtml(m.round)} (${escapeHtml(m.role)}) — ${m.score}/100</strong>
                  <div class="muted">${escapeHtml(m.weak_areas || "No notes")}</div>
                </div>
              </div>`
                )
                .join("")
        }
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h3>14 Interview Rounds Checklist &amp; Notes</h3>
          <p class="muted">Dedicated completion toggle, practice count, internal notes &amp; document links per round</p>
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
        <div>
          <h3>${escapeHtml(r.name)}</h3>
          <span class="badge-pill">${rs.completed ? "Ready / Completed" : "In Progress"}</span>
        </div>
        <div class="day-nav-btns">
          <label class="subj-target-editor">Sessions:
            <input type="number" min="0" class="r-cnt-inp" value="${rs.practiced_count}" style="width:4.5rem" />
          </label>
          <button type="button" class="btn ${rs.completed ? "btn-secondary" : "btn-primary"} btn-xs r-toggle-btn">
            ${rs.completed ? "✓ Completed" : "Mark Complete"}
          </button>
        </div>
      </div>
      <div class="topic-card-actions">
        <button type="button" class="btn btn-secondary btn-sm toggle-round-notes-btn">
          📝 Round Notes &amp; Document Links (${(rs.links || []).length} links)
        </button>
      </div>
      <div class="round-notes-drawer" hidden></div>
    `;

    card.querySelector(".r-toggle-btn")?.addEventListener("click", () => {
      rs.completed = !rs.completed;
      saveState(state);
      onStateChange();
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
