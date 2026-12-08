/**
 * Self-paced persistence store for LUNA's Centre.
 * Preserves all existing cp_cmd_centre_v1 user data (notes, links, study hours, projects, question progress)
 * without overwriting prior progress.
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
    return { valid: false, error: "Enter a valid URL (e.g. https://docs.google.com/...)." };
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

export function defaultTopicState() {
  return {
    completed: false,
    needs_revision: false,
    actual_hours: 0,
    revision_stage: 0,
    revision_history: [],
    notes: emptyNoteBlock(),
    links: [],
  };
}

export function createInitialState(curriculum) {
  const topics = {};
  const subjectNotes = {};
  const chapterNotes = {};

  for (const subj of curriculum.subjects || []) {
    subjectNotes[subj.id] = { notes: emptyNoteBlock(), links: [] };
    for (const ch of subj.chapters || []) {
      chapterNotes[ch.id] = { notes: emptyNoteBlock(), links: [] };
      for (const top of ch.topics || []) {
        topics[top.id] = defaultTopicState();
      }
    }
  }

  const projects = {};
  for (const proj of curriculum.projects || []) {
    projects[proj.id] = {
      status: proj.status || "NOT STARTED",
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
      practiced_count: 0,
      completed: false,
      notes: emptyNoteBlock(),
      links: [],
    };
  }

  const firstSubj = (curriculum.subjects || [])[0];
  const firstChap = firstSubj?.chapters?.[0];
  const firstTop = firstChap?.topics?.[0];

  return {
    version: 2,
    updated_at: new Date().toISOString(),
    optionalDailyHours: 0,
    lastPosition: {
      subjectId: firstSubj?.id || "python",
      chapterId: firstChap?.id || "py-ch1",
      topicId: firstTop?.id || "py-core",
      questionIndex: 0,
    },
    topics,
    subjectNotes,
    chapterNotes,
    studyLogs: [],
    revisionIntervals: [...(curriculum.revision_intervals_days || [1, 3, 7, 14, 30])],
    questionProgress: {},
    customQuestions: [],
    customTopicQuestions: {},
    practiceDays: {},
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
    genaiMastery: null,
    legacyPreserved: {},
  };
}

function mergeNoteContainer(defaults, saved) {
  return {
    notes: { ...defaults.notes, ...(saved?.notes || {}) },
    links: Array.isArray(saved?.links) ? saved.links : [],
  };
}

function normalizeQuestionStatus(rawStatus) {
  const s = String(rawStatus || "").trim();
  if (s === "Solved" || s === "MASTERED") return "Solved";
  if (s === "Attempted" || s === "ATTEMPTED") return "Attempted";
  if (s === "Needs revision" || s === "NEEDS REVISION") return "Needs revision";
  return "Not attempted";
}

export function loadState(curriculum) {
  const base = createInitialState(curriculum);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);

    // Migrate & preserve all existing topic notes, links, hours, and completion state
    for (const [tid, val] of Object.entries(saved.topics || {})) {
      if (base.topics[tid]) {
        const wasDone =
          typeof val.completed === "boolean"
            ? val.completed
            : val.status === "COMPLETED" || val.status === "MASTERED";
        const wasNeedsRev =
          typeof val.needs_revision === "boolean"
            ? val.needs_revision
            : val.status === "NEEDS REVISION";

        base.topics[tid] = {
          ...base.topics[tid],
          completed: wasDone,
          needs_revision: wasNeedsRev,
          actual_hours: Number(val.actual_hours || 0),
          revision_stage: Number(val.revision_stage || 0),
          revision_history: Array.isArray(val.revision_history) ? val.revision_history : [],
          notes: { ...base.topics[tid].notes, ...(val.notes || {}) },
          links: Array.isArray(val.links) ? val.links : [],
        };
      }
    }

    // Map subjectNotes including prior merged math/stats/ai/ops subjects seamlessly
    const savedSubjNotes = saved.subjectNotes || {};
    for (const [sid, val] of Object.entries(savedSubjNotes)) {
      if (base.subjectNotes[sid]) {
        base.subjectNotes[sid] = mergeNoteContainer(base.subjectNotes[sid], val);
      }
    }
    if (savedSubjNotes.math && !savedSubjNotes.linear_algebra) {
      base.subjectNotes.linear_algebra = mergeNoteContainer(base.subjectNotes.linear_algebra, savedSubjNotes.math);
    }
    if (savedSubjNotes.stats && !savedSubjNotes.probability) {
      base.subjectNotes.probability = mergeNoteContainer(base.subjectNotes.probability, savedSubjNotes.stats);
    }

    for (const [cid, val] of Object.entries(saved.chapterNotes || {})) {
      if (base.chapterNotes[cid]) {
        base.chapterNotes[cid] = mergeNoteContainer(base.chapterNotes[cid], val);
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
          practiced_count: Number(val.practiced_count || 0),
          completed: Boolean(val.completed || val.status === "COMPLETED" || val.status === "MASTERED"),
          notes: { ...base.interviews.rounds[rid].notes, ...(val.notes || {}) },
          links: Array.isArray(val.links) ? val.links : [],
        };
      }
    }

    for (const [qid, val] of Object.entries(saved.questionProgress || {})) {
      base.questionProgress[qid] = {
        status: normalizeQuestionStatus(val.status),
        notes: String(val.notes || ""),
        bookmarked: Boolean(val.bookmarked),
      };
    }

    if (saved.lastPosition && base.topics[saved.lastPosition.topicId]) {
      base.lastPosition = { ...base.lastPosition, ...saved.lastPosition };
    }
    base.optionalDailyHours = Number(saved.optionalDailyHours || 0);
    base.studyLogs = Array.isArray(saved.studyLogs) ? saved.studyLogs : [];
    base.revisionIntervals =
      Array.isArray(saved.revisionIntervals) && saved.revisionIntervals.length
        ? saved.revisionIntervals
        : base.revisionIntervals;
    base.customQuestions = Array.isArray(saved.customQuestions) ? saved.customQuestions : [];
    base.customTopicQuestions = saved.customTopicQuestions && typeof saved.customTopicQuestions === "object" ? saved.customTopicQuestions : {};
    base.practiceDays = saved.practiceDays && typeof saved.practiceDays === "object" ? saved.practiceDays : {};
    base.interviews.selected_role = saved.interviews?.selected_role || base.interviews.selected_role;
    base.interviews.mocks = Array.isArray(saved.interviews?.mocks) ? saved.interviews.mocks : [];
    base.activeTimer = { ...base.activeTimer, ...(saved.activeTimer || {}) };
    base.genaiMastery = saved.genaiMastery && typeof saved.genaiMastery === "object" ? saved.genaiMastery : null;

    // Preserve any unreferenced prior fields (reminders/planner/subjectSettings) cleanly
    base.legacyPreserved = {
      subjectSettings: saved.subjectSettings,
      planner: saved.planner,
      reminders: saved.reminders,
    };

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

export function recordPracticeDay(state, qid, status, dateStr = todayIso()) {
  if (!state.practiceDays || typeof state.practiceDays !== "object") {
    state.practiceDays = {};
  }
  if (status && status !== "Not attempted") {
    const arr = Array.isArray(state.practiceDays[dateStr]) ? state.practiceDays[dateStr] : [];
    if (!arr.includes(qid)) {
      arr.push(qid);
    }
    state.practiceDays[dateStr] = arr;
  }
}

export function exportBackupPayload(state) {
  const payload = {
    exported_at: new Date().toISOString(),
    app: "lunas-centre",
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
      user_key: cfg.userKey || "owner",
      payload: state,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!resp.ok) throw new Error(`Sync error ${resp.status}`);
  return true;
}

export async function pullFromSupabase() {
  const cfg = getSupabaseConfig();
  if (!cfg || !cfg.url || !cfg.anonKey) {
    throw new Error("Configure your Supabase Project URL and Anon Key first.");
  }
  const userKey = encodeURIComponent(cfg.userKey || "owner");
  const endpoint = `${cfg.url.replace(/\/+$/, "")}/rest/v1/${cfg.table || "command_centre_backups"}?user_key=eq.${userKey}&select=payload,updated_at&limit=1`;
  const resp = await fetch(endpoint, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
  });
  if (!resp.ok) throw new Error(`Sync error ${resp.status}`);
  const rows = await resp.json();
  if (!Array.isArray(rows) || !rows.length || !rows[0].payload) {
    throw new Error("No cloud snapshot found for this key.");
  }
  return rows[0].payload;
}
