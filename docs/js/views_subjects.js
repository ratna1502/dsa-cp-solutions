/**
 * Sequential Self-Paced Subject View + Clean 8-Section Topic Page & Sequential Question Runner.
 */

import {
  classifySubjectSequence,
  getNextTopicInSubject,
  getSubjectTopics,
  getTopicAllQuestions,
  getTopicQuestionCounts,
} from "./engine.js";
import { recordPracticeDay, saveState, validateHttpUrl } from "./store.js";
import { formatDurationMs, getElapsedMs, pauseTopicTimer, startTopicTimer, stopAndLogTimer } from "./timer.js";
import { escapeHtml, mountNotesAndLinksEditor } from "./ui_shared.js";

function getOrCreateQuestionProgress(state, qid) {
  if (!state.questionProgress[qid]) {
    state.questionProgress[qid] = { status: "Not attempted", notes: "", bookmarked: false };
  }
  return state.questionProgress[qid];
}

export function renderSubjectView(root, { subjectId, params = {}, curriculum, state, onStateChange }) {
  const subj = (curriculum.subjects || []).find((s) => s.id === subjectId);
  if (!subj) {
    root.innerHTML = `<section class="card"><p>Subject not found.</p></section>`;
    return;
  }

  const allEntries = getSubjectTopics(subj);
  let selectedTopicId = params.topicId;
  if (!selectedTopicId || !allEntries.some((e) => e.topic.id === selectedTopicId)) {
    if (state.lastPosition?.subjectId === subjectId && allEntries.some((e) => e.topic.id === state.lastPosition.topicId)) {
      selectedTopicId = state.lastPosition.topicId;
    } else {
      const firstIncomplete = allEntries.find((e) => !state.topics[e.topic.id]?.completed);
      selectedTopicId = (firstIncomplete || allEntries[0])?.topic.id;
    }
  }

  const activeEntry = allEntries.find((e) => e.topic.id === selectedTopicId) || allEntries[0];
  if (!activeEntry) return;

  // Save resume position seamlessly
  state.lastPosition = {
    subjectId,
    chapterId: activeEntry.chapter.id,
    topicId: activeEntry.topic.id,
    questionIndex: Number(params.questionIndex ?? state.lastPosition?.questionIndex ?? 0),
  };
  saveState(state);

  const seqMap = classifySubjectSequence(subj, state, activeEntry.topic.id);
  const totalTopics = allEntries.length;
  const doneTopics = allEntries.filter((e) => state.topics[e.topic.id]?.completed).length;
  const subjHours = allEntries.reduce((acc, e) => acc + Number(state.topics[e.topic.id]?.actual_hours || 0), 0);
  const subjPct = totalTopics ? Math.round((doneTopics / totalTopics) * 100) : 0;

  let qIdx = Math.max(0, Math.min((activeEntry.topic.questions || []).length - 1, Number(params.questionIndex || 0)));
  let revisitIncorrectOnly = Boolean(params.revisitIncorrectOnly);

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>${escapeHtml(subj.title)}</h2>
          <p class="muted">${escapeHtml(subj.description)}</p>
        </div>
        <div class="day-nav-btns">
          <span class="total-badge"><strong>${doneTopics}</strong> / ${totalTopics} topics (${subjPct}%)</span>
          <span class="total-badge"><strong>${subjHours.toFixed(2)}h</strong> logged</span>
          <button id="toggle-subj-notes-btn" type="button" class="btn btn-secondary btn-sm">
            📝 Subject Notes (${(state.subjectNotes[subjectId]?.links || []).length} links)
          </button>
        </div>
      </div>
      <div class="progress-bar"><div class="progress-fill" style="width:${subjPct}%"></div></div>
      <div id="subj-notes-drawer" hidden style="margin-top:0.9rem"></div>
    </section>

    <div class="subject-layout">
      <!-- Ordered Sequential Syllabus (Chapters -> Topics) -->
      <aside class="card syllabus-sidebar" aria-label="Ordered Syllabus">
        <div class="card-header" style="margin-bottom:0.65rem">
          <div>
            <h3>Sequential Syllabus</h3>
            <p class="muted">Beginner → Advanced order</p>
          </div>
        </div>
        <div id="syllabus-chapters" class="syllabus-chapters"></div>
      </aside>

      <!-- Simple 8-Section Topic Page -->
      <section class="topic-workspace" id="topic-workspace"></section>
    </div>
  `;

  // Subject notes drawer
  const subjDrawer = document.getElementById("subj-notes-drawer");
  document.getElementById("toggle-subj-notes-btn")?.addEventListener("click", () => {
    subjDrawer.hidden = !subjDrawer.hidden;
    if (!subjDrawer.hidden && !subjDrawer.dataset.mounted) {
      subjDrawer.dataset.mounted = "1";
      mountNotesAndLinksEditor(subjDrawer, {
        title: `${subj.title} — Subject Notes & Links`,
        noteObj: state.subjectNotes[subjectId].notes,
        linksArr: state.subjectNotes[subjectId].links,
        onSave: () => saveState(state),
      });
    }
  });

  // Render Chapters & Topics sequence
  const chapMount = document.getElementById("syllabus-chapters");
  for (const ch of subj.chapters || []) {
    const chTopics = ch.topics || [];
    const chDone = chTopics.filter((t) => state.topics[t.id]?.completed).length;
    const isCurrentChapter = ch.id === activeEntry.chapter.id;

    const details = document.createElement("details");
    details.className = "chapter-block";
    details.open = isCurrentChapter || chDone < chTopics.length;
    details.innerHTML = `
      <summary class="chapter-summary">
        <span><strong>${escapeHtml(ch.title)}</strong></span>
        <span class="muted">${chDone}/${chTopics.length}</span>
      </summary>
      <div class="chapter-inner">
        <div class="chapter-notes-bar">
          <button type="button" class="btn btn-secondary btn-xs toggle-chap-notes-btn">
            📝 Chapter Notes (${(state.chapterNotes[ch.id]?.links || []).length} links)
          </button>
        </div>
        <div class="chap-notes-drawer" hidden></div>
        <div class="chapter-topic-list"></div>
      </div>
    `;

    const chapDrawer = details.querySelector(".chap-notes-drawer");
    details.querySelector(".toggle-chap-notes-btn")?.addEventListener("click", () => {
      chapDrawer.hidden = !chapDrawer.hidden;
      if (!chapDrawer.hidden && !chapDrawer.dataset.mounted) {
        chapDrawer.dataset.mounted = "1";
        mountNotesAndLinksEditor(chapDrawer, {
          title: `${ch.title} — Chapter Notes & Links`,
          noteObj: state.chapterNotes[ch.id].notes,
          linksArr: state.chapterNotes[ch.id].links,
          onSave: () => saveState(state),
        });
      }
    });

    const tList = details.querySelector(".chapter-topic-list");
    for (const top of chTopics) {
      const seqLabel = seqMap.get(top.id) || "Remaining";
      const qc = getTopicQuestionCounts(top, state);
      const isSelected = top.id === activeEntry.topic.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `syllabus-topic-btn${isSelected ? " active" : ""}`;
      const badgeCls =
        seqLabel === "Completed"
          ? "ok"
          : seqLabel === "Current topic"
          ? "accent"
          : seqLabel === "Up next"
          ? "warn"
          : "";
      btn.innerHTML = `
        <div class="syl-top-title">${escapeHtml(top.title)}</div>
        <div class="syl-top-meta">
          <span class="badge-pill ${badgeCls}">${escapeHtml(seqLabel)}</span>
          <span class="muted" data-syl-qcount="${escapeHtml(top.id)}">${qc.practiced} prac · ${qc.solved}/${qc.total}</span>
        </div>
      `;
      btn.addEventListener("click", () => {
        renderSubjectView(root, {
          subjectId,
          params: { topicId: top.id, questionIndex: 0 },
          curriculum,
          state,
          onStateChange,
        });
      });
      tList.appendChild(btn);
    }

    chapMount.appendChild(details);
  }

  // Render the Clean 8-Section Topic Page
  const renderTopicPage = () => {
    const t = activeEntry.topic;
    const ts = state.topics[t.id];
    const seqLabel = seqMap.get(t.id) || "Remaining";
    const qc = getTopicQuestionCounts(t, state);
    const nextEntry = getNextTopicInSubject(subj, t.id);

    const allQuestions = getTopicAllQuestions(t, state);
    const displayPool = revisitIncorrectOnly
      ? allQuestions.filter((q) => {
          const st = state.questionProgress[q.id]?.status;
          return st === "Needs revision" || st === "Attempted";
        })
      : allQuestions;

    if (qIdx >= displayPool.length) qIdx = Math.max(0, displayPool.length - 1);
    const activeQ = displayPool[qIdx] || null;
    const activeQP = activeQ ? getOrCreateQuestionProgress(state, activeQ.id) : null;

    // Update live sidebar count for this topic
    const sylCountEl = document.querySelector(`[data-syl-qcount="${t.id}"]`);
    if (sylCountEl) {
      sylCountEl.textContent = `${qc.practiced} prac · ${qc.solved}/${qc.total}`;
    }

    const isTimerActive = state.activeTimer.topic_id === t.id;
    const clockText = isTimerActive ? formatDurationMs(getElapsedMs(state.activeTimer)) : "00:00:00";

    const ws = document.getElementById("topic-workspace");
    ws.innerHTML = `
      <article class="card">
        <div class="topic-card-top">
          <div>
            <div class="qbank-badges">
              <span class="badge-pill">${escapeHtml(activeEntry.chapter.title)}</span>
              <span class="badge-pill">${escapeHtml(seqLabel)}</span>
              ${ts.needs_revision ? `<span class="badge-pill diff-medium">Flagged for Revision</span>` : ""}
              <span class="badge-pill">${Number(ts.actual_hours || 0).toFixed(2)}h spent</span>
            </div>
            <h2 style="margin-top:0.35rem">${escapeHtml(t.title)}</h2>
          </div>

          <div class="topic-timer-box">
            <span class="timer-clock" data-topic-clock="${escapeHtml(t.id)}">${clockText}</span>
            <button id="t-timer-toggle" type="button" class="btn btn-secondary btn-xs">
              ${isTimerActive && state.activeTimer.running ? "⏸ Pause" : "▶ Optional Timer"}
            </button>
            ${isTimerActive ? `<button id="t-timer-stop" type="button" class="btn btn-primary btn-xs">⏹ Log</button>` : ""}
          </div>
        </div>
      </article>

      <!-- 1. Learn Concept -->
      <article class="card">
        <h3>1. Learn Concept</h3>
        <div class="topic-subtopics" style="margin-bottom:0.65rem">
          ${(t.subtopics || []).map((s) => `<span class="badge-pill">${escapeHtml(s)}</span>`).join("")}
        </div>
        <p>${escapeHtml(t.concept_lesson)}</p>
        <details>
          <summary>Revision Summary &amp; Curated Resources</summary>
          <p class="muted" style="margin-top:0.45rem">${escapeHtml(t.revision_summary)}</p>
          ${
            (t.resources || []).length
              ? `<div class="platform-links" style="margin-top:0.5rem">
                  ${t.resources.map((r) => `<a class="chip-link" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)} ↗</a>`).join("")}
                </div>`
              : ""
          }
        </details>
      </article>

      <!-- 2. Examples -->
      <article class="card">
        <h3>2. Examples</h3>
        <pre class="qb-code"><code>${escapeHtml(t.example)}</code></pre>
      </article>

      <!-- 3. Practice Questions (Complete Visible List + Focused Runner) -->
      <article class="card">
        <div class="card-header">
          <div>
            <h3>3. Practice Questions (${qc.practiced} practiced · ${qc.solved} solved / ${qc.total} total)</h3>
            <p class="muted">All questions for this topic with direct practice links — update status inline to maintain your streak</p>
          </div>
          <div class="day-nav-btns">
            <label class="assess-check" style="font-size:0.82rem; display:flex; align-items:center; gap:0.4rem;">
              <input id="revisit-wrong-chk" type="checkbox" ${revisitIncorrectOnly ? "checked" : ""} />
              Revisit Incorrect Only
            </label>
            <button id="toggle-add-topic-q-btn" type="button" class="btn btn-secondary btn-xs">+ Add Question</button>
          </div>
        </div>

        <form id="add-topic-q-form" class="add-q-form" hidden style="margin-bottom:0.85rem">
          <input id="tq-title" type="text" placeholder="Question title (e.g. Subarray Product Less Than K)" required />
          <input id="tq-url" type="url" placeholder="https://leetcode.com/problems/..." required />
          <select id="tq-diff">
            <option value="Easy">Easy</option>
            <option value="Medium" selected>Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <input id="tq-source" type="text" placeholder="Source (LeetCode, Codeforces, SQLBolt...)" />
          <button type="submit" class="btn btn-primary btn-xs">Save to Topic</button>
          <span id="tq-err" class="form-error"></span>
        </form>

        <!-- Complete Visible Question List -->
        <div class="all-topic-q-list" style="margin-bottom:0.95rem">
          ${
            displayPool.length === 0
              ? `<p class="muted">${
                  revisitIncorrectOnly
                    ? "No questions marked Attempted or Needs revision in this topic."
                    : "No questions listed for this topic yet."
                }</p>`
              : displayPool
                  .map((qItem, i) => {
                    const qp = getOrCreateQuestionProgress(state, qItem.id);
                    const isFocused = activeQ && activeQ.id === qItem.id;
                    return `
                    <div class="topic-q-row${isFocused ? " focused" : ""}${qp.status === "Solved" ? " solved" : ""}">
                      <div class="topic-q-main">
                        <span class="badge-pill">#${i + 1}</span>
                        <div class="topic-q-info">
                          <a class="topic-q-link" href="${escapeHtml(qItem.url)}" target="_blank" rel="noopener noreferrer">
                            ${escapeHtml(qItem.title)} ↗
                          </a>
                          <div class="qbank-badges" style="margin-top:0.2rem">
                            <span class="badge-pill diff-${String(qItem.difficulty || "medium").toLowerCase()}">${escapeHtml(qItem.difficulty)}</span>
                            <span class="badge-pill">${escapeHtml(qItem.source)}</span>
                          </div>
                        </div>
                      </div>
                      <div class="topic-q-actions">
                        <select class="inline-q-status" data-qid="${escapeHtml(qItem.id)}" aria-label="Status for ${escapeHtml(qItem.title)}">
                          ${(curriculum.question_statuses || ["Not attempted", "Attempted", "Solved", "Needs revision"])
                            .map((st) => `<option value="${st}" ${qp.status === st ? "selected" : ""}>${st}</option>`)
                            .join("")}
                        </select>
                        <button type="button" class="btn btn-secondary btn-xs inline-q-bm" data-qid="${escapeHtml(qItem.id)}" title="Bookmark">
                          ${qp.bookmarked ? "★" : "☆"}
                        </button>
                        <button type="button" class="btn btn-secondary btn-xs jump-q-btn" data-qidx="${i}">
                          Notes / Explain
                        </button>
                        <a class="btn btn-primary btn-xs" href="${escapeHtml(qItem.url)}" target="_blank" rel="noopener noreferrer">
                          Solve ↗
                        </a>
                      </div>
                    </div>`;
                  })
                  .join("")
          }
        </div>

        ${
          !activeQ
            ? ""
            : `
          <div class="q-runner-box">
            <div class="q-runner-head">
              <div class="qbank-badges">
                <span class="badge-pill">Focused: Question ${qIdx + 1} of ${displayPool.length}</span>
                <span class="badge-pill diff-${String(activeQ.difficulty || "medium").toLowerCase()}">${escapeHtml(activeQ.difficulty)}</span>
                <span class="badge-pill">${escapeHtml(activeQ.source)}</span>
              </div>
              <div class="day-nav-btns">
                <button id="q-bookmark-btn" type="button" class="btn btn-secondary btn-xs">
                  ${activeQP.bookmarked ? "★ Bookmarked" : "☆ Bookmark"}
                </button>
                <a class="btn btn-primary btn-xs" href="${escapeHtml(activeQ.url)}" target="_blank" rel="noopener noreferrer">
                  Solve Practice Link ↗
                </a>
              </div>
            </div>

            <h4 class="q-runner-title">${escapeHtml(activeQ.title)}</h4>

            <div class="q-runner-controls">
              <label>My Attempt Status:
                <select id="q-status-sel">
                  ${(curriculum.question_statuses || ["Not attempted", "Attempted", "Solved", "Needs revision"])
                    .map((st) => `<option value="${st}" ${activeQP.status === st ? "selected" : ""}>${st}</option>`)
                    .join("")}
                </select>
              </label>
            </div>

            <details open>
              <summary>Explanation / Solution Approach</summary>
              <p style="margin-top:0.45rem">${escapeHtml(activeQ.explanation)}</p>
            </details>

            <div class="note-field" style="margin-top:0.65rem">
              <label>My Notes for Question ${qIdx + 1}:</label>
              <textarea id="q-note-input" rows="2" placeholder="Approach, edge cases, mistakes made...">${escapeHtml(activeQP.notes || "")}</textarea>
            </div>

            <div class="q-runner-nav">
              <button id="q-prev-btn" type="button" class="btn btn-secondary btn-sm" ${qIdx <= 0 ? "disabled" : ""}>← Previous Question</button>
              <button id="q-next-btn" type="button" class="btn btn-secondary btn-sm" ${qIdx >= displayPool.length - 1 ? "disabled" : ""}>Next Question →</button>
            </div>
          </div>
        `
        }
      </article>

      <!-- 4. Interview Questions -->
      <article class="card">
        <h3>4. Interview Questions</h3>
        <ul style="margin:0.4rem 0 0; padding-left:1.2rem;">
          ${(t.interview_questions || []).map((iq) => `<li>${escapeHtml(iq)}</li>`).join("")}
        </ul>
      </article>

      <!-- 5. Practical Assignment -->
      <article class="card">
        <h3>5. Practical Assignment</h3>
        <p>${escapeHtml(t.practical_exercise)}</p>
      </article>

      <!-- 6. My Notes & 7. My Resource Links -->
      <article class="card" id="topic-notes-mount"></article>

      <!-- 8. Mark Complete -->
      <article class="card topic-complete-bar">
        <div>
          <h3>8. Mark Complete</h3>
          <p class="muted">Move forward when you are ready — self-paced with no forced schedule</p>
        </div>
        <div class="day-nav-btns">
          <button id="flag-rev-btn" type="button" class="btn btn-secondary">
            ${ts.needs_revision ? "✓ Flagged for Revision" : "Flag for Revision"}
          </button>
          <button id="mark-complete-btn" type="button" class="btn ${ts.completed ? "btn-secondary" : "btn-primary"}">
            ${ts.completed ? "✓ Topic Completed" : "Mark Topic Complete"}
          </button>
          ${
            nextEntry
              ? `<button id="go-next-topic-btn" type="button" class="btn btn-primary">Next: ${escapeHtml(nextEntry.topic.title)} →</button>`
              : ""
          }
        </div>
      </article>
    `;

    // Wire timer
    document.getElementById("t-timer-toggle")?.addEventListener("click", () => {
      if (state.activeTimer.topic_id === t.id && state.activeTimer.running) {
        pauseTopicTimer(state);
      } else {
        startTopicTimer(state, subjectId, t.id);
      }
      renderTopicPage();
    });
    document.getElementById("t-timer-stop")?.addEventListener("click", () => {
      stopAndLogTimer(state);
      onStateChange();
    });

    // Wire Question Runner & Inline Question List
    document.getElementById("revisit-wrong-chk")?.addEventListener("change", (ev) => {
      revisitIncorrectOnly = ev.target.checked;
      qIdx = 0;
      renderTopicPage();
    });

    document.getElementById("toggle-add-topic-q-btn")?.addEventListener("click", () => {
      const f = document.getElementById("add-topic-q-form");
      f.hidden = !f.hidden;
    });

    document.getElementById("add-topic-q-form")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const title = document.getElementById("tq-title").value.trim();
      const urlCheck = validateHttpUrl(document.getElementById("tq-url").value);
      const errEl = document.getElementById("tq-err");
      if (!urlCheck.valid) {
        errEl.textContent = urlCheck.error;
        return;
      }
      if (!state.customTopicQuestions[t.id]) state.customTopicQuestions[t.id] = [];
      state.customTopicQuestions[t.id].push({
        id: `tq-${Date.now()}`,
        title,
        difficulty: document.getElementById("tq-diff").value,
        source: document.getElementById("tq-source").value.trim() || "Custom Link",
        url: urlCheck.url,
        explanation: "Added directly by you for this topic.",
      });
      saveState(state);
      renderTopicPage();
    });

    ws.querySelectorAll(".inline-q-status").forEach((sel) => {
      sel.addEventListener("change", () => {
        const qid = sel.getAttribute("data-qid");
        const qp = getOrCreateQuestionProgress(state, qid);
        qp.status = sel.value;
        recordPracticeDay(state, qid, sel.value);
        saveState(state);
        renderTopicPage();
        window.dispatchEvent(new CustomEvent("luna:streak-updated"));
      });
    });

    ws.querySelectorAll(".inline-q-bm").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = btn.getAttribute("data-qid");
        const qp = getOrCreateQuestionProgress(state, qid);
        qp.bookmarked = !qp.bookmarked;
        saveState(state);
        renderTopicPage();
      });
    });

    if (activeQ && activeQP) {
      document.getElementById("q-status-sel")?.addEventListener("change", (ev) => {
        activeQP.status = ev.target.value;
        recordPracticeDay(state, activeQ.id, ev.target.value);
        saveState(state);
        renderTopicPage();
        window.dispatchEvent(new CustomEvent("luna:streak-updated"));
      });
      document.getElementById("q-bookmark-btn")?.addEventListener("click", () => {
        activeQP.bookmarked = !activeQP.bookmarked;
        saveState(state);
        renderTopicPage();
      });
      document.getElementById("q-note-input")?.addEventListener("input", (ev) => {
        activeQP.notes = ev.target.value;
        saveState(state);
      });
      document.getElementById("q-prev-btn")?.addEventListener("click", () => {
        if (qIdx > 0) {
          qIdx -= 1;
          renderTopicPage();
        }
      });
      document.getElementById("q-next-btn")?.addEventListener("click", () => {
        if (qIdx < displayPool.length - 1) {
          qIdx += 1;
          renderTopicPage();
        }
      });
    }

    ws.querySelectorAll(".jump-q-btn").forEach((b) => {
      b.addEventListener("click", () => {
        qIdx = Number(b.getAttribute("data-qidx") || 0);
        renderTopicPage();
      });
    });

    // Wire 6 & 7: My Notes & My Resource Links
    mountNotesAndLinksEditor(document.getElementById("topic-notes-mount"), {
      title: `6. My Notes & 7. My Resource Links — ${t.title}`,
      noteObj: ts.notes,
      linksArr: ts.links,
      onSave: () => saveState(state),
    });

    // Wire 8: Mark Complete & Flag for Revision
    document.getElementById("flag-rev-btn")?.addEventListener("click", () => {
      ts.needs_revision = !ts.needs_revision;
      saveState(state);
      renderTopicPage();
    });

    document.getElementById("mark-complete-btn")?.addEventListener("click", () => {
      ts.completed = !ts.completed;
      if (ts.completed && nextEntry) {
        state.lastPosition = {
          subjectId,
          chapterId: nextEntry.chapter.id,
          topicId: nextEntry.topic.id,
          questionIndex: 0,
        };
      }
      saveState(state);
      onStateChange();
    });

    document.getElementById("go-next-topic-btn")?.addEventListener("click", () => {
      if (!nextEntry) return;
      renderSubjectView(root, {
        subjectId,
        params: { topicId: nextEntry.topic.id, questionIndex: 0 },
        curriculum,
        state,
        onStateChange,
      });
    });
  };

  renderTopicPage();
}
