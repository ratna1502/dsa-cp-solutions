/**
 * Interactive 22-Module Self-Paced Generative AI Mastery Tracker
 * Integrated directly into LUNA's Centre's existing GenAI block (#subject:genai).
 */

import {
  GENAI_STATUSES,
  computeGenAIProgress,
  ensureGenAIMasteryState,
  filterGenAITopics,
  findGenAITopicContext,
  getGenAIContinueTarget,
  getGenAINextIncomplete,
  getGenAIPreviousTopic,
  setGenAITopicCheckbox,
  setGenAITopicStatus,
} from "./genai_engine.js";
import { saveState, validateHttpUrl } from "./store.js";
import { escapeHtml } from "./ui_shared.js";
import { renderSubjectView } from "./views_subjects.js";

const RESOURCE_CATEGORIES = [
  "Official Docs",
  "Book Chapter",
  "YouTube Lecture",
  "Research Paper",
  "Google Docs",
  "Google Drive",
  "Notion",
  "GitHub Repo",
  "PDF",
  "Online Course",
];

// Ephemeral UI state kept across in-page re-renders
const uiState = {
  activeTab: "syllabus",
  expandedModules: new Set(),
  openDrawerByTopic: {}, // topicId -> "notes" | "resources" | null
  searchQuery: "",
  filterMode: "All Topics",
  focusedTopicId: "",
  highlightedTopicId: "",
};

function mountGenAINotesDrawer(container, topicMeta, topicState, onSaved) {
  const n = topicState.notes;
  container.innerHTML = `
    <div class="gm-drawer-box">
      <div class="notes-panel-head">
        <strong>📝 Topic Notes — ${escapeHtml(topicMeta.title)}</strong>
        <span class="muted">Auto-saved permanently</span>
      </div>
      <div class="notes-tabs-grid">
        <div class="note-field">
          <label>Notes</label>
          <textarea class="gm-note-inp" data-field="body" rows="3" placeholder="Core takeaways and mental models...">${escapeHtml(n.body)}</textarea>
        </div>
        <div class="note-field">
          <label>Examples</label>
          <textarea class="gm-note-inp" data-field="examples" rows="2" placeholder="Concrete examples / edge cases...">${escapeHtml(n.examples)}</textarea>
        </div>
        <div class="note-field">
          <label>Formulas</label>
          <textarea class="gm-note-inp" data-field="formulas" rows="2" placeholder="Equations / tensor dimensions / math...">${escapeHtml(n.formulas)}</textarea>
        </div>
        <div class="note-field">
          <label>Important Interview Questions</label>
          <textarea class="gm-note-inp" data-field="interview_qs" rows="2" placeholder="Likely interview questions for this topic...">${escapeHtml(n.interview_qs)}</textarea>
        </div>
        <div class="note-field">
          <label>Doubts</label>
          <textarea class="gm-note-inp" data-field="doubts" rows="2" placeholder="Open questions to clarify...">${escapeHtml(n.doubts)}</textarea>
        </div>
        <div class="note-field">
          <label>Mistakes</label>
          <textarea class="gm-note-inp" data-field="mistakes" rows="2" placeholder="Misconceptions or bugs encountered...">${escapeHtml(n.mistakes)}</textarea>
        </div>
        <div class="note-field">
          <label>Revision Notes</label>
          <textarea class="gm-note-inp" data-field="revision_notes" rows="2" placeholder="30-second revision summary...">${escapeHtml(n.revision_notes)}</textarea>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll(".gm-note-inp").forEach((ta) => {
    ta.addEventListener("input", () => {
      n[ta.getAttribute("data-field")] = ta.value;
      onSaved();
    });
  });
}

function mountGenAIResourcesDrawer(container, modMeta, topicMeta, topicState, onSaved) {
  const renderDrawer = (editIdx = -1, errMsg = "") => {
    const preloaded = [...(topicMeta.resources || []), ...(modMeta.resources || [])];
    const userLinks = topicState.links || [];

    container.innerHTML = `
      <div class="gm-drawer-box">
        <div class="notes-panel-head">
          <strong>🔗 Resources — ${escapeHtml(topicMeta.title)}</strong>
          <span class="muted">Books, lectures, papers, docs, Drive, Notion, GitHub &amp; PDFs</span>
        </div>

        ${
          preloaded.length
            ? `<div class="platform-links">
                <span class="muted">Recommended:</span>
                ${preloaded
                  .map(
                    (r) =>
                      `<a class="chip-link" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)} ↗</a>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        <div class="ext-links-list" style="margin-top:0.5rem">
          ${
            userLinks.length === 0
              ? `<span class="muted">No personal resource links added to this topic yet.</span>`
              : userLinks
                  .map(
                    (lk, idx) => `
                  <div class="ext-link-row">
                    <a class="chip-link" href="${escapeHtml(lk.url)}" target="_blank" rel="noopener noreferrer">
                      ${escapeHtml(lk.title || lk.label || "Open Link")} ↗
                    </a>
                    <span class="muted">${escapeHtml(lk.category || "Resource")}</span>
                    <div class="ext-row-actions">
                      <button type="button" class="btn btn-secondary btn-xs gm-edit-lk" data-idx="${idx}">Edit</button>
                      <button type="button" class="btn btn-secondary btn-xs gm-del-lk" data-idx="${idx}">Delete</button>
                    </div>
                  </div>`
                  )
                  .join("")
          }
        </div>

        <div class="ext-link-form" style="margin-top:0.55rem">
          <input type="text" class="gm-lk-title" placeholder="Custom link title" value="${
            editIdx >= 0 ? escapeHtml(userLinks[editIdx]?.title || "") : ""
          }" />
          <input type="url" class="gm-lk-url" placeholder="https://..." value="${
            editIdx >= 0 ? escapeHtml(userLinks[editIdx]?.url || "") : ""
          }" />
          <select class="gm-lk-cat">
            ${RESOURCE_CATEGORIES.map((c) => {
              const sel = editIdx >= 0 && userLinks[editIdx]?.category === c ? "selected" : "";
              return `<option value="${c}" ${sel}>${c}</option>`;
            }).join("")}
          </select>
          <button type="button" class="btn btn-primary btn-xs gm-save-lk">
            ${editIdx >= 0 ? "Save Link" : "+ Add Resource"}
          </button>
          ${editIdx >= 0 ? `<button type="button" class="btn btn-secondary btn-xs gm-cancel-lk">Cancel</button>` : ""}
        </div>
        ${errMsg ? `<p class="form-error">${escapeHtml(errMsg)}</p>` : ""}
      </div>
    `;

    container.querySelector(".gm-save-lk")?.addEventListener("click", () => {
      const title = container.querySelector(".gm-lk-title").value.trim() || "Open Resource";
      const rawUrl = container.querySelector(".gm-lk-url").value;
      const category = container.querySelector(".gm-lk-cat").value;
      const check = validateHttpUrl(rawUrl);
      if (!check.valid) {
        renderDrawer(editIdx, check.error);
        return;
      }
      if (editIdx >= 0 && userLinks[editIdx]) {
        userLinks[editIdx] = { ...userLinks[editIdx], title, url: check.url, category };
      } else {
        userLinks.push({ id: `glk-${Date.now()}`, title, url: check.url, category });
      }
      onSaved();
      renderDrawer(-1, "");
    });

    container.querySelector(".gm-cancel-lk")?.addEventListener("click", () => renderDrawer(-1, ""));
    container.querySelectorAll(".gm-edit-lk").forEach((b) => {
      b.addEventListener("click", () => renderDrawer(Number(b.getAttribute("data-idx")), ""));
    });
    container.querySelectorAll(".gm-del-lk").forEach((b) => {
      b.addEventListener("click", () => {
        userLinks.splice(Number(b.getAttribute("data-idx")), 1);
        onSaved();
        renderDrawer(-1, "");
      });
    });
  };

  renderDrawer();
}

export function renderGenAIMasteryView(root, ctx) {
  const { genaiData, state, curriculum, onStateChange } = ctx;
  if (!genaiData) {
    renderSubjectView(root, { ...ctx, subjectId: "genai" });
    return;
  }

  const gm = ensureGenAIMasteryState(state, genaiData);

  const rerender = () => {
    const progress = computeGenAIProgress(genaiData, gm);
    const continueTarget =
      (uiState.focusedTopicId && findGenAITopicContext(genaiData, uiState.focusedTopicId)) ||
      getGenAIContinueTarget(genaiData, gm);

    if (continueTarget && uiState.expandedModules.size === 0) {
      uiState.expandedModules.add(continueTarget.module.id);
    }

    const activeState = continueTarget ? gm.topics[continueTarget.topic.id] : null;
    const prevCtx = continueTarget ? getGenAIPreviousTopic(genaiData, continueTarget.topic.id) : null;
    const nextCtx = continueTarget ? getGenAINextIncomplete(genaiData, gm, continueTarget.topic.id) : null;

    root.innerHTML = `
      <!-- 4. GENAI MASTERY PROGRESS DASHBOARD -->
      <section class="card gm-dashboard-card">
        <div class="card-header">
          <div>
            <span class="badge-pill accent">Self-Paced 22-Module Roadmap</span>
            <h2 style="margin-top:0.35rem">GENAI MASTERY PROGRESS</h2>
            <p class="muted">Auto-saved locally on every click — learn at your own pace without deadlines</p>
          </div>
          <div class="total-badge">
            Overall Progress: <strong>${progress.overallPct}%</strong>
          </div>
        </div>

        <div class="progress-wrap">
          <div class="progress-bar"><div class="progress-fill" style="width:${progress.overallPct}%"></div></div>
          <span class="progress-text">${progress.completedTopics} / ${progress.totalTopics} topics</span>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label">Modules Completed</span>
            <strong class="kpi-val">${progress.completedModules} / ${progress.totalModules}</strong>
            <span class="muted">Sequential 22-module syllabus</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Topics Completed</span>
            <strong class="kpi-val">${progress.completedTopics} / ${progress.totalTopics}</strong>
            <span class="muted">Remaining: ${progress.remainingTopics} topics</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Currently Studying</span>
            <strong class="kpi-val" style="font-size:0.98rem">${escapeHtml(progress.currentlyStudyingModule?.title || "—")}</strong>
            <span class="muted">Last completed: ${escapeHtml(progress.lastCompletedTopic?.title || "None yet")}</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Next Topic to Study</span>
            <strong class="kpi-val" style="font-size:0.98rem">${escapeHtml(progress.nextTopic?.title || "All Complete!")}</strong>
            <span class="muted">Bookmarked: ${progress.bookmarkedTopics} · Revision: ${progress.revisionTopics}</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">GenAI Projects</span>
            <strong class="kpi-val">${progress.completedProjects} / ${progress.totalProjects}</strong>
            <span class="muted">Tracked separately from syllabus</span>
          </div>
        </div>
      </section>

      <!-- 6. SEQUENTIAL CONTINUE LEARNING -->
      ${
        continueTarget && activeState
          ? `
        <section class="card hero-continue-card">
          <div class="continue-main">
            <div>
              <div class="qbank-badges">
                <span class="badge-pill accent">Continue Learning</span>
                <span class="badge-pill">Module ${continueTarget.module.number}: ${escapeHtml(continueTarget.module.title)}</span>
                <span class="badge-pill">${escapeHtml(activeState.status)}</span>
              </div>
              <h3 style="margin:0.4rem 0 0.2rem; font-size:1.12rem">${escapeHtml(continueTarget.topic.title)}</h3>
              <p class="muted">${escapeHtml(continueTarget.topic.description || "")}</p>
            </div>

            <div class="day-nav-btns">
              <button id="gm-cont-prev" type="button" class="btn btn-secondary btn-sm" ${!prevCtx ? "disabled" : ""}>← Previous Topic</button>
              <button id="gm-cont-complete" type="button" class="btn btn-primary btn-sm">
                ${activeState.completed ? "✓ Completed" : "✓ Mark as Complete"}
              </button>
              <button id="gm-cont-next" type="button" class="btn btn-secondary btn-sm" ${!nextCtx ? "disabled" : ""}>Next Topic →</button>
            </div>
          </div>

          <div class="day-nav-btns" style="margin-top:0.75rem">
            <button id="gm-cont-notes" type="button" class="btn btn-secondary btn-xs">📝 Open Notes</button>
            <button id="gm-cont-res" type="button" class="btn btn-secondary btn-xs">🔗 Open Resources</button>
            <button id="gm-cont-bm" type="button" class="btn btn-secondary btn-xs">${activeState.bookmarked ? "★ Bookmarked" : "☆ Bookmark"}</button>
            <label class="subj-target-editor" style="font-size:0.8rem">Status:
              <select id="gm-cont-status">
                ${GENAI_STATUSES.map((st) => `<option value="${st}" ${activeState.status === st ? "selected" : ""}>${st}</option>`).join("")}
              </select>
            </label>
          </div>
        </section>`
          : ""
      }

      <!-- Sub-Navigation Tabs -->
      <div class="pill-tabs" role="tablist" aria-label="GenAI Mastery Sections">
        ${[
          { id: "syllabus", label: `22-Module Syllabus (${progress.completedTopics}/${progress.totalTopics})` },
          { id: "revision", label: `Revision & Bookmarks (${progress.revisionTopics + progress.bookmarkedTopics})` },
          { id: "projects", label: `8 GenAI Projects (${progress.completedProjects}/${progress.totalProjects})` },
          { id: "interviews", label: `Interview Prep (${progress.understoodInterviews}/${progress.totalInterviews})` },
          { id: "library", label: "Papers, Books & Resources" },
          { id: "classic", label: "Topic Practice Questions" },
        ]
          .map(
            (tab) =>
              `<button type="button" class="pill-tab gm-tab-btn ${uiState.activeTab === tab.id ? "active" : ""}" data-tab="${tab.id}">${escapeHtml(tab.label)}</button>`
          )
          .join("")}
      </div>

      <div id="gm-tab-body"></div>
    `;

    // Wire Continue Learning bar
    if (continueTarget && activeState) {
      document.getElementById("gm-cont-prev")?.addEventListener("click", () => {
        if (!prevCtx) return;
        uiState.focusedTopicId = prevCtx.topic.id;
        gm.lastTopicId = prevCtx.topic.id;
        uiState.expandedModules.add(prevCtx.module.id);
        saveState(state);
        rerender();
      });

      document.getElementById("gm-cont-complete")?.addEventListener("click", () => {
        setGenAITopicCheckbox(gm, continueTarget.topic.id, !activeState.completed);
        saveState(state);
        rerender();
      });

      document.getElementById("gm-cont-next")?.addEventListener("click", () => {
        if (!nextCtx) return;
        uiState.focusedTopicId = nextCtx.topic.id;
        gm.lastTopicId = nextCtx.topic.id;
        uiState.expandedModules.add(nextCtx.module.id);
        saveState(state);
        rerender();
      });

      document.getElementById("gm-cont-bm")?.addEventListener("click", () => {
        activeState.bookmarked = !activeState.bookmarked;
        saveState(state);
        rerender();
      });

      document.getElementById("gm-cont-status")?.addEventListener("change", (ev) => {
        setGenAITopicStatus(gm, continueTarget.topic.id, ev.target.value);
        saveState(state);
        rerender();
      });

      const openTopicDrawer = (kind) => {
        uiState.activeTab = "syllabus";
        uiState.expandedModules.add(continueTarget.module.id);
        uiState.openDrawerByTopic[continueTarget.topic.id] = kind;
        uiState.highlightedTopicId = continueTarget.topic.id;
        rerender();
        document.getElementById(`gm-topic-${continueTarget.topic.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      document.getElementById("gm-cont-notes")?.addEventListener("click", () => openTopicDrawer("notes"));
      document.getElementById("gm-cont-res")?.addEventListener("click", () => openTopicDrawer("resources"));
    }

    // Wire Tabs
    root.querySelectorAll(".gm-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        uiState.activeTab = btn.getAttribute("data-tab");
        rerender();
      });
    });

    const tabBody = document.getElementById("gm-tab-body");
    if (uiState.activeTab === "syllabus") {
      renderSyllabusTab(tabBody, genaiData, gm, state, progress, rerender);
    } else if (uiState.activeTab === "revision") {
      renderRevisionTab(tabBody, genaiData, gm, state, rerender);
    } else if (uiState.activeTab === "projects") {
      renderProjectsTab(tabBody, genaiData, gm, state, rerender);
    } else if (uiState.activeTab === "interviews") {
      renderInterviewsTab(tabBody, genaiData, gm, state, rerender);
    } else if (uiState.activeTab === "library") {
      renderLibraryTab(tabBody, genaiData);
    } else if (uiState.activeTab === "classic") {
      renderSubjectView(tabBody, { ...ctx, curriculum, subjectId: "genai", onStateChange });
    }
  };

  rerender();
}

function renderSyllabusTab(container, genaiData, gm, state, progress, rerender) {
  const showSearchResults = Boolean(uiState.searchQuery.trim() || uiState.filterMode !== "All Topics");
  const matches = showSearchResults
    ? filterGenAITopics(genaiData, gm, uiState.searchQuery, uiState.filterMode)
    : [];

  container.innerHTML = `
    <section class="card">
      <div class="card-header archive-header">
        <div>
          <h3>Search &amp; Filter All 22 Modules</h3>
          <p class="muted">Find any topic and jump directly to it inside its module</p>
        </div>
        <div class="archive-controls">
          <input id="gm-search-inp" type="search" placeholder="Search topic, subtopic, or note…" value="${escapeHtml(uiState.searchQuery)}" />
          <select id="gm-filter-sel">
            ${["All Topics", "Not Started", "In Progress", "Completed", "Needs Revision", "Bookmarked"]
              .map((f) => `<option value="${f}" ${uiState.filterMode === f ? "selected" : ""}>${f}</option>`)
              .join("")}
          </select>
          <button id="gm-expand-all-btn" type="button" class="btn btn-secondary btn-xs">Expand All</button>
          <button id="gm-collapse-all-btn" type="button" class="btn btn-secondary btn-xs">Collapse All</button>
        </div>
      </div>

      ${
        showSearchResults
          ? `<div class="rev-list" style="margin-top:0.65rem">
              <p class="muted">Found <strong>${matches.length}</strong> matching topic(s):</p>
              ${
                matches.length === 0
                  ? `<p class="muted">Try another keyword or clear the filter.</p>`
                  : matches
                      .slice(0, 60)
                      .map(
                        (m) => `
                      <div class="rev-item-row">
                        <div>
                          <strong>${escapeHtml(m.topic.title)}</strong>
                          <div class="muted">Module ${m.module.number}: ${escapeHtml(m.module.title)} · ${escapeHtml(m.state.status)}</div>
                        </div>
                        <button type="button" class="btn btn-primary btn-xs gm-jump-topic" data-mod="${escapeHtml(m.module.id)}" data-top="${escapeHtml(m.topic.id)}">
                          Go to Topic →
                        </button>
                      </div>`
                      )
                      .join("")
              }
            </div>`
          : ""
      }
    </section>

    <section class="gm-modules-stack" id="gm-modules-stack"></section>
  `;

  const searchInp = document.getElementById("gm-search-inp");
  searchInp?.addEventListener("input", () => {
    uiState.searchQuery = searchInp.value;
    const pos = searchInp.selectionStart;
    rerender();
    const nextInp = document.getElementById("gm-search-inp");
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(pos, pos);
    }
  });

  document.getElementById("gm-filter-sel")?.addEventListener("change", (ev) => {
    uiState.filterMode = ev.target.value;
    rerender();
  });

  document.getElementById("gm-expand-all-btn")?.addEventListener("click", () => {
    for (const m of genaiData.modules || []) uiState.expandedModules.add(m.id);
    rerender();
  });

  document.getElementById("gm-collapse-all-btn")?.addEventListener("click", () => {
    uiState.expandedModules.clear();
    rerender();
  });

  container.querySelectorAll(".gm-jump-topic").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mid = btn.getAttribute("data-mod");
      const tid = btn.getAttribute("data-top");
      uiState.expandedModules.add(mid);
      uiState.focusedTopicId = tid;
      uiState.highlightedTopicId = tid;
      gm.lastTopicId = tid;
      saveState(state);
      rerender();
      document.getElementById(`gm-topic-${tid}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  const stack = document.getElementById("gm-modules-stack");
  for (const mod of genaiData.modules || []) {
    const mStat = progress.moduleStats.find((s) => s.id === mod.id) || { completed: 0, total: mod.topics.length, pct: 0 };
    const isExpanded = uiState.expandedModules.has(mod.id);

    const card = document.createElement("article");
    card.className = "card gm-module-card";
    card.innerHTML = `
      <div class="gm-module-header">
        <button type="button" class="gm-module-toggle-btn" aria-expanded="${isExpanded}">
          <span class="gm-chevron">${isExpanded ? "▼" : "▶"}</span>
          <div>
            <div class="gm-mod-title">Module ${mod.number}: ${escapeHtml(mod.title)}</div>
            <div class="muted">${escapeHtml(mod.description)}</div>
          </div>
        </button>
        <div class="gm-mod-meta">
          <span class="badge-pill ${mStat.isComplete ? "ok" : ""}">${mStat.pct}% (${mStat.completed}/${mStat.total})</span>
        </div>
      </div>
      <div class="progress-bar" style="margin-top:0.55rem"><div class="progress-fill" style="width:${mStat.pct}%"></div></div>
      ${
        isExpanded
          ? `
        ${
          (mod.books || []).length || (mod.resources || []).length
            ? `<div class="platform-links" style="margin-top:0.65rem">
                ${(mod.books || []).map((b) => `<span class="badge-pill">📖 ${escapeHtml(b.title)}</span>`).join("")}
                ${(mod.resources || []).map((r) => `<a class="chip-link" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)} ↗</a>`).join("")}
              </div>`
            : ""
        }
        <div class="gm-topics-list" style="margin-top:0.75rem"></div>
      `
          : ""
      }
    `;

    card.querySelector(".gm-module-toggle-btn")?.addEventListener("click", () => {
      if (uiState.expandedModules.has(mod.id)) {
        uiState.expandedModules.delete(mod.id);
      } else {
        uiState.expandedModules.add(mod.id);
      }
      rerender();
    });

    if (isExpanded) {
      const tList = card.querySelector(".gm-topics-list");
      for (const top of mod.topics || []) {
        const ts = gm.topics[top.id];
        const openDrawer = uiState.openDrawerByTopic[top.id] || null;
        const isHighlighted = uiState.highlightedTopicId === top.id;

        const row = document.createElement("div");
        row.id = `gm-topic-${top.id}`;
        row.className = `gm-topic-row${ts.completed ? " done" : ""}${isHighlighted ? " highlighted" : ""}`;
        row.innerHTML = `
          <div class="gm-topic-top">
            <label class="gm-topic-check-label">
              <input type="checkbox" class="gm-topic-chk" ${ts.completed ? "checked" : ""} />
              <div>
                <div class="gm-topic-name">${escapeHtml(top.title)}</div>
                ${top.description ? `<div class="muted">${escapeHtml(top.description)}</div>` : ""}
              </div>
            </label>

            <div class="gm-topic-controls">
              <select class="inline-q-status gm-topic-status-sel" aria-label="Status for ${escapeHtml(top.title)}">
                ${GENAI_STATUSES.map((st) => `<option value="${st}" ${ts.status === st ? "selected" : ""}>${st}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-secondary btn-xs gm-btn-notes ${openDrawer === "notes" ? "active" : ""}">
                📝 Notes
              </button>
              <button type="button" class="btn btn-secondary btn-xs gm-btn-res ${openDrawer === "resources" ? "active" : ""}">
                🔗 Links (${(ts.links || []).length})
              </button>
              <button type="button" class="btn btn-secondary btn-xs gm-btn-bm" title="Bookmark topic">
                ${ts.bookmarked ? "★" : "☆"}
              </button>
            </div>
          </div>
          <div class="gm-topic-drawer" ${openDrawer ? "" : "hidden"}></div>
        `;

        row.querySelector(".gm-topic-chk")?.addEventListener("change", (ev) => {
          setGenAITopicCheckbox(gm, top.id, ev.target.checked);
          uiState.focusedTopicId = top.id;
          saveState(state);
          rerender();
        });

        row.querySelector(".gm-topic-status-sel")?.addEventListener("change", (ev) => {
          setGenAITopicStatus(gm, top.id, ev.target.value);
          uiState.focusedTopicId = top.id;
          saveState(state);
          rerender();
        });

        row.querySelector(".gm-btn-bm")?.addEventListener("click", () => {
          ts.bookmarked = !ts.bookmarked;
          saveState(state);
          rerender();
        });

        row.querySelector(".gm-btn-notes")?.addEventListener("click", () => {
          uiState.openDrawerByTopic[top.id] = openDrawer === "notes" ? null : "notes";
          rerender();
        });

        row.querySelector(".gm-btn-res")?.addEventListener("click", () => {
          uiState.openDrawerByTopic[top.id] = openDrawer === "resources" ? null : "resources";
          rerender();
        });

        if (openDrawer) {
          const drawerEl = row.querySelector(".gm-topic-drawer");
          if (openDrawer === "notes") {
            mountGenAINotesDrawer(drawerEl, top, ts, () => saveState(state));
          } else if (openDrawer === "resources") {
            mountGenAIResourcesDrawer(drawerEl, mod, top, ts, () => {
              saveState(state);
              const resBtn = row.querySelector(".gm-btn-res");
              if (resBtn) resBtn.textContent = `🔗 Links (${(ts.links || []).length})`;
            });
          }
        }

        tList.appendChild(row);
      }
    }

    stack.appendChild(card);
  }
}

function renderRevisionTab(container, genaiData, gm, state, rerender) {
  const needsRev = [];
  const bookmarked = [];
  for (const mod of genaiData.modules || []) {
    for (const top of mod.topics || []) {
      const ts = gm.topics[top.id];
      if (ts?.status === "Needs Revision") needsRev.push({ mod, top, ts });
      if (ts?.bookmarked) bookmarked.push({ mod, top, ts });
    }
  }

  const renderRows = (items, emptyMsg) => {
    if (!items.length) return `<p class="muted">${emptyMsg}</p>`;
    return items
      .map(
        ({ mod, top, ts }) => `
      <div class="rev-item-row">
        <div>
          <strong>${escapeHtml(top.title)}</strong>
          <div class="muted">Module ${mod.number}: ${escapeHtml(mod.title)} · Status: ${escapeHtml(ts.status)}</div>
        </div>
        <div class="day-nav-btns">
          <button type="button" class="btn btn-secondary btn-xs gm-rev-mark-done" data-top="${escapeHtml(top.id)}">✓ Mark Completed</button>
          <button type="button" class="btn btn-primary btn-xs gm-rev-open" data-mod="${escapeHtml(mod.id)}" data-top="${escapeHtml(top.id)}">Open in Module →</button>
        </div>
      </div>`
      )
      .join("");
  };

  container.innerHTML = `
    <section class="panel-grid">
      <article class="card">
        <h3>Needs Revision Topics (${needsRev.length})</h3>
        <div class="rev-list">${renderRows(needsRev, "No topics currently marked Needs Revision.")}</div>
      </article>
      <article class="card">
        <h3>Bookmarked Topics (${bookmarked.length})</h3>
        <div class="rev-list">${renderRows(bookmarked, "Bookmark any tricky topic to keep it here for quick review.")}</div>
      </article>
    </section>
  `;

  container.querySelectorAll(".gm-rev-mark-done").forEach((b) => {
    b.addEventListener("click", () => {
      setGenAITopicCheckbox(gm, b.getAttribute("data-top"), true);
      saveState(state);
      rerender();
    });
  });

  container.querySelectorAll(".gm-rev-open").forEach((b) => {
    b.addEventListener("click", () => {
      uiState.activeTab = "syllabus";
      uiState.expandedModules.add(b.getAttribute("data-mod"));
      uiState.highlightedTopicId = b.getAttribute("data-top");
      uiState.focusedTopicId = b.getAttribute("data-top");
      rerender();
    });
  });
}

function renderProjectsTab(container, genaiData, gm, state, rerender) {
  container.innerHTML = `
    <section class="projects-stack">
      ${(genaiData.projects || [])
        .map((proj) => {
          const ps = gm.projects[proj.id];
          return `
        <article class="card project-card" data-proj="${escapeHtml(proj.id)}">
          <div class="topic-card-top">
            <div>
              <div class="qbank-badges">
                ${(proj.stack || []).map((s) => `<span class="badge-pill">${escapeHtml(s)}</span>`).join("")}
              </div>
              <h3 style="margin-top:0.35rem">${escapeHtml(proj.title)}</h3>
              <p class="muted">${escapeHtml(proj.description)}</p>
              <p class="muted"><strong>Concepts:</strong> ${(proj.concepts || []).map((c) => escapeHtml(c)).join(" · ")}</p>
            </div>
            <label class="gm-topic-check-label">
              <input type="checkbox" class="gp-complete-chk" data-proj="${escapeHtml(proj.id)}" ${ps.completed ? "checked" : ""} />
              <span><strong>${ps.completed ? "Completed" : "Mark Complete"}</strong></span>
            </label>
          </div>

          <div class="topic-fields-grid">
            <label>GitHub Repository Link
              <input type="url" class="gp-url-inp" data-proj="${escapeHtml(proj.id)}" data-field="github_url" value="${escapeHtml(ps.github_url || "")}" placeholder="https://github.com/..." />
            </label>
            <label>Demo Link
              <input type="url" class="gp-url-inp" data-proj="${escapeHtml(proj.id)}" data-field="demo_url" value="${escapeHtml(ps.demo_url || "")}" placeholder="https://..." />
            </label>
          </div>

          <ul class="checklist">
            ${(proj.checklist || [])
              .map((step) => {
                const done = (ps.checklist || []).includes(step);
                return `<li class="checklist-item${done ? " done" : ""}">
                  <label><input type="checkbox" class="gp-step-chk" data-proj="${escapeHtml(proj.id)}" value="${escapeHtml(step)}" ${done ? "checked" : ""} /><span>${escapeHtml(step)}</span></label>
                </li>`;
              })
              .join("")}
          </ul>

          <div class="note-field">
            <label>Project Notes</label>
            <textarea class="gp-notes-inp" data-proj="${escapeHtml(proj.id)}" rows="2" placeholder="Architecture notes, benchmarks, learnings...">${escapeHtml(ps.notes || "")}</textarea>
          </div>
        </article>`;
        })
        .join("")}
    </section>
  `;

  container.querySelectorAll(".gp-complete-chk").forEach((chk) => {
    chk.addEventListener("change", () => {
      gm.projects[chk.getAttribute("data-proj")].completed = chk.checked;
      saveState(state);
      rerender();
    });
  });

  container.querySelectorAll(".gp-url-inp").forEach((inp) => {
    inp.addEventListener("input", () => {
      gm.projects[inp.getAttribute("data-proj")][inp.getAttribute("data-field")] = inp.value.trim();
      saveState(state);
    });
  });

  container.querySelectorAll(".gp-step-chk").forEach((chk) => {
    chk.addEventListener("change", () => {
      const ps = gm.projects[chk.getAttribute("data-proj")];
      const set = new Set(ps.checklist || []);
      if (chk.checked) set.add(chk.value);
      else set.delete(chk.value);
      ps.checklist = [...set];
      chk.closest("li")?.classList.toggle("done", chk.checked);
      saveState(state);
    });
  });

  container.querySelectorAll(".gp-notes-inp").forEach((ta) => {
    ta.addEventListener("input", () => {
      gm.projects[ta.getAttribute("data-proj")].notes = ta.value;
      saveState(state);
    });
  });
}

function renderInterviewsTab(container, genaiData, gm, state, rerender) {
  container.innerHTML = `
    <section class="qb-results-grid">
      ${(genaiData.interview_questions || [])
        .map((iq) => {
          const is = gm.interviews[iq.id];
          return `
        <article class="card qb-detail-card">
          <div class="topic-card-top">
            <div>
              <div class="qbank-badges">
                <span class="badge-pill accent">${escapeHtml(iq.kind)}</span>
                <span class="badge-pill">${escapeHtml(iq.module)}</span>
              </div>
              <h3 style="margin-top:0.35rem">${escapeHtml(iq.question)}</h3>
            </div>
            <div class="day-nav-btns">
              <button type="button" class="btn btn-secondary btn-xs giq-bm-btn" data-id="${escapeHtml(iq.id)}">${is.bookmarked ? "★ Bookmarked" : "☆ Bookmark"}</button>
            </div>
          </div>

          <details>
            <summary>Key Points to Cover</summary>
            <p class="muted" style="margin-top:0.4rem">${escapeHtml(iq.suggested_points)}</p>
          </details>

          <div class="note-field">
            <label>My Answer / Notes</label>
            <textarea class="giq-ans-inp" data-id="${escapeHtml(iq.id)}" rows="2" placeholder="Draft your spoken explanation...">${escapeHtml(is.answer || "")}</textarea>
          </div>

          <div class="day-nav-btns">
            ${["Not Attempted", "Attempted", "Understood", "Needs Revision"]
              .map(
                (st) =>
                  `<button type="button" class="btn ${is.status === st ? "btn-primary" : "btn-secondary"} btn-xs giq-st-btn" data-id="${escapeHtml(iq.id)}" data-st="${st}">${st}</button>`
              )
              .join("")}
          </div>
        </article>`;
        })
        .join("")}
    </section>
  `;

  container.querySelectorAll(".giq-ans-inp").forEach((ta) => {
    ta.addEventListener("input", () => {
      gm.interviews[ta.getAttribute("data-id")].answer = ta.value;
      saveState(state);
    });
  });

  container.querySelectorAll(".giq-bm-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const id = b.getAttribute("data-id");
      gm.interviews[id].bookmarked = !gm.interviews[id].bookmarked;
      saveState(state);
      rerender();
    });
  });

  container.querySelectorAll(".giq-st-btn").forEach((b) => {
    b.addEventListener("click", () => {
      gm.interviews[b.getAttribute("data-id")].status = b.getAttribute("data-st");
      saveState(state);
      rerender();
    });
  });
}

function renderLibraryTab(container, genaiData) {
  container.innerHTML = `
    <section class="panel-grid">
      <article class="card">
        <h3>Recommended Books</h3>
        <div class="rev-list" style="margin-top:0.65rem">
          ${(genaiData.books || [])
            .map(
              (b) => `
            <div class="rev-item-row">
              <div>
                <strong>${escapeHtml(b.title)}</strong>
                <div class="muted">${escapeHtml(b.author)} · ${escapeHtml(b.modules)}</div>
              </div>
              <a class="chip-link" href="${escapeHtml(b.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
            </div>`
            )
            .join("")}
        </div>
      </article>

      <article class="card">
        <h3>Essential GenAI Research Papers</h3>
        <div class="rev-list" style="margin-top:0.65rem">
          ${(genaiData.papers || [])
            .map(
              (p) => `
            <div class="rev-item-row">
              <div>
                <strong>${escapeHtml(p.title)}</strong>
                <div class="muted">${escapeHtml(p.module)} · ${escapeHtml(p.takeaway)}</div>
              </div>
              <a class="chip-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">arXiv ↗</a>
            </div>`
            )
            .join("")}
        </div>
      </article>
    </section>
  `;
}
