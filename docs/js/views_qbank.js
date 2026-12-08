/**
 * Complete Sequential Question Index across all 20 subjects (no invented company provenance).
 */

import { getTopicAllQuestions } from "./engine.js";
import { recordPracticeDay, saveState } from "./store.js";
import { escapeHtml } from "./ui_shared.js";

export function renderQuestionBankView(root, { curriculum, state, initialFilter = {}, onStateChange, onNavigate }) {
  const allQuestions = [];
  for (const subj of curriculum.subjects || []) {
    for (const ch of subj.chapters || []) {
      for (const top of ch.topics || []) {
        getTopicAllQuestions(top, state).forEach((q, idx) => {
          allQuestions.push({
            ...q,
            subject_id: subj.id,
            subject_title: subj.title,
            chapter_title: ch.title,
            topic_id: top.id,
            topic_title: top.title,
            seq_num: idx + 1,
          });
        });
      }
    }
  }
  for (const cq of state.customQuestions || []) {
    allQuestions.push({
      ...cq,
      subject_title: (curriculum.subjects || []).find((s) => s.id === cq.subject_id)?.title || cq.subject_id,
      chapter_title: "Custom Questions",
      topic_title: "Personal Entry",
      seq_num: 1,
    });
  }

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Complete Question Bank (${allQuestions.length} Sequential Questions)</h2>
          <p class="muted">All topic practice questions with status, notes, bookmarks &amp; clickable links</p>
        </div>
        <button id="toggle-add-q-btn" class="btn btn-primary btn-sm" type="button">+ Add Question</button>
      </div>

      <form id="add-q-form" class="add-q-form" hidden>
        <input id="nq-title" type="text" placeholder="Question prompt" required />
        <select id="nq-subj">
          ${(curriculum.subjects || []).map((s) => `<option value="${s.id}">${escapeHtml(s.title)}</option>`).join("")}
        </select>
        <select id="nq-diff">
          <option value="Easy">Easy</option>
          <option value="Medium" selected>Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <input id="nq-source" type="text" placeholder="Source (e.g. LeetCode, SQLBolt, Personal)" />
        <input id="nq-url" type="url" placeholder="Practice URL (https://...)" />
        <textarea id="nq-exp" rows="2" placeholder="Explanation or solution notes..."></textarea>
        <button type="submit" class="btn btn-primary btn-sm">Save Question</button>
      </form>

      <div class="qbank-filters">
        <input id="qb-search" type="search" placeholder="Search question, topic, or notes…" />
        <select id="qb-subj">
          <option value="ALL">All subjects</option>
          ${(curriculum.subjects || [])
            .map(
              (s) =>
                `<option value="${s.id}" ${initialFilter.subjectId === s.id ? "selected" : ""}>${escapeHtml(s.title)}</option>`
            )
            .join("")}
        </select>
        <select id="qb-diff">
          <option value="ALL">All difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <select id="qb-status">
          <option value="ALL">All statuses</option>
          ${(curriculum.question_statuses || ["Not attempted", "Attempted", "Solved", "Needs revision"])
            .map((st) => `<option value="${st}">${st}</option>`)
            .join("")}
          <option value="BOOKMARKED">Bookmarked only</option>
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
      difficulty: document.getElementById("nq-diff").value,
      source: document.getElementById("nq-source").value.trim() || "Personal Entry",
      url: document.getElementById("nq-url").value.trim() || "",
      explanation: document.getElementById("nq-exp").value.trim(),
    });
    saveState(state);
    onStateChange();
  });

  const renderList = () => {
    const search = (document.getElementById("qb-search").value || "").trim().toLowerCase();
    const fSubj = document.getElementById("qb-subj").value;
    const fDiff = document.getElementById("qb-diff").value;
    const fStat = document.getElementById("qb-status").value;

    const filtered = allQuestions.filter((q) => {
      const qp = state.questionProgress[q.id] || { status: "Not attempted", notes: "", bookmarked: false };
      if (fSubj !== "ALL" && q.subject_id !== fSubj) return false;
      if (fDiff !== "ALL" && q.difficulty !== fDiff) return false;
      if (fStat === "BOOKMARKED" && !qp.bookmarked) return false;
      if (fStat !== "ALL" && fStat !== "BOOKMARKED" && qp.status !== fStat) return false;
      if (!search) return true;
      return `${q.title} ${q.topic_title} ${q.subject_title} ${q.explanation} ${qp.notes}`.toLowerCase().includes(search);
    });

    const container = document.getElementById("qb-results-grid");
    if (!filtered.length) {
      container.innerHTML = `<section class="card"><p class="muted">No questions match those filters.</p></section>`;
      return;
    }

    container.innerHTML = "";
    for (const q of filtered) {
      if (!state.questionProgress[q.id]) {
        state.questionProgress[q.id] = { status: "Not attempted", notes: "", bookmarked: false };
      }
      const qp = state.questionProgress[q.id];
      const card = document.createElement("article");
      card.className = "card qb-detail-card";
      card.innerHTML = `
        <div class="topic-card-top">
          <div>
            <div class="qbank-badges">
              <span class="badge-pill">${escapeHtml(q.subject_title)}</span>
              <span class="badge-pill">${escapeHtml(q.topic_title)} #${q.seq_num}</span>
              <span class="badge-pill diff-${String(q.difficulty || "medium").toLowerCase()}">${escapeHtml(q.difficulty)}</span>
              <span class="badge-pill">${escapeHtml(q.source)}</span>
            </div>
            <h3 style="margin-top:0.35rem">${escapeHtml(q.title)}</h3>
          </div>
          <div class="day-nav-btns">
            <button type="button" class="btn btn-secondary btn-xs qb-bm-btn">${qp.bookmarked ? "★ Bookmarked" : "☆ Bookmark"}</button>
            ${
              q.url
                ? `<a class="btn btn-primary btn-xs" href="${escapeHtml(q.url)}" target="_blank" rel="noopener noreferrer">Practice ↗</a>`
                : ""
            }
          </div>
        </div>

        <details>
          <summary>Explanation / Solution</summary>
          <p class="muted" style="margin-top:0.4rem">${escapeHtml(q.explanation || "No explanation saved.")}</p>
        </details>

        <div class="qb-controls-row">
          <label>Attempt Status:
            <select class="qb-status-sel">
              ${(curriculum.question_statuses || ["Not attempted", "Attempted", "Solved", "Needs revision"])
                .map((st) => `<option value="${st}" ${qp.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </label>
          <input type="text" class="qb-note-inp" style="flex:1; min-width:200px;" placeholder="My notes for this question..." value="${escapeHtml(qp.notes || "")}" />
          ${
            q.topic_id
              ? `<button type="button" class="btn btn-secondary btn-xs qb-open-topic-btn">Open in Topic →</button>`
              : ""
          }
        </div>
      `;

      card.querySelector(".qb-status-sel")?.addEventListener("change", (ev) => {
        qp.status = ev.target.value;
        recordPracticeDay(state, q.id, ev.target.value);
        saveState(state);
        window.dispatchEvent(new CustomEvent("luna:streak-updated"));
      });
      card.querySelector(".qb-bm-btn")?.addEventListener("click", () => {
        qp.bookmarked = !qp.bookmarked;
        saveState(state);
        renderList();
      });
      card.querySelector(".qb-note-inp")?.addEventListener("input", (ev) => {
        qp.notes = ev.target.value;
        saveState(state);
      });
      card.querySelector(".qb-open-topic-btn")?.addEventListener("click", () => {
        onNavigate(`subject:${q.subject_id}`, { topicId: q.topic_id, questionIndex: Math.max(0, q.seq_num - 1) });
      });

      container.appendChild(card);
    }
  };

  ["qb-search", "qb-subj", "qb-diff", "qb-status"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderList);
    document.getElementById(id)?.addEventListener("change", renderList);
  });

  renderList();
}
