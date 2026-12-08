/**
 * Pure state, progress, sequential learning, search/filter, and revision engine
 * for the 22-module Generative AI Mastery Tracker inside LUNA's Centre.
 */

export const GENAI_STATUSES = [
  "Not Started",
  "Learning",
  "Practised",
  "Completed",
  "Needs Revision",
];

export function emptyGenAINote() {
  return {
    body: "",
    examples: "",
    formulas: "",
    interview_qs: "",
    doubts: "",
    mistakes: "",
    revision_notes: "",
  };
}

export function defaultGenAITopicState() {
  return {
    completed: false,
    status: "Not Started",
    bookmarked: false,
    notes: emptyGenAINote(),
    links: [],
  };
}

export function ensureGenAIMasteryState(state, genaiData) {
  if (!state.genaiMastery || typeof state.genaiMastery !== "object") {
    state.genaiMastery = {};
  }
  const gm = state.genaiMastery;
  if (!gm.topics || typeof gm.topics !== "object") gm.topics = {};
  if (!gm.projects || typeof gm.projects !== "object") gm.projects = {};
  if (!gm.interviews || typeof gm.interviews !== "object") gm.interviews = {};

  for (const mod of genaiData?.modules || []) {
    for (const top of mod.topics || []) {
      const existing = gm.topics[top.id];
      if (!existing || typeof existing !== "object") {
        gm.topics[top.id] = defaultGenAITopicState();
      } else {
        const status = GENAI_STATUSES.includes(existing.status)
          ? existing.status
          : existing.completed
          ? "Completed"
          : "Not Started";
        const completed = status === "Needs Revision" ? false : Boolean(existing.completed);
        gm.topics[top.id] = {
          completed,
          status: completed ? "Completed" : status === "Completed" ? "Learning" : status,
          bookmarked: Boolean(existing.bookmarked),
          notes: { ...emptyGenAINote(), ...(existing.notes || {}) },
          links: Array.isArray(existing.links) ? existing.links : [],
        };
      }
    }
  }

  for (const proj of genaiData?.projects || []) {
    const existing = gm.projects[proj.id];
    if (!existing || typeof existing !== "object") {
      gm.projects[proj.id] = {
        completed: false,
        checklist: [],
        github_url: "",
        demo_url: "",
        notes: "",
      };
    } else {
      gm.projects[proj.id] = {
        completed: Boolean(existing.completed),
        checklist: Array.isArray(existing.checklist) ? existing.checklist : [],
        github_url: String(existing.github_url || ""),
        demo_url: String(existing.demo_url || ""),
        notes: String(existing.notes || ""),
      };
    }
  }

  for (const iq of genaiData?.interview_questions || []) {
    const existing = gm.interviews[iq.id];
    if (!existing || typeof existing !== "object") {
      gm.interviews[iq.id] = {
        answer: "",
        status: "Not Attempted",
        bookmarked: false,
      };
    } else {
      gm.interviews[iq.id] = {
        answer: String(existing.answer || ""),
        status: ["Not Attempted", "Attempted", "Understood", "Needs Revision"].includes(existing.status)
          ? existing.status
          : "Not Attempted",
        bookmarked: Boolean(existing.bookmarked),
      };
    }
  }

  if (typeof gm.lastTopicId !== "string") gm.lastTopicId = "";
  if (typeof gm.lastCompletedTopicId !== "string") gm.lastCompletedTopicId = "";
  return gm;
}

export function setGenAITopicCheckbox(gm, topicId, checked) {
  const ts = gm.topics[topicId];
  if (!ts) return;
  if (checked) {
    ts.completed = true;
    ts.status = "Completed";
    gm.lastCompletedTopicId = topicId;
  } else {
    ts.completed = false;
    if (ts.status === "Completed") {
      ts.status = "Learning";
    }
  }
  gm.lastTopicId = topicId;
}

export function setGenAITopicStatus(gm, topicId, newStatus) {
  const ts = gm.topics[topicId];
  if (!ts || !GENAI_STATUSES.includes(newStatus)) return;
  ts.status = newStatus;
  if (newStatus === "Completed") {
    ts.completed = true;
    gm.lastCompletedTopicId = topicId;
  } else {
    // Needs Revision (and Not Started / Learning / Practised) must remain incomplete unless explicitly Completed
    ts.completed = false;
  }
  gm.lastTopicId = topicId;
}

export function flattenGenAITopics(genaiData) {
  const list = [];
  for (const mod of genaiData?.modules || []) {
    for (const top of mod.topics || []) {
      list.push({ module: mod, topic: top });
    }
  }
  return list;
}

export function findGenAITopicContext(genaiData, topicId) {
  for (const mod of genaiData?.modules || []) {
    for (const top of mod.topics || []) {
      if (top.id === topicId) return { module: mod, topic: top };
    }
  }
  return null;
}

export function getGenAIContinueTarget(genaiData, gm) {
  const flat = flattenGenAITopics(genaiData);
  if (!flat.length) return null;

  if (gm.lastTopicId) {
    const lastCtx = findGenAITopicContext(genaiData, gm.lastTopicId);
    if (lastCtx && !gm.topics[lastCtx.topic.id]?.completed) {
      return lastCtx;
    }
  }

  const firstIncomplete = flat.find((item) => !gm.topics[item.topic.id]?.completed);
  return firstIncomplete || flat[0];
}

export function getGenAINextIncomplete(genaiData, gm, fromTopicId) {
  const flat = flattenGenAITopics(genaiData);
  const idx = flat.findIndex((item) => item.topic.id === fromTopicId);
  if (idx >= 0) {
    for (let i = idx + 1; i < flat.length; i += 1) {
      if (!gm.topics[flat[i].topic.id]?.completed) return flat[i];
    }
    for (let i = 0; i < idx; i += 1) {
      if (!gm.topics[flat[i].topic.id]?.completed) return flat[i];
    }
  }
  return flat.find((item) => !gm.topics[item.topic.id]?.completed) || null;
}

export function getGenAIPreviousTopic(genaiData, fromTopicId) {
  const flat = flattenGenAITopics(genaiData);
  const idx = flat.findIndex((item) => item.topic.id === fromTopicId);
  if (idx > 0) return flat[idx - 1];
  return null;
}

export function computeGenAIProgress(genaiData, gm) {
  const modules = genaiData?.modules || [];
  let totalTopics = 0;
  let completedTopics = 0;
  let completedModules = 0;
  let bookmarkedTopics = 0;
  let revisionTopics = 0;
  let currentModule = null;

  const moduleStats = modules.map((mod) => {
    const tops = mod.topics || [];
    let modDone = 0;
    for (const t of tops) {
      totalTopics += 1;
      const ts = gm.topics[t.id] || {};
      if (ts.completed) {
        completedTopics += 1;
        modDone += 1;
      }
      if (ts.bookmarked) bookmarkedTopics += 1;
      if (ts.status === "Needs Revision") revisionTopics += 1;
    }
    const modPct = tops.length ? Math.round((modDone / tops.length) * 100) : 0;
    const isComplete = tops.length > 0 && modDone === tops.length;
    if (isComplete) completedModules += 1;
    if (!isComplete && !currentModule) currentModule = mod;

    return {
      id: mod.id,
      number: mod.number,
      title: mod.title,
      total: tops.length,
      completed: modDone,
      pct: modPct,
      isComplete,
    };
  });

  const overallPct = totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0;
  const continueCtx = getGenAIContinueTarget(genaiData, gm);
  const lastCompletedCtx = gm.lastCompletedTopicId
    ? findGenAITopicContext(genaiData, gm.lastCompletedTopicId)
    : null;

  const projects = genaiData?.projects || [];
  const completedProjects = projects.filter((p) => gm.projects[p.id]?.completed).length;

  const interviews = genaiData?.interview_questions || [];
  const understoodInterviews = interviews.filter(
    (iq) => gm.interviews[iq.id]?.status === "Understood"
  ).length;

  return {
    overallPct,
    totalModules: modules.length,
    completedModules,
    totalTopics,
    completedTopics,
    remainingTopics: Math.max(0, totalTopics - completedTopics),
    currentlyStudyingModule: continueCtx?.module || currentModule || modules[0] || null,
    lastCompletedTopic: lastCompletedCtx?.topic || null,
    nextTopic: continueCtx?.topic || null,
    nextTopicModule: continueCtx?.module || null,
    completedProjects,
    totalProjects: projects.length,
    bookmarkedTopics,
    revisionTopics,
    understoodInterviews,
    totalInterviews: interviews.length,
    moduleStats,
  };
}

export function filterGenAITopics(genaiData, gm, query = "", filterMode = "All Topics") {
  const q = String(query || "").trim().toLowerCase();
  const matches = [];

  for (const mod of genaiData?.modules || []) {
    for (const top of mod.topics || []) {
      const ts = gm.topics[top.id] || {};
      if (filterMode === "Not Started" && ts.status !== "Not Started") continue;
      if (filterMode === "In Progress" && ts.status !== "Learning" && ts.status !== "Practised") continue;
      if (filterMode === "Completed" && !ts.completed) continue;
      if (filterMode === "Needs Revision" && ts.status !== "Needs Revision") continue;
      if (filterMode === "Bookmarked" && !ts.bookmarked) continue;

      if (q) {
        const hay = `${mod.title} ${top.title} ${top.description || ""} ${ts.notes?.body || ""}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      matches.push({ module: mod, topic: top, state: ts });
    }
  }
  return matches;
}
