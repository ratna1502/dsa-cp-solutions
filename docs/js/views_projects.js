/**
 * Part I: Project & Practical Skill Tracker (4 existing flagships + 9 learning builds).
 */

import { saveState } from "./store.js";
import { escapeHtml, mountNotesAndLinksEditor } from "./ui_shared.js";

export function renderProjectsView(root, { curriculum, state }) {
  const projects = curriculum.projects || [];

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>🚀 Projects &amp; Practical Skill Tracker (${projects.length})</h2>
          <p class="muted">Flagship builds (TalentBridge AI, LUNA, IIT Ropar InstiMart, AegisAML) + 9 industry portfolio builds</p>
        </div>
      </div>
      <div id="projects-grid" class="projects-stack"></div>
    </section>
  `;

  const grid = document.getElementById("projects-grid");
  for (const proj of projects) {
    const ps = state.projects[proj.id];
    const card = document.createElement("article");
    card.className = "card project-card";

    card.innerHTML = `
      <div class="topic-card-top">
        <div>
          <div class="qbank-badges">
            <span class="badge-pill">${escapeHtml(proj.category)}</span>
            ${(proj.technologies || []).map((t) => `<span class="badge-pill">${escapeHtml(t)}</span>`).join("")}
          </div>
          <h3>${escapeHtml(proj.name)}</h3>
          <p class="muted">${escapeHtml(proj.objective)}</p>
          <p class="muted"><strong>Outcomes:</strong> ${(proj.outcomes || []).map((o) => escapeHtml(o)).join(" · ")}</p>
        </div>
        <div class="subj-target-editor">
          <label>Status:
            <select class="proj-status-sel">
              ${(curriculum.statuses || [])
                .map((st) => `<option value="${st}" ${ps.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </label>
          <label>Actual (h):
            <input type="number" step="0.5" min="0" class="proj-actual-inp" value="${ps.actual_hours}" />
          </label>
          <span class="muted">Planned: ${ps.planned_hours}h</span>
        </div>
      </div>

      <div class="topic-fields-grid">
        <label>GitHub Repo Link <input type="url" class="proj-url-inp" data-field="github_url" value="${escapeHtml(ps.github_url || "")}" placeholder="https://github.com/ratna1502/..." /></label>
        <label>Documentation Link <input type="url" class="proj-url-inp" data-field="docs_url" value="${escapeHtml(ps.docs_url || "")}" placeholder="https://..." /></label>
        <label>Dataset Link <input type="url" class="proj-url-inp" data-field="dataset_url" value="${escapeHtml(ps.dataset_url || "")}" placeholder="https://www.kaggle.com/..." /></label>
        <label>Architecture Link <input type="url" class="proj-url-inp" data-field="architecture_url" value="${escapeHtml(ps.architecture_url || "")}" placeholder="https://..." /></label>
        <label>Deployment Link <input type="url" class="proj-url-inp" data-field="deployment_url" value="${escapeHtml(ps.deployment_url || "")}" placeholder="https://..." /></label>
      </div>

      <div class="platform-links">
        ${["github_url", "docs_url", "dataset_url", "architecture_url", "deployment_url"]
          .filter((k) => ps[k])
          .map((k) => `<a class="chip-link" href="${escapeHtml(ps[k])}" target="_blank" rel="noopener noreferrer">${escapeHtml(k.replace("_url", "").toUpperCase())} ↗</a>`)
          .join("")}
      </div>

      <div class="panel-grid">
        <div>
          <strong>Development Checklist</strong>
          <ul class="checklist">
            ${(proj.dev_checklist || [])
              .map((item) => {
                const checked = (ps.dev_checked || []).includes(item);
                return `<li class="checklist-item${checked ? " done" : ""}">
                  <label><input type="checkbox" class="proj-check-inp" data-kind="dev_checked" value="${escapeHtml(item)}" ${checked ? "checked" : ""} /><span>${escapeHtml(item)}</span></label>
                </li>`;
              })
              .join("")}
          </ul>
        </div>
        <div>
          <strong>Testing Checklist</strong>
          <ul class="checklist">
            ${(proj.test_checklist || [])
              .map((item) => {
                const checked = (ps.test_checked || []).includes(item);
                return `<li class="checklist-item${checked ? " done" : ""}">
                  <label><input type="checkbox" class="proj-check-inp" data-kind="test_checked" value="${escapeHtml(item)}" ${checked ? "checked" : ""} /><span>${escapeHtml(item)}</span></label>
                </li>`;
              })
              .join("")}
          </ul>
        </div>
      </div>

      <details>
        <summary>Interview Defence Questions (${(proj.defence_questions || []).length})</summary>
        <ul>
          ${(proj.defence_questions || []).map((dq) => `<li>${escapeHtml(dq)}</li>`).join("")}
        </ul>
      </details>

      <div class="topic-card-actions">
        <button type="button" class="btn btn-secondary btn-sm toggle-proj-notes-btn">
          📝 Project Notes &amp; MY NOTES Links (${(ps.links || []).length} links)
        </button>
      </div>
      <div class="proj-notes-drawer" hidden></div>
    `;

    card.querySelector(".proj-status-sel")?.addEventListener("change", (ev) => {
      ps.status = ev.target.value;
      saveState(state);
    });
    card.querySelector(".proj-actual-inp")?.addEventListener("change", (ev) => {
      ps.actual_hours = Number(ev.target.value || 0);
      saveState(state);
    });
    card.querySelectorAll(".proj-url-inp").forEach((inp) => {
      inp.addEventListener("change", () => {
        ps[inp.getAttribute("data-field")] = inp.value.trim();
        saveState(state);
      });
    });
    card.querySelectorAll(".proj-check-inp").forEach((chk) => {
      chk.addEventListener("change", () => {
        const kind = chk.getAttribute("data-kind");
        const set = new Set(ps[kind] || []);
        if (chk.checked) set.add(chk.value);
        else set.delete(chk.value);
        ps[kind] = [...set];
        chk.closest("li")?.classList.toggle("done", chk.checked);
        saveState(state);
      });
    });

    const drawer = card.querySelector(".proj-notes-drawer");
    card.querySelector(".toggle-proj-notes-btn")?.addEventListener("click", () => {
      drawer.hidden = !drawer.hidden;
      if (!drawer.hidden && !drawer.dataset.mounted) {
        drawer.dataset.mounted = "1";
        mountNotesAndLinksEditor(drawer, {
          title: `${proj.name} — Architecture Notes & Links`,
          noteObj: ps.notes,
          linksArr: ps.links,
          onSave: () => saveState(state),
        });
      }
    });

    grid.appendChild(card);
  }
}
