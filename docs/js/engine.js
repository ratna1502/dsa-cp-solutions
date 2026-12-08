/**
 * Pure self-paced sequential progression, question tracking, and revision helpers.
 */

import { todayIso } from "./store.js";

export function getSubjectTopics(subj) {
  const list = [];
  for (const ch of subj?.chapters || []) {
    for (const top of ch.topics || []) {
      list.push({ chapter: ch, topic: top });
    }
  }
  return list;
}

export function classifySubjectSequence(subj, state, activeTopicId = "") {
  const entries = getSubjectTopics(subj);
  let foundCurrent = false;
  let foundUpNext = false;

  // Prefer explicit activeTopicId if it belongs to this subject and is incomplete
  const explicitIncomplete = entries.find(
    (e) => e.topic.id === activeTopicId && !state.topics[e.topic.id]?.completed
  );

  const result = new Map();
  for (const { topic } of entries) {
    const ts = state.topics[topic.id] || {};
    if (ts.completed) {
      result.set(topic.id, "Completed");
      continue;
    }
    if (explicitIncomplete) {
      if (topic.id === explicitIncomplete.topic.id) {
        result.set(topic.id, "Current topic");
        foundCurrent = true;
      } else if (foundCurrent && !foundUpNext) {
        result.set(topic.id, "Up next");
        foundUpNext = true;
      } else {
        result.set(topic.id, "Remaining");
      }
    } else if (!foundCurrent) {
      result.set(topic.id, "Current topic");
      foundCurrent = true;
    } else if (!foundUpNext) {
      result.set(topic.id, "Up next");
      foundUpNext = true;
    } else {
      result.set(topic.id, "Remaining");
    }
  }
  return result;
}

export function getTopicQuestionCounts(topic, state) {
  const questions = topic?.questions || [];
  let solved = 0;
  for (const q of questions) {
    if (state.questionProgress[q.id]?.status === "Solved") {
      solved += 1;
    }
  }
  return { total: questions.length, solved };
}

export function findTopicContext(curriculum, topicId) {
  for (const subj of curriculum.subjects || []) {
    for (const ch of subj.chapters || []) {
      for (const top of ch.topics || []) {
        if (top.id === topicId) {
          return { subject: subj, chapter: ch, topic: top };
        }
      }
    }
  }
  return null;
}

export function getContinueTarget(curriculum, state) {
  const lastId = state.lastPosition?.topicId;
  if (lastId) {
    const ctx = findTopicContext(curriculum, lastId);
    if (ctx && !state.topics[ctx.topic.id]?.completed) {
      return ctx;
    }
  }

  for (const subj of curriculum.subjects || []) {
    for (const ch of subj.chapters || []) {
      for (const top of ch.topics || []) {
        if (!state.topics[top.id]?.completed) {
          return { subject: subj, chapter: ch, topic: top };
        }
      }
    }
  }

  const firstSubj = (curriculum.subjects || [])[0];
  const firstChap = firstSubj?.chapters?.[0];
  const firstTop = firstChap?.topics?.[0];
  return firstTop ? { subject: firstSubj, chapter: firstChap, topic: firstTop } : null;
}

export function getNextTopicInSubject(subj, currentTopicId) {
  const entries = getSubjectTopics(subj);
  const idx = entries.findIndex((e) => e.topic.id === currentTopicId);
  if (idx >= 0 && idx + 1 < entries.length) {
    return entries[idx + 1];
  }
  return null;
}

export function computeSelfPacedSummary(curriculum, state) {
  const today = todayIso();
  let totalTopics = 0;
  let completedTopics = 0;
  let topicsNeedingRevision = 0;
  let totalQuestions = 0;
  let solvedQuestions = 0;
  let bookmarkedQuestions = 0;
  let wrongOrReviseQuestions = 0;
  let totalHours = 0;

  const subjectSummaries = [];

  for (const subj of curriculum.subjects || []) {
    const items = getSubjectTopics(subj);
    let subjDone = 0;
    let subjHours = 0;
    let subjQTotal = 0;
    let subjQSolved = 0;

    for (const { topic } of items) {
      totalTopics += 1;
      const ts = state.topics[topic.id] || {};
      if (ts.completed) {
        completedTopics += 1;
        subjDone += 1;
      }
      if (ts.needs_revision) {
        topicsNeedingRevision += 1;
      }
      const hrs = Number(ts.actual_hours || 0);
      totalHours += hrs;
      subjHours += hrs;

      for (const q of topic.questions || []) {
        totalQuestions += 1;
        subjQTotal += 1;
        const qp = state.questionProgress[q.id];
        if (qp?.status === "Solved") {
          solvedQuestions += 1;
          subjQSolved += 1;
        }
        if (qp?.status === "Needs revision" || qp?.status === "Attempted") {
          wrongOrReviseQuestions += 1;
        }
        if (qp?.bookmarked) {
          bookmarkedQuestions += 1;
        }
      }
    }

    const pct = items.length ? Math.round((subjDone / items.length) * 100) : 0;
    subjectSummaries.push({
      id: subj.id,
      nav_label: subj.nav_label,
      title: subj.title,
      chapters_count: (subj.chapters || []).length,
      topics_total: items.length,
      topics_done: subjDone,
      pct,
      actual_hours: Number(subjHours.toFixed(2)),
      questions_total: subjQTotal,
      questions_solved: subjQSolved,
    });
  }

  // Include bookmarked / wrong custom questions if any
  for (const cq of state.customQuestions || []) {
    totalQuestions += 1;
    const qp = state.questionProgress[cq.id];
    if (qp?.status === "Solved") solvedQuestions += 1;
    if (qp?.status === "Needs revision" || qp?.status === "Attempted") wrongOrReviseQuestions += 1;
    if (qp?.bookmarked) bookmarkedQuestions += 1;
  }

  let todayMinutes = 0;
  for (const log of state.studyLogs || []) {
    if (log.date === today) todayMinutes += Number(log.minutes || 0);
  }

  const overallPct = totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0;

  return {
    overallPct,
    totalTopics,
    completedTopics,
    topicsNeedingRevision,
    totalQuestions,
    solvedQuestions,
    bookmarkedQuestions,
    wrongOrReviseQuestions,
    totalStudyHours: Number(totalHours.toFixed(2)),
    todayStudyHours: Number((todayMinutes / 60).toFixed(2)),
    subjectSummaries,
  };
}

export function getRevisionQueues(curriculum, state) {
  const wrongQuestions = [];
  const revisionTopics = [];
  const bookmarkedQuestions = [];

  for (const subj of curriculum.subjects || []) {
    for (const ch of subj.chapters || []) {
      for (const top of ch.topics || []) {
        const ts = state.topics[top.id] || {};
        if (ts.needs_revision) {
          revisionTopics.push({ subject: subj, chapter: ch, topic: top, state: ts });
        }
        for (const q of top.questions || []) {
          const qp = state.questionProgress[q.id];
          if (qp?.status === "Needs revision" || qp?.status === "Attempted") {
            wrongQuestions.push({ subject: subj, chapter: ch, topic: top, question: q, progress: qp });
          }
          if (qp?.bookmarked) {
            bookmarkedQuestions.push({
              subject: subj,
              chapter: ch,
              topic: top,
              question: q,
              progress: qp || { status: "Not attempted", notes: "", bookmarked: true },
            });
          }
        }
      }
    }
  }

  return { wrongQuestions, revisionTopics, bookmarkedQuestions };
}

export function recordOptionalRevision(topicState, rating, intervals = [1, 3, 7, 14, 30]) {
  const score = Math.max(1, Math.min(5, Number(rating || 3)));
  topicState.revision_history = Array.isArray(topicState.revision_history)
    ? topicState.revision_history
    : [];
  topicState.revision_history.push({ date: todayIso(), rating: score });

  const safeIntervals = Array.isArray(intervals) && intervals.length ? intervals : [1, 3, 7, 14, 30];
  if (score < 3) {
    topicState.needs_revision = true;
    topicState.revision_stage = 0;
  } else {
    topicState.needs_revision = false;
    topicState.revision_stage = Math.min(safeIntervals.length - 1, Number(topicState.revision_stage || 0) + 1);
  }
  const suggestedGapDays = safeIntervals[topicState.revision_stage] || 30;
  return { rating: score, suggestedGapDays, needsRevision: topicState.needs_revision };
}
