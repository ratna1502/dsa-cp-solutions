/**
 * Unified local persistence, backup/restore, and optional user-supplied Supabase REST sync.
 * No API keys or database secrets are ever stored in source code.
 */

export const STORAGE_KEY = "cp_cmd_centre_v1";
export const SUPABASE_CFG_KEY = "cp_cmd_supabase_v1";

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr, days) {
  const base = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  base.setDate(base.getDate() + Number(days || 0));
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function validateHttpUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { valid: false, error: "URL cannot be empty." };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "URL must start with http:// or https://." };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: "Please enter a valid URL (e.g. https://docs.google.com/...)." };
  }
}

export function emptyNoteBlock() {
  return {
    body: "",
    formulas: "",
    code: "",
    summary: "",
    interview_qs: "",
    favorite: false,
  };
}

export function defaultTopicState(topicMeta) {
  return {
    status: "NOT STARTED",
    planned_hours: Number(topicMeta?.planned_hours || 2),
    actual_hours: 0,
    start_date: "",
    target_date: "",
    completion_pct: 0,
    questions_attempted: 0,
    questions_solved: 0,
    assessment_passed: false,
    confidence: 3,
    last_studied: "",
    next_revision: "",
    revision_stage: 0,
    revision_history: [],
    notes: emptyNoteBlock(),
    links: [],
  };
}

export function createInitialState(curriculum) {
  const subjectSettings = {};
  const topics = {};
  const subjectNotes = {};

  for (const subj of curriculum.subjects || []) {
    subjectSettings[subj.id] = { target_hours: Number(subj.target_hours || 0) };
    subjectNotes[subj.id] = { notes: emptyNoteBlock(), links: [] };
    for (const top of subj.topics || []) {
      topics[top.id] = defaultTopicState(top);
    }
  }

  const projects = {};
  for (const proj of curriculum.projects || []) {
    projects[proj.id] = {
      status: proj.status || "NOT STARTED",
      planned_hours: Number(proj.planned_hours || 10),
      actual_hours: 0,
      github_url: proj.github_url || "",
      docs_url: proj.docs_url || "",
      dataset_url: proj.dataset_url || "",
      architecture_url: proj.architecture_url || "",
      deployment_url: proj.deployment_url || "",
      dev_checked: [],
      test_checked: [],
      notes: emptyNoteBlock(),
      links: [],
    };
  }

  const rounds = {};
  for (const r of curriculum.interview_rounds || []) {
    rounds[r.id] = {
      confidence: 3,
      practiced_count: 0,
      status: "NOT STARTED",
      notes: emptyNoteBlock(),
      links: [],
    };
  }

  return {
    version: 1,
    updated_at: new Date().toISOString(),
    subjectSettings,
    topics,
    subjectNotes,
    studyLogs: [],
    planner: {
      weekly_target_hours: curriculum.weekly_target_hours || 25,
      daily_hours: {
        Mon: 3.5,
        Tue: 3.5,
        Wed: 3.5,
        Thu: 3.5,
        Fri: 3.5,
        Sat: 4.5,
        Sun: 3.0,
      },
      sessions: [],
      daily_goals: [],
      weekly_target_note: "Complete 25h focused study + 5 revision check-ins + 1 mock drill",
    },
    reminders: [
      {
        id: "rem-daily-study",
        title: "Hit today's planned study hours & log timer",
        category: "Daily study target",
        due_at: `${todayIso()}T20:00`,
        recurring: "daily",
        completed: false,
        snoozed_until: "",
        notified_at: "",
      },
      {
        id: "rem-weekly-assess",
        title: "Weekly SQL + Python timed assessment",
        category: "Weekly assessment",
        due_at: `${addDaysIso(todayIso(), 6)}T18:00`,
        recurring: "weekly",
        completed: false,
        snoozed_until: "",
        notified_at: "",
      },
    ],
    revisionIntervals: [...(curriculum.revision_intervals_days || [1, 3, 7, 14, 30])],
    questionProgress: {},
    customQuestions: [],
    projects,
    interviews: {
      selected_role: (curriculum.interview_roles || ["Data Scientist"])[0],
      rounds,
      mocks: [],
    },
    activeTimer: {
      subject_id: "",
      topic_id: "",
      started_at: 0,
      accumulated_ms: 0,
      running: false,
    },
  };
}

function mergeNoteContainer(defaults, saved) {
  return {
    notes: { ...defaults.notes, ...(saved?.notes || {}) },
    links: Array.isArray(saved?.links) ? saved.links : [],
  };
}

export function loadState(curriculum) {
  const base = createInitialState(curriculum);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);

    for (const [sid, val] of Object.entries(saved.subjectSettings || {})) {
      if (base.subjectSettings[sid]) {
        base.subjectSettings[sid] = { ...base.subjectSettings[sid], ...val };
      }
    }
    for (const [tid, val] of Object.entries(saved.topics || {})) {
      if (base.topics[tid]) {
        base.topics[tid] = {
          ...base.topics[tid],
          ...val,
          notes: { ...base.topics[tid].notes, ...(val.notes || {}) },
          links: Array.isArray(val.links) ? val.links : [],
          revision_history: Array.isArray(val.revision_history) ? val.revision_history : [],
        };
      }
    }
    for (const [sid, val] of Object.entries(saved.subjectNotes || {})) {
      if (base.subjectNotes[sid]) {
        base.subjectNotes[sid] = mergeNoteContainer(base.subjectNotes[sid], val);
      }
    }
    for (const [pid, val] of Object.entries(saved.projects || {})) {
      if (base.projects[pid]) {
        base.projects[pid] = {
          ...base.projects[pid],
          ...val,
          notes: { ...base.projects[pid].notes, ...(val.notes || {}) },
          links: Array.isArray(val.links) ? val.links : [],
        };
      }
    }
    for (const [rid, val] of Object.entries(saved.interviews?.rounds || {})) {
      if (base.interviews.rounds[rid]) {
        base.interviews.rounds[rid] = {
          ...base.interviews.rounds[rid],
          ...val,
          notes: { ...base.interviews.rounds[rid].notes, ...(val.notes || {}) },
          links: Array.isArray(val.links) ? val.links : [],
        };
      }
    }

    base.studyLogs = Array.isArray(saved.studyLogs) ? saved.studyLogs : base.studyLogs;
    base.planner = { ...base.planner, ...(saved.planner || {}) };
    base.reminders = Array.isArray(saved.reminders) ? saved.reminders : base.reminders;
    base.revisionIntervals =
      Array.isArray(saved.revisionIntervals) && saved.revisionIntervals.length
        ? saved.revisionIntervals
        : base.revisionIntervals;
    base.questionProgress = saved.questionProgress || {};
    base.customQuestions = Array.isArray(saved.customQuestions) ? saved.customQuestions : [];
    base.interviews.selected_role = saved.interviews?.selected_role || base.interviews.selected_role;
    base.interviews.mocks = Array.isArray(saved.interviews?.mocks) ? saved.interviews.mocks : [];
    base.activeTimer = { ...base.activeTimer, ...(saved.activeTimer || {}) };
    base.updated_at = saved.updated_at || base.updated_at;
    return base;
  } catch {
    return base;
  }
}

export function saveState(state) {
  state.updated_at = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportBackupPayload(state) {
  const payload = {
    exported_at: new Date().toISOString(),
    app: "ratna1502-learning-command-centre",
    local_hub_keys: {
      checklist: localStorage.getItem("cp_hub_checklist_v1"),
      roadmap_days: localStorage.getItem("cp_hub_roadmap_days_v1"),
      qbank_mastered: localStorage.getItem("cp_hub_qbank_mastered_v1"),
    },
    command_centre: state,
  };
  return JSON.stringify(payload, null, 2);
}

export function getSupabaseConfig() {
  try {
    return JSON.parse(localStorage.getItem(SUPABASE_CFG_KEY) || "null");
  } catch {
    return null;
  }
}

export function saveSupabaseConfig(cfg) {
  if (!cfg || !cfg.url || !cfg.anonKey) {
    localStorage.removeItem(SUPABASE_CFG_KEY);
    return;
  }
  localStorage.setItem(SUPABASE_CFG_KEY, JSON.stringify(cfg));
}

export async function pushToSupabase(state) {
  const cfg = getSupabaseConfig();
  if (!cfg || !cfg.url || !cfg.anonKey) {
    throw new Error("Configure your Supabase Project URL and Anon Key first.");
  }
  const endpoint = `${cfg.url.replace(/\/+$/, "")}/rest/v1/${cfg.table || "command_centre_backups"}`;
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      user_key: cfg.userKey || "ratna1502",
      payload: state,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!resp.ok) {
    throw new Error(`Supabase error ${resp.status}`);
  }
  return true;
}

export async function pullFromSupabase() {
  const cfg = getSupabaseConfig();
  if (!cfg || !cfg.url || !cfg.anonKey) {
    throw new Error("Configure your Supabase Project URL and Anon Key first.");
  }
  const userKey = encodeURIComponent(cfg.userKey || "ratna1502");
  const endpoint = `${cfg.url.replace(/\/+$/, "")}/rest/v1/${cfg.table || "command_centre_backups"}?user_key=eq.${userKey}&select=payload,updated_at&limit=1`;
  const resp = await fetch(endpoint, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
  });
  if (!resp.ok) {
    throw new Error(`Supabase error ${resp.status}`);
  }
  const rows = await resp.json();
  if (!Array.isArray(rows) || !rows.length || !rows[0].payload) {
    throw new Error("No cloud snapshot found for this user key.");
  }
  return rows[0].payload;
}
