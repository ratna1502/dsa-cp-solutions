/**
 * Part H: Unified Question Bank across all subjects, rounds, companies, and provenance-verified links.
 */

import { saveState, todayIso } from "./store.js";
import { escapeHtml } from "./ui_shared.js";

export function renderQuestionBankView(root, { curriculum, state, roadmapQuestions = [], initialFilter = {}, onStateChange }) {
  const mergedQuestions = [
    ...(curriculum.questions || []).map((q) => ({ ...q, _sourceKind: "curriculum" })),
    ...roadmapQuestions.map((rq) => ({
      id: `rm-${rq.id}`,
      subject_id:
        rq.track === "SQL"
          ? "sql"
          : rq.track === "Python"
          ? "python"
          : rq.track === "DSA"
          ? "dsa"
          : rq.track === "AI & LLMs"
          ? "genai"
          : "ml",
      topic_id: "",
      type: rq.track === "DSA" || rq.track === "SQL" ? "Coding" : "Conceptual",
      difficulty: rq.difficulty || "Medium",
      company: "Curated Role Prep",
      round: rq.track,
      title: rq.title,
      provenance: `${rq.source} (84-Day Mastery Bank)`,
      url: rq.url,
      answer: rq.hint || "",
      explanation: rq.hint || "",
      code: "",
      complexity: "",
      follow_ups: [],
    })),
    ...(state.customQuestions || []),
  ];

  const subjectMap = Object.fromEntries((curriculum.subjects || []).map((s) => [s.id, s.title]));
  const topicMap = {};
  for (const s of curriculum.subjects || []) {
    for (const t of s.topics || []) topicMap[t.id] = t.title;
  }

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>❓ Unified Question Bank (${mergedQuestions.length} Curated Questions)</h2>
          <p class="muted">Conceptual, Numerical, Coding, Interview, Practical, System Design, Research &amp; Project Defence</p>
        </div>
        <button id="toggle-add-q-btn" class="btn btn-primary btn-sm" type="button">+ Add Question</button>
      </div>

      <form id="add-q-form" class="add-q-form" hidden>
        <input id="nq-title" type="text" placeholder="Question prompt/title" required />
        <select id="nq-subj">
          ${(curriculum.subjects || []).map((s) => `<option value="${s.id}">${escapeHtml(s.title)}</option>`).join("")}
        </select>
        <select id="nq-type">
          ${["Conceptual", "Numerical", "Coding", "Interview", "Practical", "System Design", "Research", "Project Defence"]
            .map((t) => `<option value="${t}">${t}</option>`)
            .join("")}
        </select>
        <select id="nq-diff">
          <option value="Easy">Easy</option>
          <option value="Medium" selected>Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <input id="nq-company" type="text" placeholder="Company (e.g. Amazon / OpenAI)" />
        <input id="nq-round" type="text" placeholder="Round (e.g. SQL / Machine Learning)" />
        <input id="nq-url" type="url" placeholder="Source URL (https://...)" />
        <textarea id="nq-answer" rows="2" placeholder="Answer &amp; explanation..."></textarea>
        <button type="submit" class="btn btn-primary btn-sm">Save Question</button>
      </form>

      <div class="qbank-filters">
        <input id="qb-search" type="search" placeholder="Search question, answer, company…" />
        <select id="qb-subj">
          <option value="ALL">All subjects</option>
          ${(curriculum.subjects || [])
            .map(
              (s) =>
                `<option value="${s.id}" ${initialFilter.subjectId === s.id ? "selected" : ""}>${escapeHtml(s.title)}</option>`
            )
            .join("")}
        </select>
        <select id="qb-type">
          <option value="ALL">All types</option>
          ${["Conceptual", "Numerical", "Coding", "Interview", "Practical", "System Design", "Research", "Project Defence"]
            .map((t) => `<option value="${t}">${t}</option>`)
            .join("")}
        </select>
        <select id="qb-diff">
          <option value="ALL">All difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <select id="qb-round">
          <option value="ALL">All rounds</option>
          ${[...new Set(mergedQuestions.map((q) => q.round).filter(Boolean))]
            .map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`)
            .join("")}
        </select>
        <select id="qb-status">
          <option value="ALL">All statuses</option>
          <option value="TODO">TODO</option>
          <option value="ATTEMPTED">ATTEMPTED</option>
          <option value="NEEDS REVISION">NEEDS REVISION</option>
          <option value="MASTERED">MASTERED</option>
        </select>
      </div>
    </section>

    <section id="qb-results-grid" class="qb-results-grid"></section>
  `;

  document.getElementById("toggle-add-q-btn")?.addEventListener("click", () => {
    const f = document.getElementById("add-q-form");
    f.hidden = !f.hidden;
  });

  document.getElementById("add-q-form")?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const title = document.getElementById("nq-title").value.trim();
    if (!title) return;
    state.customQuestions.unshift({
      id: `custom-${Date.now()}`,
      subject_id: document.getElementById("nq-subj").value,
      topic_id: "",
      type: document.getElementById("nq-type").value,
      difficulty: document.getElementById("nq-diff").value,
      company: document.getElementById("nq-company").value.trim() || "Personal",
      round: document.getElementById("nq-round").value.trim() || "General",
      title,
      provenance: "Personal Custom Entry",
      url: document.getElementById("nq-url").value.trim() || "",
      answer: document.getElementById("nq-answer").value.trim(),
      explanation: "",
      code: "",
      complexity: "",
      follow_ups: [],
    });
    saveState(state);
    onStateChange();
  });

  const renderList = () => {
    const search = (document.getElementById("qb-search").value || "").trim().toLowerCase();
    const fSubj = document.getElementById("qb-subj").value;
    const fType = document.getElementById("qb-type").value;
    const fDiff = document.getElementById("qb-diff").value;
    const fRound = document.getElementById("qb-round").value;
    const fStat = document.getElementById("qb-status").value;

    const filtered = mergedQuestions.filter((q) => {
      const qp = state.questionProgress[q.id] || { status: "TODO", confidence: 3, attempts: [] };
      if (fSubj !== "ALL" && q.subject_id !== fSubj) return false;
      if (fType !== "ALL" && q.type !== fType) return false;
      if (fDiff !== "ALL" && q.difficulty !== fDiff) return false;
      if (fRound !== "ALL" && q.round !== fRound) return false;
      if (fStat !== "ALL" && qp.status !== fStat) return false;
      if (!search) return true;
      return `${q.title} ${q.answer} ${q.company} ${q.round} ${q.provenance}`.toLowerCase().includes(search);
    });

    const container = document.getElementById("qb-results-grid");
    if (!filtered.length) {
      container.innerHTML = `<section class="card"><p class="muted">No questions match those filters.</p></section>`;
      return;
    }

    container.innerHTML = "";
    for (const q of filtered) {
      const qp = state.questionProgress[q.id] || { status: "TODO", confidence: 3, attempts: [] };
      const card = document.createElement("article");
      card.className = "card qb-detail-card";
      card.innerHTML = `
        <div class="topic-card-top">
          <div>
            <h3>${escapeHtml(q.title)}</h3>
            <div class="qbank-badges">
              <span class="badge-pill">${escapeHtml(subjectMap[q.subject_id] || q.subject_id)}</span>
              ${q.topic_id && topicMap[q.topic_id] ? `<span class="badge-pill">${escapeHtml(topicMap[q.topic_id])}</span>` : ""}
              <span class="badge-pill">${escapeHtml(q.type)}</span>
              <span class="badge-pill diff-${String(q.difficulty || "medium").toLowerCase()}">${escapeHtml(q.difficulty)}</span>
              ${q.company ? `<span class="badge-pill">${escapeHtml(q.company)}</span>` : ""}
              <span class="badge-pill">${escapeHtml(q.provenance || "Curated")}</span>
            </div>
          </div>
          ${
            q.url
              ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(q.url)}" target="_blank" rel="noopener noreferrer">Source ↗</a>`
              : ""
          }
        </div>

        <details class="qb-solution-details">
          <summary>Show Answer, Explanation, Code &amp; Follow-ups</summary>
          ${q.answer ? `<p><strong>Answer:</strong> ${escapeHtml(q.answer)}</p>` : ""}
          ${q.explanation ? `<p class="muted"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</p>` : ""}
          ${q.code ? `<pre class="qb-code"><code>${escapeHtml(q.code)}</code></pre>` : ""}
          ${q.complexity ? `<p class="muted"><strong>Complexity:</strong> ${escapeHtml(q.complexity)}</p>` : ""}
          ${
            (q.follow_ups || []).length
              ? `<p class="muted"><strong>Follow-ups:</strong> ${q.follow_ups.map((f) => escapeHtml(f)).join(" · ")}</p>`
              : ""
          }
        </details>

        <div class="qb-controls-row">
          <label>Status:
            <select class="qb-status-sel">
              ${["TODO", "ATTEMPTED", "NEEDS REVISION", "MASTERED"]
                .map((st) => `<option value="${st}" ${qp.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </label>
          <label>Confidence (1–5):
            <input type="number" min="1" max="5" class="qb-conf-inp" value="${qp.confidence || 3}" />
          </label>
          <button type="button" class="btn btn-primary btn-xs qb-log-attempt-btn">+ Log Attempt (${(qp.attempts || []).length})</button>
        </div>
      `;

      const ensureProgress = () => {
        if (!state.questionProgress[q.id]) {
          state.questionProgress[q.id] = { status: "TODO", confidence: 3, attempts: [] };
        }
        return state.questionProgress[q.id];
      };

      card.querySelector(".qb-status-sel")?.addEventListener("change", (ev) => {
        const entry = ensureProgress();
        entry.status = ev.target.value;
        saveState(state);
      });

      card.querySelector(".qb-conf-inp")?.addEventListener("change", (ev) => {
        const entry = ensureProgress();
        entry.confidence = Number(ev.target.value || 3);
        saveState(state);
      });

      card.querySelector(".qb-log-attempt-btn")?.addEventListener("click", () => {
        const entry = ensureProgress();
        entry.attempts.push({ date: todayIso(), confidence: entry.confidence });
        if (entry.status === "TODO") entry.status = "ATTEMPTED";
        saveState(state);
        renderList();
      });

      container.appendChild(card);
    }
  };

  ["qb-search", "qb-subj", "qb-type", "qb-diff", "qb-round", "qb-status"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderList);
    document.getElementById(id)?.addEventListener("change", renderList);
  });

  renderList();
}
