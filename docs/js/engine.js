/**
 * Pure analytical, spaced-repetition, schedule-generation, and recommendation logic.
 */

import { addDaysIso, todayIso } from "./store.js";

export function validateMasteryTransition(topicState, requestedStatus) {
  if (requestedStatus !== "MASTERED") {
    return { allowed: true, status: requestedStatus, reason: "" };
  }
  const pct = Number(topicState.completion_pct || 0);
  const solved = Number(topicState.questions_solved || 0);
  const passed = Boolean(topicState.assessment_passed);
  if (pct < 90 || solved < 1 || !passed) {
    return {
      allowed: false,
      status: "COMPLETED",
      reason:
        "Mastered requires >= 90% completion, at least 1 solved practice question, and passing the self-assessment check.",
    };
  }
  return { allowed: true, status: "MASTERED", reason: "" };
}

export function applyTopicStatusChange(topicState, newStatus, intervals, today = todayIso()) {
  const check = validateMasteryTransition(topicState, newStatus);
  topicState.status = check.status;
  if (newStatus === "COMPLETED" || newStatus === "MASTERED") {
    if (topicState.completion_pct < 100 && newStatus === "MASTERED") {
      topicState.completion_pct = 100;
    }
    if (!topicState.next_revision) {
      const firstInterval = Number((intervals && intervals[0]) || 1);
      topicState.revision_stage = 0;
      topicState.next_revision = addDaysIso(today, firstInterval);
    }
  }
  return check;
}

export function recordTopicRevision(topicMeta, topicState, rating, intervals, curriculum, today = todayIso()) {
  const score = Math.max(1, Math.min(5, Number(rating || 3)));
  topicState.confidence = score;
  topicState.last_studied = today;
  topicState.revision_history = Array.isArray(topicState.revision_history)
    ? topicState.revision_history
    : [];
  topicState.revision_history.push({ date: today, rating: score });

  const safeIntervals = Array.isArray(intervals) && intervals.length ? intervals : [1, 3, 7, 14, 30];
  let recommendedPrereqs = [];
  let queuedQuestions = [];

  if (score < 3) {
    topicState.status = "NEEDS REVISION";
    topicState.revision_stage = 0;
    topicState.next_revision = addDaysIso(today, Number(safeIntervals[0] || 1));

    const prereqIds = topicMeta?.prerequisites || [];
    for (const subj of curriculum.subjects || []) {
      for (const t of subj.topics || []) {
        if (prereqIds.includes(t.id)) {
          recommendedPrereqs.push({ id: t.id, title: t.title, subject: subj.title });
        }
      }
    }
    queuedQuestions = (curriculum.questions || [])
      .filter((q) => q.topic_id === topicMeta?.id)
      .map((q) => q.id);
  } else {
    const nextStage = Math.min(safeIntervals.length - 1, Number(topicState.revision_stage || 0) + 1);
    topicState.revision_stage = nextStage;
    const days = Number(safeIntervals[nextStage] || 30);
    topicState.next_revision = addDaysIso(today, days);
    if (topicState.status === "NEEDS REVISION") {
      topicState.status = "COMPLETED";
    }
  }

  return {
    rating: score,
    needsRevision: score < 3,
    nextRevision: topicState.next_revision,
    recommendedPrereqs,
    queuedQuestions,
  };
}

export function getRevisionBuckets(curriculum, state, today = todayIso()) {
  const todayList = [];
  const overdueList = [];
  const upcomingList = [];
  const allTopics = [];

  for (const subj of curriculum.subjects || []) {
    for (const top of subj.topics || []) {
      const tState = state.topics[top.id] || {};
      const entry = {
        subjectId: subj.id,
        subjectTitle: subj.title,
        topic: top,
        state: tState,
      };
      allTopics.push(entry);

      if (tState.next_revision) {
        if (tState.next_revision < today || tState.status === "NEEDS REVISION") {
          overdueList.push(entry);
        } else if (tState.next_revision === today) {
          todayList.push(entry);
        } else {
          upcomingList.push(entry);
        }
      } else if (tState.status === "NEEDS REVISION") {
        overdueList.push(entry);
      }
    }
  }

  upcomingList.sort((a, b) => a.state.next_revision.localeCompare(b.state.next_revision));

  const weakest10 = [...allTopics]
    .filter((x) => x.state.status !== "NOT STARTED" || x.state.actual_hours > 0)
    .sort((a, b) => (a.state.confidence || 3) - (b.state.confidence || 3))
    .slice(0, 10);

  if (weakest10.length < 10) {
    for (const x of allTopics) {
      if (weakest10.length >= 10) break;
      if (!weakest10.includes(x)) weakest10.push(x);
    }
  }

  const historyRatings = [];
  for (const x of allTopics) {
    for (const h of x.state.revision_history || []) {
      historyRatings.push(h);
    }
  }
  historyRatings.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  return {
    today: todayList,
    overdue: overdueList,
    upcoming: upcomingList.slice(0, 20),
    weakest10,
    historyRatings,
  };
}

export function computeAnalytics(curriculum, state, submissions = []) {
  const today = todayIso();
  const weekStart = addDaysIso(today, -6);
  const monthStart = addDaysIso(today, -29);

  let totalPlannedHours = 0;
  let totalActualHours = 0;
  let totalTopics = 0;
  let sumCompletionPct = 0;
  let masteredTopics = 0;

  const subjectStats = [];

  for (const subj of curriculum.subjects || []) {
    const target = Number(state.subjectSettings[subj.id]?.target_hours ?? subj.target_hours);
    totalPlannedHours += target;

    const topics = subj.topics || [];
    let subjActual = 0;
    let subjPctSum = 0;
    let subjConfSum = 0;
    let completedCount = 0;

    for (const t of topics) {
      const ts = state.topics[t.id] || {};
      subjActual += Number(ts.actual_hours || 0);
      subjPctSum += Number(ts.completion_pct || 0);
      subjConfSum += Number(ts.confidence || 3);
      if (ts.status === "COMPLETED" || ts.status === "MASTERED") completedCount += 1;
      if (ts.status === "MASTERED") masteredTopics += 1;
    }

    totalActualHours += subjActual;
    totalTopics += topics.length;
    sumCompletionPct += subjPctSum;

    const avgPct = topics.length ? Math.round(subjPctSum / topics.length) : 0;
    const avgConf = topics.length ? Number((subjConfSum / topics.length).toFixed(1)) : 3;

    subjectStats.push({
      id: subj.id,
      title: subj.title,
      nav_label: subj.nav_label,
      priority: subj.priority || 3,
      target_hours: target,
      actual_hours: Number(subjActual.toFixed(2)),
      remaining_hours: Number(Math.max(0, target - subjActual).toFixed(2)),
      completion_pct: avgPct,
      avg_confidence: avgConf,
      topics_total: topics.length,
      topics_done: completedCount,
    });
  }

  let weekMinutes = 0;
  let monthMinutes = 0;
  for (const log of state.studyLogs || []) {
    if (log.date >= weekStart) weekMinutes += Number(log.minutes || 0);
    if (log.date >= monthStart) monthMinutes += Number(log.minutes || 0);
  }

  const hoursThisWeek = Number((weekMinutes / 60).toFixed(2));
  const avgDailyHours = Number((monthMinutes / 60 / 30).toFixed(2));

  const allQuestions = [
    ...(curriculum.questions || []),
    ...(state.customQuestions || []),
  ];
  let qAttempted = 0;
  let qMastered = 0;
  for (const q of allQuestions) {
    const qp = state.questionProgress[q.id];
    if (!qp) continue;
    if ((qp.attempts || []).length > 0 || qp.status !== "TODO") qAttempted += 1;
    if (qp.status === "MASTERED") qMastered += 1;
  }

  let projectsCompleted = 0;
  for (const p of curriculum.projects || []) {
    const ps = state.projects[p.id];
    if (ps && (ps.status === "COMPLETED" || ps.status === "MASTERED")) {
      projectsCompleted += 1;
    }
  }

  const weakestSubjects = [...subjectStats]
    .sort((a, b) => a.avg_confidence - b.avg_confidence || a.completion_pct - b.completion_pct)
    .slice(0, 4);

  const syllabusPct = totalTopics ? Math.round(sumCompletionPct / totalTopics) : 0;
  const industryReadiness = Math.min(
    100,
    Math.round(
      syllabusPct * 0.45 +
        (allQuestions.length ? (qMastered / allQuestions.length) * 100 : 0) * 0.25 +
        (curriculum.projects?.length ? (projectsCompleted / curriculum.projects.length) * 100 : 0) * 0.3
    )
  );

  return {
    totalPlannedHours: Number(totalPlannedHours.toFixed(1)),
    totalActualHours: Number(totalActualHours.toFixed(2)),
    remainingHours: Number(Math.max(0, totalPlannedHours - totalActualHours).toFixed(1)),
    hoursThisWeek,
    avgDailyHours,
    syllabusPct,
    totalTopics,
    masteredTopics,
    qTotal: allQuestions.length,
    qAttempted,
    qMastered,
    cpSolved: submissions.length,
    projectsTotal: (curriculum.projects || []).length,
    projectsCompleted,
    subjectStats,
    weakestSubjects,
    industryReadiness,
  };
}

export function generateWeeklySchedule(curriculum, state, today = todayIso()) {
  const daysOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dailyHours = state.planner?.daily_hours || {};
  const revisionBuckets = getRevisionBuckets(curriculum, state, today);

  // Build scored candidate pool of topics
  const candidates = [];
  for (const subj of curriculum.subjects || []) {
    for (const top of subj.topics || []) {
      const ts = state.topics[top.id] || {};
      if (ts.status === "MASTERED") continue;

      let score = (subj.priority || 3) * 10;
      if (ts.status === "NEEDS REVISION") score += 45;
      if (ts.next_revision && ts.next_revision <= today) score += 40;
      if (ts.status === "LEARNING" || ts.status === "PRACTISING") score += 20;
      score += (5 - Number(ts.confidence || 3)) * 8;
      if (ts.target_date && ts.target_date <= addDaysIso(today, 14)) score += 25;

      candidates.push({
        subjectId: subj.id,
        subjectTitle: subj.title,
        topicId: top.id,
        topicTitle: top.title,
        status: ts.status || "NOT STARTED",
        score,
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score);

  const schedule = {};
  let cursor = 0;

  for (const dayName of daysOrder) {
    const availMins = Math.round(Number(dailyHours[dayName] ?? 3.5) * 60);
    const sessions = [];
    let used = 0;

    // Reserve 15-30 min for revision if revisions exist
    if ((revisionBuckets.overdue.length || revisionBuckets.today.length) && availMins >= 45) {
      const revTarget = revisionBuckets.overdue[0] || revisionBuckets.today[0];
      sessions.push({
        id: `auto-${dayName}-rev`,
        day: dayName,
        subject_id: revTarget.subjectId,
        subject: "Revision",
        topic_id: revTarget.topic.id,
        topic: `Revise: ${revTarget.topic.title}`,
        target_minutes: 20,
        actual_minutes: 0,
        status: "PLANNED",
      });
      used += 20;
    }

    const usedSubjectsToday = new Set();
    let safety = 0;
    while (used + 30 <= availMins && candidates.length > 0 && safety < candidates.length * 2) {
      const pick = candidates[cursor % candidates.length];
      cursor += 1;
      safety += 1;
      if (usedSubjectsToday.has(pick.subjectId) && safety < candidates.length) {
        continue;
      }
      usedSubjectsToday.add(pick.subjectId);
      const remaining = availMins - used;
      const chunk = remaining >= 60 ? 60 : remaining >= 45 ? 45 : remaining;
      sessions.push({
        id: `auto-${dayName}-${pick.topicId}`,
        day: dayName,
        subject_id: pick.subjectId,
        subject: pick.subjectTitle,
        topic_id: pick.topicId,
        topic: pick.topicTitle,
        target_minutes: chunk,
        actual_minutes: 0,
        status: pick.status === "COMPLETED" ? "PRACTISING" : "PLANNED",
      });
      used += chunk;
      if (sessions.length >= 6) break;
    }

    schedule[dayName] = {
      available_minutes: availMins,
      planned_minutes: used,
      sessions,
    };
  }

  return schedule;
}

export function recommendNextActions(curriculum, state, today = todayIso()) {
  const actions = [];
  const buckets = getRevisionBuckets(curriculum, state, today);

  if (buckets.overdue.length > 0) {
    const item = buckets.overdue[0];
    actions.push({
      priority: "Urgent",
      reason: `${buckets.overdue.length} overdue/weak revision(s) pending`,
      title: `Revise "${item.topic.title}" (${item.subjectTitle})`,
      targetView: "revision",
      cta: "Open Revision Centre",
    });
  }

  const overdueReminders = (state.reminders || []).filter(
    (r) => !r.completed && r.due_at && r.due_at.slice(0, 10) <= today
  );
  if (overdueReminders.length > 0) {
    actions.push({
      priority: "Today",
      reason: `${overdueReminders.length} reminder(s) due today or overdue`,
      title: overdueReminders[0].title,
      targetView: "planner",
      cta: "Open Reminders",
    });
  }

  // Recommend highest-priority incomplete topic
  let bestTopic = null;
  let bestScore = -1;
  for (const subj of curriculum.subjects || []) {
    for (const top of subj.topics || []) {
      const ts = state.topics[top.id] || {};
      if (ts.status === "MASTERED" || ts.status === "COMPLETED") continue;
      let sc = (subj.priority || 3) * 10 + (5 - Number(ts.confidence || 3)) * 5;
      if (ts.status === "LEARNING" || ts.status === "PRACTISING") sc += 15;
      if (sc > bestScore) {
        bestScore = sc;
        bestTopic = { subj, top, ts };
      }
    }
  }
  if (bestTopic) {
    actions.push({
      priority: "Next Study Block",
      reason: `High-priority (${bestTopic.subj.title}) · Confidence ${bestTopic.ts.confidence}/5`,
      title: `Study "${bestTopic.top.title}" (${bestTopic.ts.completion_pct || 0}% done)`,
      targetView: `subject:${bestTopic.subj.id}`,
      cta: "Open Subject",
    });
  }

  const unattemptedQ = (curriculum.questions || []).find((q) => !state.questionProgress[q.id]);
  if (unattemptedQ) {
    actions.push({
      priority: "Practice Drill",
      reason: `Build interview speed (${unattemptedQ.round})`,
      title: `Solve: ${unattemptedQ.title}`,
      targetView: "qbank",
      cta: "Open Question Bank",
    });
  }

  return actions.slice(0, 4);
}
