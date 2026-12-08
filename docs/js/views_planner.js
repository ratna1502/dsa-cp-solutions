/**
 * Parts E & F: Study Planner (Daily/Weekly/Monthly/6-Month) + Reminder & Notification Centre.
 */

import { generateWeeklySchedule } from "./engine.js";
import { addDaysIso, saveState, todayIso } from "./store.js";
import { escapeHtml } from "./ui_shared.js";

const REMINDER_CATEGORIES = [
  "Daily study target",
  "Upcoming study session",
  "Unfinished topic",
  "Revision due date",
  "Missed daily task",
  "Weekly assessment",
  "Mock interview",
  "Project deadline",
  "Upcoming coding contest",
  "Learning-hour target",
];

function buildGoogleCalendarUrl(title, dueAt, details = "") {
  const dt = (dueAt || `${todayIso()}T19:00`).replace(/[-:]/g, "").slice(0, 15) + "00";
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${dt}/${dt}`,
    details: details || "Scheduled from ratna1502 Personal Learning Command Centre",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function renderPlannerAndRemindersView(root, { curriculum, state, onStateChange }) {
  const today = todayIso();
  const next7 = addDaysIso(today, 7);
  const schedule = generateWeeklySchedule(curriculum, state, today);

  const reminders = state.reminders || [];
  const overdue = reminders.filter((r) => !r.completed && r.due_at && r.due_at.slice(0, 10) < today);
  const todayPending = reminders.filter((r) => !r.completed && r.due_at && r.due_at.slice(0, 10) === today);
  const upcoming7 = reminders.filter(
    (r) => !r.completed && r.due_at && r.due_at.slice(0, 10) > today && r.due_at.slice(0, 10) <= next7
  );

  // Study logs grouped by day for monthly calendar
  const dayMinutes = {};
  for (const log of state.studyLogs || []) {
    dayMinutes[log.date] = (dayMinutes[log.date] || 0) + Number(log.minutes || 0);
  }
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const hrs = Number(((dayMinutes[iso] || 0) / 60).toFixed(1));
    calendarCells.push({ d, iso, hrs });
  }

  root.innerHTML = `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>📅 Study Planner &amp; Weekly Time Budget</h2>
          <p class="muted">Adjustable 25h/week baseline · schedules adapt to priority, weak subjects, deadlines &amp; pending revisions</p>
        </div>
        <div class="subj-target-editor">
          <label>Weekly Target (h):
            <input id="weekly-target-input" type="number" min="5" max="80" step="0.5" value="${state.planner.weekly_target_hours}" />
          </label>
          <button id="save-weekly-plan-btn" class="btn btn-primary btn-sm" type="button">Regenerate Schedule</button>
        </div>
      </div>

      <div class="daily-budget-grid">
        ${Object.entries(state.planner.daily_hours)
          .map(
            ([day, hrs]) => `
          <label class="budget-cell">
            <span>${day} (h)</span>
            <input type="number" min="0" max="14" step="0.5" class="daily-budget-input" data-day="${day}" value="${hrs}" />
          </label>`
          )
          .join("")}
      </div>

      <div class="weekly-schedule-grid">
        ${Object.entries(schedule)
          .map(
            ([day, info]) => `
          <article class="sched-day-card">
            <div class="sched-day-head">
              <strong>${day}</strong>
              <span class="muted">${Math.round((info.planned_minutes / 60) * 10) / 10}h / ${Math.round((info.available_minutes / 60) * 10) / 10}h</span>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr><th>Subject</th><th>Topic</th><th>Target</th><th>Status</th><th>Log</th></tr>
                </thead>
                <tbody>
                  ${
                    info.sessions.length === 0
                      ? `<tr><td colspan="5" class="muted">Rest / flex day</td></tr>`
                      : info.sessions
                          .map(
                            (ses) => `
                        <tr>
                          <td>${escapeHtml(ses.subject)}</td>
                          <td>${escapeHtml(ses.topic)}</td>
                          <td>${ses.target_minutes}m</td>
                          <td><span class="badge-pill">${escapeHtml(ses.status)}</span></td>
                          <td>
                            <button type="button" class="btn btn-secondary btn-xs log-session-btn"
                              data-subj="${escapeHtml(ses.subject_id)}"
                              data-top="${escapeHtml(ses.topic_id)}"
                              data-mins="${ses.target_minutes}">
                              ✓ Log ${ses.target_minutes}m
                            </button>
                          </td>
                        </tr>`
                          )
                          .join("")
                  }
                </tbody>
              </table>
            </div>
          </article>`
          )
          .join("")}
      </div>
    </section>

    <section class="panel-grid">
      <article class="card">
        <div class="card-header">
          <div>
            <h2>📆 Monthly Study Calendar (${now.toLocaleString("en-US", { month: "long", year: "numeric" })})</h2>
            <p class="muted">Logged study hours per day</p>
          </div>
        </div>
        <div class="month-cal-grid">
          ${calendarCells
            .map(
              (c) => `
            <div class="cal-cell${c.iso === today ? " today" : ""}${c.hrs > 0 ? " active" : ""}">
              <span class="cal-day">${c.d}</span>
              <span class="cal-hrs">${c.hrs > 0 ? `${c.hrs}h` : "—"}</span>
            </div>`
            )
            .join("")}
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2>🗺️ 6-Month Mastery Roadmap</h2>
            <p class="muted">Macro milestones across ~650h total plan</p>
          </div>
        </div>
        <div class="roadmap-6m-list">
          <div class="action-card"><div><strong>Month 1: Core Foundations</strong><div class="muted">Python, Arrays/Trees DSA, SQL Joins/CTEs, Probability &amp; Pandas EDA</div></div></div>
          <div class="action-card"><div><strong>Month 2: ML &amp; Analytical SQL</strong><div class="muted">Window Functions, ML 30 Topics, PyTorch Training Loops &amp; Diagnostics</div></div></div>
          <div class="action-card"><div><strong>Month 3: GenAI, RAG &amp; MLOps</strong><div class="muted">Transformers, RAG, LoRA, FastAPI/Docker, ML System Design &amp; Mocks</div></div></div>
          <div class="action-card"><div><strong>Month 4: Flagship Builds &amp; Kaggle</strong><div class="muted">Fraud, RecSys, RAG Assistant, AI SQL Assistant &amp; Kaggle Competitions</div></div></div>
          <div class="action-card"><div><strong>Month 5: Data Eng, Research &amp; Product</strong><div class="muted">PySpark/Lakehouse, Causal Inference, Product RCA &amp; Hard LeetCode/CF</div></div></div>
          <div class="action-card"><div><strong>Month 6: Interview Sprints &amp; Offers</strong><div class="muted">14-Round Mock Loops, Project Defence &amp; Target Role Applications</div></div></div>
        </div>
      </article>
    </section>

    <section class="card" id="reminders-section">
      <div class="card-header">
        <div>
          <h2>🔔 Reminder &amp; Notification Centre</h2>
          <p class="muted">Custom &amp; recurring reminders · Browser notifications (with permission) + Google Calendar export</p>
        </div>
        <div class="day-nav-btns">
          <button id="req-notif-perm-btn" class="btn btn-secondary btn-sm" type="button">
            Browser Permission: ${typeof Notification !== "undefined" ? Notification.permission : "unsupported"}
          </button>
          <button id="check-due-notifs-btn" class="btn btn-secondary btn-sm" type="button">Test Due Alert</button>
        </div>
      </div>

      <div id="notif-status-msg" class="muted"></div>

      <div class="reminder-form">
        <input id="rem-title" type="text" placeholder="Reminder title (e.g. Revise Hypothesis Testing)" />
        <select id="rem-cat">
          ${REMINDER_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("")}
        </select>
        <input id="rem-due" type="datetime-local" value="${today}T19:00" />
        <select id="rem-rec">
          <option value="none">One-time</option>
          <option value="daily">Recurring Daily</option>
          <option value="weekly">Recurring Weekly</option>
        </select>
        <button id="add-rem-btn" class="btn btn-primary btn-sm" type="button">+ Add Reminder</button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><span class="kpi-label">Overdue</span><strong class="kpi-val">${overdue.length}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Today's Pending</span><strong class="kpi-val">${todayPending.length}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Upcoming 7 Days</span><strong class="kpi-val">${upcoming7.length}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Total Active</span><strong class="kpi-val">${reminders.filter((r) => !r.completed).length}</strong></div>
      </div>

      <div id="reminders-list" class="reminders-list">
        ${
          reminders.length === 0
            ? `<p class="muted">No reminders yet.</p>`
            : reminders
                .map((r) => {
                  const isOverdue = !r.completed && r.due_at && r.due_at.slice(0, 10) < today;
                  return `
                  <div class="reminder-row${r.completed ? " done" : ""}${isOverdue ? " overdue" : ""}">
                    <div>
                      <strong>${escapeHtml(r.title)}</strong>
                      <div class="muted">
                        ${escapeHtml(r.category)} · Due: ${escapeHtml((r.due_at || "").replace("T", " "))}
                        ${r.recurring !== "none" ? ` · ↻ ${escapeHtml(r.recurring)}` : ""}
                        ${r.notified_at ? ` · Notified: ${escapeHtml(r.notified_at.slice(0, 16))}` : ""}
                      </div>
                    </div>
                    <div class="day-nav-btns">
                      <a class="chip-link" href="${escapeHtml(buildGoogleCalendarUrl(r.title, r.due_at, r.category))}" target="_blank" rel="noopener noreferrer">GCal ↗</a>
                      <button type="button" class="btn btn-secondary btn-xs rem-complete-btn" data-id="${escapeHtml(r.id)}">${r.completed ? "Undo" : "✓ Done"}</button>
                      <button type="button" class="btn btn-secondary btn-xs rem-snooze-btn" data-id="${escapeHtml(r.id)}">Snooze +1d</button>
                      <button type="button" class="btn btn-secondary btn-xs rem-del-btn" data-id="${escapeHtml(r.id)}">Cancel</button>
                    </div>
                  </div>`;
                })
                .join("")
        }
      </div>
    </section>
  `;

  document.getElementById("save-weekly-plan-btn")?.addEventListener("click", () => {
    state.planner.weekly_target_hours = Number(document.getElementById("weekly-target-input").value || 25);
    root.querySelectorAll(".daily-budget-input").forEach((inp) => {
      state.planner.daily_hours[inp.getAttribute("data-day")] = Number(inp.value || 0);
    });
    saveState(state);
    onStateChange();
  });

  root.querySelectorAll(".log-session-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.getAttribute("data-subj");
      const tid = btn.getAttribute("data-top");
      const mins = Number(btn.getAttribute("data-mins") || 45);
      if (tid && state.topics[tid]) {
        state.topics[tid].actual_hours = Number(
          (Number(state.topics[tid].actual_hours || 0) + mins / 60).toFixed(2)
        );
        state.topics[tid].last_studied = today;
        if (state.topics[tid].status === "NOT STARTED") state.topics[tid].status = "LEARNING";
      }
      state.studyLogs.push({
        id: `log-${Date.now()}`,
        date: today,
        subject_id: sid,
        topic_id: tid,
        minutes: mins,
        note: "Planner session completed",
      });
      saveState(state);
      onStateChange();
    });
  });

  document.getElementById("req-notif-perm-btn")?.addEventListener("click", async () => {
    const statusEl = document.getElementById("notif-status-msg");
    if (typeof Notification === "undefined") {
      statusEl.textContent = "Browser Notification API is not supported in this browser.";
      return;
    }
    const perm = await Notification.requestPermission();
    statusEl.textContent = `Notification permission status: ${perm}.`;
    document.getElementById("req-notif-perm-btn").textContent = `Browser Permission: ${perm}`;
  });

  document.getElementById("check-due-notifs-btn")?.addEventListener("click", () => {
    const statusEl = document.getElementById("notif-status-msg");
    if (typeof Notification === "undefined" || Notification.permission !== "granted") {
      statusEl.textContent = "Notification not sent: grant browser notification permission first.";
      return;
    }
    const pending = (state.reminders || []).filter((r) => !r.completed && r.due_at.slice(0, 10) <= today);
    const title = pending[0]?.title || "Study Reminder: Keep your daily target on track!";
    new Notification("Learning Command Centre", { body: title });
    if (pending[0]) {
      pending[0].notified_at = new Date().toISOString();
      saveState(state);
    }
    statusEl.textContent = `Browser notification dispatched for: "${title}".`;
  });

  document.getElementById("add-rem-btn")?.addEventListener("click", () => {
    const title = document.getElementById("rem-title").value.trim();
    if (!title) return;
    state.reminders.unshift({
      id: `rem-${Date.now()}`,
      title,
      category: document.getElementById("rem-cat").value,
      due_at: document.getElementById("rem-due").value || `${today}T19:00`,
      recurring: document.getElementById("rem-rec").value,
      completed: false,
      snoozed_until: "",
      notified_at: "",
    });
    saveState(state);
    onStateChange();
  });

  root.querySelectorAll(".rem-complete-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rem = state.reminders.find((r) => r.id === btn.getAttribute("data-id"));
      if (!rem) return;
      if (!rem.completed && rem.recurring !== "none") {
        const delta = rem.recurring === "daily" ? 1 : 7;
        const datePart = (rem.due_at || today).slice(0, 10);
        const timePart = (rem.due_at || `${today}T19:00`).slice(10) || "T19:00";
        rem.due_at = `${addDaysIso(datePart, delta)}${timePart}`;
      } else {
        rem.completed = !rem.completed;
      }
      saveState(state);
      onStateChange();
    });
  });

  root.querySelectorAll(".rem-snooze-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rem = state.reminders.find((r) => r.id === btn.getAttribute("data-id"));
      if (!rem) return;
      const datePart = (rem.due_at || today).slice(0, 10);
      const timePart = (rem.due_at || `${today}T19:00`).slice(10) || "T19:00";
      rem.due_at = `${addDaysIso(datePart, 1)}${timePart}`;
      rem.snoozed_until = rem.due_at;
      saveState(state);
      onStateChange();
    });
  });

  root.querySelectorAll(".rem-del-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.reminders = state.reminders.filter((r) => r.id !== btn.getAttribute("data-id"));
      saveState(state);
      onStateChange();
    });
  });
}
