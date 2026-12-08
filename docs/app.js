import { computePracticeStreak } from "./js/engine.js";
import { ensureGenAIMasteryState } from "./js/genai_engine.js";
import { loadState } from "./js/store.js";
import { bindTimerTicker } from "./js/timer.js";
import { renderOverviewView } from "./js/views_overview.js";
import { renderSubjectView } from "./js/views_subjects.js";
import { renderGenAIMasteryView } from "./js/views_genai.js";
import { renderRevisionCentreView } from "./js/views_revision.js";
import { renderQuestionBankView } from "./js/views_qbank.js";
import { renderProjectsView } from "./js/views_projects.js";
import { renderInterviewsView } from "./js/views_interviews.js";
import { renderAnalyticsAndBackupView, renderNotesLibraryView } from "./js/views_notes_analytics.js";

const PLATFORM_META = {
  leetcode: {
    name: "LeetCode",
    handle: "Quantumluna",
    profileUrl: "https://leetcode.com/u/Quantumluna/",
    practiceUrl: "https://leetcode.com/problemset/",
    contestsUrl: "https://leetcode.com/contest/",
  },
  codeforces: {
    name: "Codeforces",
    handle: "Quantumluna",
    profileUrl: "https://codeforces.com/profile/Quantumluna",
    practiceUrl: "https://codeforces.com/problemset",
    contestsUrl: "https://codeforces.com/contests",
  },
  atcoder: {
    name: "AtCoder",
    handle: "Quantumluna",
    profileUrl: "https://atcoder.jp/users/Quantumluna",
    practiceUrl: "https://kenkoooo.com/atcoder/#/table/Quantumluna",
    contestsUrl: "https://atcoder.jp/contests/",
  },
  codechef: {
    name: "CodeChef",
    handle: "savvy_craft_77",
    profileUrl: "https://www.codechef.com/users/savvy_craft_77",
    practiceUrl: "https://www.codechef.com/practice",
    contestsUrl: "https://www.codechef.com/contests",
  },
  geeksforgeeks: {
    name: "GeeksforGeeks",
    handle: "2026dsx4sf",
    profileUrl: "https://www.geeksforgeeks.org/user/2026dsx4sf/",
    practiceUrl: "https://www.geeksforgeeks.org/problem-of-the-day",
    contestsUrl: "https://www.geeksforgeeks.org/events",
  },
};

const DAILY_TASKS = [
  { id: "lc-daily", label: "LeetCode Daily Challenge", url: "https://leetcode.com/problemset/" },
  { id: "gfg-potd", label: "GeeksforGeeks POTD", url: "https://www.geeksforgeeks.org/problem-of-the-day" },
  { id: "cf-solve", label: "Codeforces 1–2 rated problems", url: "https://codeforces.com/problemset" },
  { id: "ac-abc", label: "AtCoder ABC task / upsolve", url: "https://kenkoooo.com/atcoder/#/table/Quantumluna" },
  { id: "cc-prac", label: "CodeChef practice problem", url: "https://www.codechef.com/practice" },
  { id: "sqlbolt", label: "SQLBolt interactive SQL lesson", url: "https://sqlbolt.com/" },
  { id: "w3schools", label: "W3Schools SQL / DSA exercise", url: "https://www.w3schools.com/sql/" },
  { id: "kaggle-unstop", label: "Kaggle / Unstop hackathon check", url: "https://www.kaggle.com/competitions" },
];

const CHECKLIST_STORAGE_KEY = "cp_hub_checklist_v1";
const THEME_STORAGE_KEY = "cp_hub_theme_v1";
const ROADMAP_DAYS_KEY = "cp_hub_roadmap_days_v1";
const QBANK_MASTERED_KEY = "cp_hub_qbank_mastered_v1";
const ACTIVE_DAY_KEY = "cp_hub_active_day_v1";

let allSubmissions = [];
let platformData = {};
let roadmapData = null;
let activeDayNumber = Number(localStorage.getItem(ACTIVE_DAY_KEY) || "1") || 1;
let activeTrackFilter = "All";

function todayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function loadChecklistState() {
  try {
    return JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveChecklistState(state) {
  localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state));
}

function computeStreak(state) {
  let streak = 0;
  const cursor = new Date();
  while (true) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    const d = String(cursor.getDate()).padStart(2, "0");
    const key = `${y}-${m}-${d}`;
    const doneList = state[key] || [];
    if (doneList.length > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function renderChecklist() {
  const listEl = document.getElementById("daily-checklist");
  const dateLabel = document.getElementById("today-date-label");
  const fillEl = document.getElementById("daily-progress-fill");
  const textEl = document.getElementById("daily-progress-text");
  const streakEl = document.getElementById("streak-count");

  const key = todayKey();
  dateLabel.textContent = `Checklist for ${key}`;

  const state = loadChecklistState();
  const completed = new Set(state[key] || []);

  listEl.innerHTML = "";
  for (const task of DAILY_TASKS) {
    const li = document.createElement("li");
    li.className = `checklist-item${completed.has(task.id) ? " done" : ""}`;

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = completed.has(task.id);
    checkbox.addEventListener("change", () => {
      const next = loadChecklistState();
      const set = new Set(next[key] || []);
      if (checkbox.checked) {
        set.add(task.id);
      } else {
        set.delete(task.id);
      }
      next[key] = [...set];
      saveChecklistState(next);
      renderChecklist();
    });

    const text = document.createElement("span");
    text.textContent = task.label;
    label.append(checkbox, text);

    const openLink = document.createElement("a");
    openLink.href = task.url;
    openLink.target = "_blank";
    openLink.rel = "noopener noreferrer";
    openLink.textContent = "Solve ↗";

    li.append(label, openLink);
    listEl.appendChild(li);
  }

  const pct = Math.round((completed.size / DAILY_TASKS.length) * 100);
  fillEl.style.width = `${pct}%`;
  textEl.textContent = `${completed.size} / ${DAILY_TASKS.length} done`;
  streakEl.textContent = String(computeStreak(state));
}

function renderPlatforms() {
  const grid = document.getElementById("platforms-grid");
  const totalEl = document.getElementById("total-solved-count");
  grid.innerHTML = "";

  let totalSolved = 0;

  for (const [key, meta] of Object.entries(PLATFORM_META)) {
    const info = platformData[key] || {};
    const solved = typeof info.solved_count === "number" ? info.solved_count : null;
    if (solved !== null) totalSolved += solved;

    const card = document.createElement("article");
    card.className = "card platform-card";

    const statusOk = info.status === "ok" || !info.status;
    card.innerHTML = `
      <div class="platform-top">
        <div>
          <div class="platform-name">${meta.name}</div>
          <div class="muted">@${info.handle || meta.handle}</div>
        </div>
        <span class="status-dot ${statusOk ? "ok" : "warn"}">
          ${statusOk ? "● Linked" : "● Pending"}
        </span>
      </div>
      <div class="platform-metrics">
        <div class="metric-box">
          <span class="metric-label">Solved</span>
          <span class="metric-value">${solved !== null ? solved : "—"}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Rating / Extra</span>
          <span class="metric-value">${escapeHtml(info.rating && info.rating !== "-" ? info.rating : (info.extra || "—"))}</span>
        </div>
      </div>
      <div class="platform-links">
        <a class="chip-link" href="${info.profile_url || meta.profileUrl}" target="_blank" rel="noopener noreferrer">Profile ↗</a>
        <a class="chip-link" href="${meta.practiceUrl}" target="_blank" rel="noopener noreferrer">Practice ↗</a>
        <a class="chip-link" href="${meta.contestsUrl}" target="_blank" rel="noopener noreferrer">Contests ↗</a>
        <a class="chip-link" href="https://github.com/ratna1502/dsa-cp-solutions/tree/main/solutions/${key}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    `;
    grid.appendChild(card);
  }

  totalEl.textContent = String(totalSolved);
}

function renderSubmissions() {
  const tbody = document.getElementById("submissions-tbody");
  const filter = document.getElementById("platform-filter").value;
  const query = document.getElementById("search-input").value.trim().toLowerCase();

  const filtered = allSubmissions.filter((sub) => {
    if (filter !== "all" && sub.platform !== filter) return false;
    if (!query) return true;
    const haystack = `${sub.title || ""} ${sub.problem_id || ""} ${(sub.tags || []).join(" ")}`.toLowerCase();
    return haystack.includes(query);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-cell">
          No synced submissions match yet. Solve a problem using the launchpad above and run Sync Action!
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = "";
  for (const sub of filtered.slice(0, 50)) {
    const tr = document.createElement("tr");
    const dateStr = sub.timestamp
      ? new Date(sub.timestamp * 1000).toISOString().slice(0, 10)
      : "—";
    const platformName = PLATFORM_META[sub.platform]?.name || sub.platform;
    tr.innerHTML = `
      <td>${dateStr}</td>
      <td>${escapeHtml(platformName)}</td>
      <td><a href="${escapeHtml(sub.url || "#")}" target="_blank" rel="noopener noreferrer">${escapeHtml(sub.title || sub.problem_id)}</a></td>
      <td>${escapeHtml(sub.language || "—")}</td>
      <td>${escapeHtml(sub.difficulty || "—")}</td>
    `;
    tbody.appendChild(tr);
  }
}

async function loadSyncedData() {
  const pill = document.getElementById("last-synced");
  try {
    const resp = await fetch("./data/submissions.json", { cache: "no-store" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    platformData = data.platforms || {};
    allSubmissions = data.submissions || [];
    pill.textContent = data.updated_at ? `Synced: ${data.updated_at}` : "Synced";
  } catch {
    pill.textContent = "Offline / local preview";
  }
  renderPlatforms();
  renderSubmissions();
}

async function loadUpcomingContests() {
  const container = document.getElementById("contests-list");
  try {
    const resp = await fetch("https://codeforces.com/api/contest.list?gym=false");
    const json = await resp.json();
    if (json.status !== "OK") throw new Error("Codeforces API error");

    const upcoming = json.result
      .filter((c) => c.phase === "BEFORE")
      .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds)
      .slice(0, 5);

    if (upcoming.length === 0) {
      container.innerHTML = `<p class="muted">No upcoming Codeforces rounds listed right now.</p>`;
      return;
    }

    container.innerHTML = "";
    for (const contest of upcoming) {
      const start = new Date(contest.startTimeSeconds * 1000);
      const item = document.createElement("div");
      item.className = "contest-item";
      item.innerHTML = `
        <a href="https://codeforces.com/contests/${contest.id}" target="_blank" rel="noopener noreferrer">
          ${escapeHtml(contest.name)} ↗
        </a>
        <div class="contest-meta">${start.toLocaleString()} · ${Math.round(contest.durationSeconds / 60)} min</div>
      `;
      container.appendChild(item);
    }
  } catch {
    container.innerHTML = `<p class="muted">Could not fetch live Codeforces schedule. Use the contest portal links below.</p>`;
  }
}

async function refreshLivePublicStats() {
  const btn = document.getElementById("live-refresh-btn");
  btn.disabled = true;
  btn.textContent = "Refreshing…";

  try {
    const [cfInfoResp, cfStatusResp, acResp] = await Promise.allSettled([
      fetch("https://codeforces.com/api/user.info?handles=Quantumluna").then((r) => r.json()),
      fetch("https://codeforces.com/api/user.status?handle=Quantumluna").then((r) => r.json()),
      fetch("https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=Quantumluna&from_second=0").then((r) => r.json()),
    ]);

    if (cfStatusResp.status === "fulfilled" && cfStatusResp.value.status === "OK") {
      const solvedSet = new Set();
      for (const s of cfStatusResp.value.result || []) {
        if (s.verdict === "OK" && s.problem) {
          solvedSet.add(`${s.problem.contestId}${s.problem.index}`);
        }
      }
      const userInfo = cfInfoResp.status === "fulfilled" ? (cfInfoResp.value.result || [])[0] : null;
      platformData.codeforces = {
        ...(platformData.codeforces || {}),
        solved_count: solvedSet.size,
        rating: userInfo && userInfo.rating != null ? String(userInfo.rating) : "Unrated",
        status: "ok",
      };
    }

    if (acResp.status === "fulfilled" && Array.isArray(acResp.value)) {
      const acSet = new Set();
      for (const s of acResp.value) {
        if (s.result === "AC") acSet.add(s.problem_id);
      }
      platformData.atcoder = {
        ...(platformData.atcoder || {}),
        solved_count: acSet.size,
        status: "ok",
      };
    }

    renderPlatforms();
    document.getElementById("last-synced").textContent = "Live browser check complete";
  } finally {
    btn.disabled = false;
    btn.textContent = "↻ Live Refresh";
  }
}

function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY) || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  const btn = document.getElementById("theme-toggle");
  btn.textContent = saved === "light" ? "🌙" : "☀";
  btn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
    btn.textContent = next === "light" ? "🌙" : "☀";
  });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function loadIdSet(storageKey) {
  try {
    return new Set(JSON.parse(localStorage.getItem(storageKey) || "[]"));
  } catch {
    return new Set();
  }
}

function saveIdSet(storageKey, set) {
  localStorage.setItem(storageKey, JSON.stringify([...set]));
}

function findDayContext(dayNum) {
  if (!roadmapData || !Array.isArray(roadmapData.weeks)) return null;
  for (const week of roadmapData.weeks) {
    for (const day of week.days || []) {
      if (day.day === dayNum) {
        return { week, day };
      }
    }
  }
  const firstWeek = roadmapData.weeks[0];
  if (!firstWeek || !(firstWeek.days || []).length) return null;
  return { week: firstWeek, day: firstWeek.days[0] };
}

function setActiveDay(dayNum) {
  const total = roadmapData?.duration_days || 84;
  activeDayNumber = Math.max(1, Math.min(total, dayNum));
  localStorage.setItem(ACTIVE_DAY_KEY, String(activeDayNumber));
  renderRoadmap();
}

function renderRoadmap() {
  if (!roadmapData) return;
  const ctx = findDayContext(activeDayNumber);
  if (!ctx) return;

  const completedDays = loadIdSet(ROADMAP_DAYS_KEY);
  const totalDays = roadmapData.duration_days || 84;
  const pct = Math.round((completedDays.size / totalDays) * 100);
  document.getElementById("roadmap-progress-fill").style.width = `${pct}%`;
  document.getElementById("roadmap-progress-text").innerHTML =
    `<strong>${completedDays.size}</strong> / ${totalDays} days done`;

  // Month tabs
  const monthTabs = document.getElementById("month-tabs");
  monthTabs.innerHTML = "";
  for (const month of roadmapData.months || []) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill-tab${ctx.week.month === month.month ? " active" : ""}`;
    btn.textContent = month.name;
    btn.addEventListener("click", () => {
      const firstWeekNum = (month.weeks || [1])[0];
      const targetWeek = roadmapData.weeks.find((w) => w.week === firstWeekNum);
      if (targetWeek && targetWeek.days.length) {
        setActiveDay(targetWeek.days[0].day);
      }
    });
    monthTabs.appendChild(btn);
  }

  // Week tabs for active month
  const weekTabs = document.getElementById("week-tabs");
  weekTabs.innerHTML = "";
  for (const week of roadmapData.weeks || []) {
    if (week.month !== ctx.week.month) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill-tab${week.week === ctx.week.week ? " active" : ""}`;
    btn.textContent = `Week ${week.week}: ${week.theme}`;
    btn.addEventListener("click", () => {
      if (week.days.length) setActiveDay(week.days[0].day);
    });
    weekTabs.appendChild(btn);
  }

  // Active Day Focus Card
  const isDone = completedDays.has(ctx.day.day);
  const activeCard = document.getElementById("active-day-card");
  activeCard.innerHTML = `
    <div class="active-day-head">
      <div>
        <strong>Day ${ctx.day.day} of ${totalDays}</strong>
        <span class="muted"> · Week ${ctx.week.week}: ${escapeHtml(ctx.week.theme)}</span>
      </div>
      <div class="day-nav-btns">
        <button id="prev-day-btn" class="btn btn-secondary" type="button" ${ctx.day.day <= 1 ? "disabled" : ""}>← Prev</button>
        <button id="next-day-btn" class="btn btn-secondary" type="button" ${ctx.day.day >= totalDays ? "disabled" : ""}>Next →</button>
        <button id="toggle-day-done-btn" class="btn ${isDone ? "btn-secondary" : "btn-primary"}" type="button">
          ${isDone ? "✓ Completed" : "Mark Day Complete"}
        </button>
      </div>
    </div>
    <div class="day-tracks-grid">
      <div class="day-track-box">
        <span class="day-track-label">Python &amp; DSA</span>
        <div class="day-track-text">${escapeHtml(ctx.day.python_dsa)}</div>
        <a class="day-track-link" href="${escapeHtml(ctx.day.url)}" target="_blank" rel="noopener noreferrer">Open Practice ↗</a>
      </div>
      <div class="day-track-box">
        <span class="day-track-label">SQL Mastery</span>
        <div class="day-track-text">${escapeHtml(ctx.day.sql)}</div>
        <a class="day-track-link" href="${escapeHtml(ctx.day.sql_url)}" target="_blank" rel="noopener noreferrer">Practice SQL ↗</a>
      </div>
      <div class="day-track-box">
        <span class="day-track-label">AI / Data Science</span>
        <div class="day-track-text">${escapeHtml(ctx.day.ai_ds)}</div>
        <span class="muted">Focus concepts &amp; implementation</span>
      </div>
    </div>
  `;

  document.getElementById("prev-day-btn")?.addEventListener("click", () => setActiveDay(ctx.day.day - 1));
  document.getElementById("next-day-btn")?.addEventListener("click", () => setActiveDay(ctx.day.day + 1));
  document.getElementById("toggle-day-done-btn")?.addEventListener("click", () => {
    const next = loadIdSet(ROADMAP_DAYS_KEY);
    if (next.has(ctx.day.day)) {
      next.delete(ctx.day.day);
    } else {
      next.add(ctx.day.day);
    }
    saveIdSet(ROADMAP_DAYS_KEY, next);
    renderRoadmap();
  });

  // 7-day grid for active week
  const weekGrid = document.getElementById("week-days-grid");
  weekGrid.innerHTML = "";
  for (const day of ctx.week.days || []) {
    const done = completedDays.has(day.day);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `day-mini-card${day.day === ctx.day.day ? " active" : ""}${done ? " completed" : ""}`;
    btn.innerHTML = `
      <div class="day-mini-top">
        <span>Day ${day.day}</span>
        <span>${done ? "✅" : "○"}</span>
      </div>
      <div class="day-mini-title">${escapeHtml(day.python_dsa)}</div>
    `;
    btn.addEventListener("click", () => setActiveDay(day.day));
    weekGrid.appendChild(btn);
  }
}

function renderQuestionBank() {
  if (!roadmapData) return;
  const questions = roadmapData.questions || [];
  const mastered = loadIdSet(QBANK_MASTERED_KEY);

  document.getElementById("mastery-counter").innerHTML =
    `<strong>${mastered.size}</strong> / ${questions.length} mastered`;

  const tracks = ["All", ...new Set(questions.map((q) => q.track))];
  const trackTabs = document.getElementById("qbank-track-tabs");
  trackTabs.innerHTML = "";
  for (const track of tracks) {
    const count = track === "All" ? questions.length : questions.filter((q) => q.track === track).length;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill-tab${activeTrackFilter === track ? " active" : ""}`;
    btn.textContent = `${track} (${count})`;
    btn.addEventListener("click", () => {
      activeTrackFilter = track;
      renderQuestionBank();
    });
    trackTabs.appendChild(btn);
  }

  const search = (document.getElementById("qbank-search").value || "").trim().toLowerCase();
  const statusFilter = document.getElementById("qbank-status-filter").value;

  const filtered = questions.filter((q) => {
    if (activeTrackFilter !== "All" && q.track !== activeTrackFilter) return false;
    const isMastered = mastered.has(q.id);
    if (statusFilter === "done" && !isMastered) return false;
    if (statusFilter === "todo" && isMastered) return false;
    if (!search) return true;
    const hay = `${q.title} ${q.hint} ${q.track} ${q.source}`.toLowerCase();
    return hay.includes(search);
  });

  const listEl = document.getElementById("qbank-list");
  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="muted">No questions match this filter.</p>`;
    return;
  }

  listEl.innerHTML = "";
  for (const q of filtered) {
    const isMastered = mastered.has(q.id);
    const diffClass = `diff-${String(q.difficulty || "medium").toLowerCase()}`;
    const card = document.createElement("article");
    card.className = `qbank-card${isMastered ? " mastered" : ""}`;

    card.innerHTML = `
      <div class="qbank-top">
        <label class="qbank-check-label">
          <input type="checkbox" ${isMastered ? "checked" : ""} />
          <span class="qbank-title">${escapeHtml(q.title)}</span>
        </label>
      </div>
      <div class="qbank-badges">
        <span class="badge-pill">${escapeHtml(q.track)}</span>
        <span class="badge-pill ${diffClass}">${escapeHtml(q.difficulty)}</span>
        <span class="badge-pill">${escapeHtml(q.source)}</span>
      </div>
      <p class="qbank-hint">💡 ${escapeHtml(q.hint)}</p>
      <div class="qbank-foot">
        <span class="muted">${isMastered ? "Mastered" : "Pending practice"}</span>
        <a class="day-track-link" href="${escapeHtml(q.url)}" target="_blank" rel="noopener noreferrer">Solve / Study ↗</a>
      </div>
    `;

    card.querySelector("input[type='checkbox']").addEventListener("change", (ev) => {
      const next = loadIdSet(QBANK_MASTERED_KEY);
      if (ev.target.checked) {
        next.add(q.id);
      } else {
        next.delete(q.id);
      }
      saveIdSet(QBANK_MASTERED_KEY, next);
      renderQuestionBank();
    });

    listEl.appendChild(card);
  }
}

async function loadRoadmap() {
  try {
    const resp = await fetch("./data/roadmap.json", { cache: "no-store" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    roadmapData = await resp.json();
    renderRoadmap();
    renderQuestionBank();
  } catch {
    document.getElementById("active-day-card").innerHTML =
      `<p class="muted">Could not load roadmap data.</p>`;
  }
}

let curriculumData = null;
let genaiMasteryData = null;
let commandState = null;
let currentViewKey = "overview";
let currentViewParams = {};
let refreshTimerBanner = () => {};

const NAV_GROUPS = [
  {
    title: "LUNA's Centre",
    items: [
      { id: "overview", label: "Overview" },
      { id: "cp-hub", label: "CP & DSA Practice" },
    ],
  },
  {
    title: "Sequential Subjects",
    items: [
      { id: "subject:python", label: "Python" },
      { id: "subject:dsa", label: "DSA" },
      { id: "subject:sql", label: "SQL" },
      { id: "subject:linear_algebra", label: "Linear Algebra" },
      { id: "subject:calculus", label: "Calculus" },
      { id: "subject:probability", label: "Probability" },
      { id: "subject:statistics", label: "Statistics" },
      { id: "subject:data_analysis", label: "Data Analysis" },
      { id: "subject:ml", label: "Machine Learning" },
      { id: "subject:dl", label: "Deep Learning" },
      { id: "subject:genai", label: "Generative AI" },
      { id: "subject:llm_eng", label: "LLM Engineering" },
      { id: "subject:prod_ml", label: "Production ML" },
      { id: "subject:mlops", label: "MLOps" },
      { id: "subject:data_eng", label: "Data Engineering" },
      { id: "subject:ml_sys", label: "ML System Design" },
      { id: "subject:research", label: "Research" },
      { id: "subject:product", label: "Product Analytics" },
    ],
  },
  {
    title: "Practice, Notes & Revision",
    items: [
      { id: "qbank", label: "Question Bank" },
      { id: "revision", label: "Revision Centre" },
      { id: "notes", label: "Notes & Resources" },
      { id: "interviews", label: "Technical Interviews" },
      { id: "projects", label: "Projects" },
      { id: "analytics", label: "Summary & Backup" },
    ],
  },
];

function closeMobileSidebar() {
  document.getElementById("app-sidebar")?.classList.remove("open");
  const bd = document.getElementById("sidebar-backdrop");
  if (bd) bd.hidden = true;
}

function renderSidebarNav() {
  const nav = document.getElementById("sidebar-nav");
  if (!nav) return;
  nav.innerHTML = "";
  for (const grp of NAV_GROUPS) {
    const heading = document.createElement("div");
    heading.className = "sidebar-group-title";
    heading.textContent = grp.title;
    nav.appendChild(heading);

    for (const item of grp.items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nav-item${currentViewKey === item.id ? " active" : ""}`;
      btn.textContent = item.label;
      btn.addEventListener("click", () => {
        navigateTo(item.id);
        closeMobileSidebar();
      });
      nav.appendChild(btn);
    }
  }
}

function updateGlobalStreakPill() {
  const pill = document.getElementById("global-streak-pill");
  if (!pill || !commandState) return;
  const { streak, practicedToday } = computePracticeStreak(commandState);
  pill.textContent = `🔥 ${streak}d streak · ${practicedToday} today`;
}

function renderActiveCommandView() {
  if (!curriculumData || !commandState) return;
  const cpHubEl = document.getElementById("view-cp-hub");
  const dynEl = document.getElementById("view-dynamic");

  renderSidebarNav();
  refreshTimerBanner();
  updateGlobalStreakPill();

  if (currentViewKey === "cp-hub") {
    cpHubEl.hidden = false;
    dynEl.hidden = true;
    return;
  }

  cpHubEl.hidden = true;
  dynEl.hidden = false;

  const sharedCtx = {
    curriculum: curriculumData,
    state: commandState,
    submissions: allSubmissions,
    roadmapQuestions: roadmapData?.questions || [],
    onNavigate: navigateTo,
    onStateChange: () => {
      refreshTimerBanner();
      renderActiveCommandView();
    },
  };

  if (currentViewKey === "overview") {
    renderOverviewView(dynEl, sharedCtx);
  } else if (currentViewKey === "subject:genai") {
    renderGenAIMasteryView(dynEl, { ...sharedCtx, genaiData: genaiMasteryData });
  } else if (currentViewKey.startsWith("subject:")) {
    renderSubjectView(dynEl, { ...sharedCtx, subjectId: currentViewKey.split(":")[1], params: currentViewParams });
  } else if (currentViewKey === "revision") {
    renderRevisionCentreView(dynEl, sharedCtx);
  } else if (currentViewKey === "qbank") {
    renderQuestionBankView(dynEl, { ...sharedCtx, initialFilter: currentViewParams });
  } else if (currentViewKey === "projects") {
    renderProjectsView(dynEl, sharedCtx);
  } else if (currentViewKey === "interviews") {
    renderInterviewsView(dynEl, sharedCtx);
  } else if (currentViewKey === "notes") {
    renderNotesLibraryView(dynEl, sharedCtx);
  } else if (currentViewKey === "analytics") {
    renderAnalyticsAndBackupView(dynEl, {
      ...sharedCtx,
      onStateReload: (reloaded) => {
        commandState = reloaded;
        refreshTimerBanner = bindTimerTicker(commandState, curriculumData, () => renderActiveCommandView());
        renderActiveCommandView();
      },
    });
  } else {
    renderOverviewView(dynEl, sharedCtx);
  }
}

function navigateTo(viewKey, params = {}) {
  currentViewKey = viewKey || "overview";
  currentViewParams = params || {};
  if (window.location.hash !== `#${currentViewKey}`) {
    window.history.replaceState(null, "", `#${currentViewKey}`);
  }
  renderActiveCommandView();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function initCommandCentre() {
  try {
    const [currResp, gmResp] = await Promise.all([
      fetch("./data/curriculum.json", { cache: "no-store" }),
      fetch("./data/genai_mastery.json", { cache: "no-store" }),
    ]);
    if (!currResp.ok) throw new Error(`HTTP ${currResp.status}`);
    curriculumData = await currResp.json();
    genaiMasteryData = gmResp.ok ? await gmResp.json() : null;
    commandState = loadState(curriculumData);
    if (genaiMasteryData) {
      ensureGenAIMasteryState(commandState, genaiMasteryData);
    }
    refreshTimerBanner = bindTimerTicker(commandState, curriculumData, () => renderActiveCommandView());

    const hashView = window.location.hash.replace(/^#/, "").trim();
    if (hashView) currentViewKey = hashView;
    renderActiveCommandView();
  } catch (err) {
    document.getElementById("view-dynamic").innerHTML =
      `<section class="card"><p class="muted">Could not load curriculum data: ${escapeHtml(err.message)}</p></section>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  renderChecklist();
  loadSyncedData().then(() => {
    if (currentViewKey === "overview" || currentViewKey === "analytics") {
      renderActiveCommandView();
    }
  });
  loadUpcomingContests();
  loadRoadmap().then(() => {
    if (currentViewKey === "qbank") renderActiveCommandView();
  });
  initCommandCentre();

  document.getElementById("platform-filter").addEventListener("change", renderSubmissions);
  document.getElementById("search-input").addEventListener("input", renderSubmissions);
  document.getElementById("qbank-search").addEventListener("input", renderQuestionBank);
  document.getElementById("qbank-status-filter").addEventListener("change", renderQuestionBank);
  document.getElementById("live-refresh-btn").addEventListener("click", refreshLivePublicStats);
  document.getElementById("quick-cp-hub-btn")?.addEventListener("click", () => navigateTo("cp-hub"));

  document.getElementById("sidebar-toggle-btn")?.addEventListener("click", () => {
    document.getElementById("app-sidebar")?.classList.toggle("open");
    const bd = document.getElementById("sidebar-backdrop");
    if (bd) bd.hidden = !document.getElementById("app-sidebar")?.classList.contains("open");
  });
  document.getElementById("sidebar-backdrop")?.addEventListener("click", closeMobileSidebar);
  window.addEventListener("luna:streak-updated", updateGlobalStreakPill);
  window.addEventListener("hashchange", () => {
    const hv = window.location.hash.replace(/^#/, "").trim();
    if (hv && hv !== currentViewKey) {
      currentViewKey = hv;
      renderActiveCommandView();
    }
  });
});
