/**
 * Notes & Knowledge Library + Simple Backup / Export / Optional Sync (zero forced metrics or dates).
 */

import { computeSelfPacedSummary } from "./engine.js";
import {
  exportBackupPayload,
  getSupabaseConfig,
  loadState,
  pullFromSupabase,
  pushToSupabase,
  saveState,
  saveSupabaseConfig,
} from "./store.js";
import { escapeHtml, renderFormattedNotesPreview } from "./ui_shared.js";

function collectAllKnowledgeEntries(curriculum, state) {
  const entries = [];

  for (const subj of curriculum.subjects || []) {
    const sn = state.subjectNotes[subj.id];
    if (sn) {
      entries.push({
        kind: "Subject",
        nav: `subject:${subj.id}`,
        parent: subj.title,
        title: `${subj.title} (Subject Notes)`,
        notes: sn.notes,
        links: sn.links,
      });
    }
    for (const ch of subj.chapters || []) {
      const cn = state.chapterNotes[ch.id];
      if (cn) {
        entries.push({
          kind: "Chapter",
          nav: `subject:${subj.id}`,
          parent: subj.title,
          title: `${ch.title} (Chapter Notes)`,
          notes: cn.notes,
          links: cn.links,
        });
      }
      for (const top of ch.topics || []) {
        const ts = state.topics[top.id];
        if (!ts) continue;
        entries.push({
          kind: "Topic",
          nav: `subject:${subj.id}`,
          topicId: top.id,
          parent: `${subj.title} · ${ch.title}`,
          title: top.title,
          notes: ts.notes,
          links: ts.links,
        });
      }
    }
  }

  for (const proj of curriculum.projects || []) {
    const ps = state.projects[proj.id];
    if (!ps) continue;
    entries.push({
      kind: "Project",
      nav: "projects",
      parent: "Projects & Portfolio",
      title: proj.name,
      notes: ps.notes,
      links: ps.links,
    });
  }

  for (const r of curriculum.interview_rounds || []) {
    const rs = state.interviews.rounds[r.id];
    if (!rs) continue;
    entries.push({
      kind: "Interview",
      nav: "interviews",
      parent: "Technical Interviews",
      title: `${r.name} Round`,
      notes: rs.notes,
      links: rs.links,
    });
  }

  return entries;
}

export function renderNotesLibraryView(root, { curriculum, state, onNavigate }) {
  const entries = collectAllKnowledgeEntries(curriculum, state);
  const withContent = entries.filter(
    (e) =>
      e.notes.body ||
      e.notes.formulas ||
      e.notes.code ||
      e.notes.summary ||
      e.notes.interview_qs ||
      e.notes.favorite ||
      (e.links || []).length > 0
  );

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>📚 Notes &amp; Knowledge Library</h2>
          <p class="muted">All Subject, Chapter, Topic, Project &amp; Interview notes, formulas, snippets, and external document links</p>
        </div>
        <div class="archive-controls">
          <input id="lib-search" type="search" placeholder="Search notes or links…" />
          <select id="lib-filter">
            <option value="ALL">Saved items (${withContent.length})</option>
            <option value="FAV">★ Favourites only</option>
            <option value="LINKS">Has External Links</option>
            <option value="FORMULAS">Has Formula Sheets</option>
            <option value="CODE">Has Code Snippets</option>
          </select>
        </div>
      </div>
      <div id="lib-list" class="qb-results-grid"></div>
    </section>
  `;

  const renderList = () => {
    const search = (document.getElementById("lib-search").value || "").trim().toLowerCase();
    const filter = document.getElementById("lib-filter").value;

    const list = withContent.filter((e) => {
      if (filter === "FAV" && !e.notes.favorite) return false;
      if (filter === "LINKS" && !(e.links || []).length) return false;
      if (filter === "FORMULAS" && !e.notes.formulas) return false;
      if (filter === "CODE" && !e.notes.code) return false;
      if (!search) return true;
      const linksText = (e.links || []).map((l) => `${l.label} ${l.url}`).join(" ");
      return `${e.title} ${e.parent} ${e.notes.body} ${e.notes.formulas} ${e.notes.code} ${e.notes.summary} ${linksText}`
        .toLowerCase()
        .includes(search);
    });

    const container = document.getElementById("lib-list");
    if (!list.length) {
      container.innerHTML = `<p class="muted">No saved notes or external document links yet. Open any Subject, Chapter, Topic, or Project to write notes or attach Google Docs/Drive/Notion/GitHub/PDF links.</p>`;
      return;
    }

    container.innerHTML = "";
    for (const e of list) {
      const card = document.createElement("article");
      card.className = "card qb-detail-card";
      card.innerHTML = `
        <div class="topic-card-top">
          <div>
            <div class="qbank-badges">
              <span class="badge-pill">${escapeHtml(e.kind)}</span>
              <span class="badge-pill">${escapeHtml(e.parent)}</span>
              ${e.notes.favorite ? `<span class="badge-pill">★ Favourite</span>` : ""}
            </div>
            <h3>${escapeHtml(e.title)}</h3>
          </div>
          <button type="button" class="btn btn-secondary btn-sm lib-jump-btn">Open &amp; Edit →</button>
        </div>
        <div class="note-preview-body">${renderFormattedNotesPreview(e.notes.body || e.notes.summary)}</div>
        ${e.notes.formulas ? `<p class="muted"><strong>Formulas:</strong> ${escapeHtml(e.notes.formulas)}</p>` : ""}
        ${e.notes.code ? `<pre class="qb-code"><code>${escapeHtml(e.notes.code)}</code></pre>` : ""}
        ${
          (e.links || []).length
            ? `<div class="platform-links">
                ${e.links
                  .map(
                    (l) =>
                      `<a class="chip-link" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">[${escapeHtml(l.label)}] ↗</a>`
                  )
                  .join("")}
              </div>`
            : ""
        }
      `;
      card.querySelector(".lib-jump-btn")?.addEventListener("click", () => {
        onNavigate(e.nav, e.topicId ? { topicId: e.topicId } : {});
      });
      container.appendChild(card);
    }
  };

  document.getElementById("lib-search")?.addEventListener("input", renderList);
  document.getElementById("lib-filter")?.addEventListener("change", renderList);
  renderList();
}

export function renderAnalyticsAndBackupView(root, { curriculum, state, onStateReload }) {
  const summary = computeSelfPacedSummary(curriculum, state);
  const supaCfg = getSupabaseConfig() || { url: "", anonKey: "", table: "command_centre_backups", userKey: "owner" };

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Study Summary &amp; Backup</h2>
          <p class="muted">Self-paced progress across subjects, exportable JSON backup &amp; optional cloud sync</p>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><span class="kpi-label">Topics Completed</span><strong class="kpi-val">${summary.completedTopics} / ${summary.totalTopics}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Questions Solved</span><strong class="kpi-val">${summary.solvedQuestions} / ${summary.totalQuestions}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Bookmarked Questions</span><strong class="kpi-val">${summary.bookmarkedQuestions}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Total Study Hours</span><strong class="kpi-val">${summary.totalStudyHours}h</strong></div>
      </div>

      <div class="subject-dist-list" style="margin-top:1rem">
        ${summary.subjectSummaries
          .map(
            (s) => `
          <div class="dist-row">
            <div class="dist-label">
              <strong>${escapeHtml(s.title)}</strong>
              <span class="muted">${s.topics_done}/${s.topics_total} topics (${s.pct}%) · ${s.questions_solved}/${s.questions_total} Qs · ${s.actual_hours}h</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${s.pct}%"></div></div>
          </div>`
          )
          .join("")}
      </div>
    </section>

    <section class="panel-grid">
      <article class="card">
        <div class="card-header">
          <div>
            <h2>Export &amp; Restore Backup (JSON)</h2>
            <p class="muted">Save or restore all notes, external links, question statuses, hours &amp; bookmarks</p>
          </div>
        </div>
        <div class="day-nav-btns">
          <button id="export-json-btn" class="btn btn-primary btn-sm" type="button">⬇ Export JSON Backup</button>
          <label class="btn btn-secondary btn-sm">
            ⬆ Import Backup JSON
            <input id="import-json-input" type="file" accept="application/json" hidden />
          </label>
        </div>
        <p id="backup-msg" class="muted" style="margin-top:0.65rem"></p>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2>Optional Cloud Sync (Bring Your Own Supabase)</h2>
            <p class="muted">Stored only in your browser localStorage (zero secrets in source code)</p>
          </div>
        </div>
        <div class="add-q-form">
          <input id="supa-url" type="url" placeholder="https://YOUR_PROJECT.supabase.co" value="${escapeHtml(supaCfg.url || "")}" />
          <input id="supa-key" type="password" placeholder="Supabase Anon Key" value="${escapeHtml(supaCfg.anonKey || "")}" />
          <input id="supa-table" type="text" placeholder="Table (command_centre_backups)" value="${escapeHtml(supaCfg.table || "command_centre_backups")}" />
          <input id="supa-user" type="text" placeholder="Profile Key" value="${escapeHtml(supaCfg.userKey || "owner")}" />
          <div class="day-nav-btns">
            <button id="save-supa-btn" class="btn btn-secondary btn-sm" type="button">Save Config</button>
            <button id="push-supa-btn" class="btn btn-primary btn-sm" type="button">↑ Push</button>
            <button id="pull-supa-btn" class="btn btn-secondary btn-sm" type="button">↓ Pull</button>
          </div>
        </div>
        <p id="supa-msg" class="muted" style="margin-top:0.65rem"></p>
      </article>
    </section>
  `;

  document.getElementById("export-json-btn")?.addEventListener("click", () => {
    const blob = new Blob([exportBackupPayload(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lunas-centre-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    document.getElementById("backup-msg").textContent = "Backup JSON downloaded.";
  });

  document.getElementById("import-json-input")?.addEventListener("change", async (ev) => {
    const file = ev.target.files?.[0];
    const msg = document.getElementById("backup-msg");
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = parsed.command_centre || parsed;
      localStorage.setItem("cp_cmd_centre_v1", JSON.stringify(incoming));
      if (parsed.local_hub_keys?.checklist) localStorage.setItem("cp_hub_checklist_v1", parsed.local_hub_keys.checklist);
      if (parsed.local_hub_keys?.roadmap_days) localStorage.setItem("cp_hub_roadmap_days_v1", parsed.local_hub_keys.roadmap_days);
      if (parsed.local_hub_keys?.qbank_mastered) localStorage.setItem("cp_hub_qbank_mastered_v1", parsed.local_hub_keys.qbank_mastered);
      const reloaded = loadState(curriculum);
      saveState(reloaded);
      msg.textContent = "Backup restored cleanly!";
      onStateReload(reloaded);
    } catch (err) {
      msg.textContent = `Import failed: ${err.message}`;
    }
  });

  const readSupaInputs = () => ({
    url: document.getElementById("supa-url").value.trim(),
    anonKey: document.getElementById("supa-key").value.trim(),
    table: document.getElementById("supa-table").value.trim() || "command_centre_backups",
    userKey: document.getElementById("supa-user").value.trim() || "owner",
  });

  document.getElementById("save-supa-btn")?.addEventListener("click", () => {
    saveSupabaseConfig(readSupaInputs());
    document.getElementById("supa-msg").textContent = "Sync config saved locally.";
  });

  document.getElementById("push-supa-btn")?.addEventListener("click", async () => {
    const msg = document.getElementById("supa-msg");
    try {
      saveSupabaseConfig(readSupaInputs());
      await pushToSupabase(state);
      msg.textContent = "Snapshot pushed to cloud!";
    } catch (err) {
      msg.textContent = `Push failed: ${err.message}`;
    }
  });

  document.getElementById("pull-supa-btn")?.addEventListener("click", async () => {
    const msg = document.getElementById("supa-msg");
    try {
      saveSupabaseConfig(readSupaInputs());
      const payload = await pullFromSupabase();
      localStorage.setItem("cp_cmd_centre_v1", JSON.stringify(payload));
      const reloaded = loadState(curriculum);
      saveState(reloaded);
      msg.textContent = "Snapshot pulled and restored!";
      onStateReload(reloaded);
    } catch (err) {
      msg.textContent = `Pull failed: ${err.message}`;
    }
  });
}
