/**
 * Optional self-paced study timer. Never enforces deadlines or daily quotas.
 */

import { saveState, todayIso } from "./store.js";

let intervalHandle = null;

export function getElapsedMs(timerState) {
  if (!timerState) return 0;
  let total = Number(timerState.accumulated_ms || 0);
  if (timerState.running && timerState.started_at) {
    total += Math.max(0, Date.now() - Number(timerState.started_at));
  }
  return total;
}

export function formatDurationMs(ms) {
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

export function startTopicTimer(state, subjectId, topicId) {
  const cur = state.activeTimer;
  if (cur.running && cur.topic_id && cur.topic_id !== topicId) {
    stopAndLogTimer(state);
  }
  state.activeTimer = {
    subject_id: subjectId,
    topic_id: topicId,
    started_at: Date.now(),
    accumulated_ms: cur.topic_id === topicId ? Number(cur.accumulated_ms || 0) : 0,
    running: true,
  };
  saveState(state);
}

export function pauseTopicTimer(state) {
  if (!state.activeTimer.running) return;
  state.activeTimer.accumulated_ms = getElapsedMs(state.activeTimer);
  state.activeTimer.started_at = 0;
  state.activeTimer.running = false;
  saveState(state);
}

export function stopAndLogTimer(state) {
  const timer = state.activeTimer;
  const elapsedMs = getElapsedMs(timer);
  const minutes = Math.max(1, Math.round(elapsedMs / 60000));
  const topicId = timer.topic_id;
  const subjectId = timer.subject_id;

  if (topicId && elapsedMs >= 5000 && state.topics[topicId]) {
    const ts = state.topics[topicId];
    ts.actual_hours = Number((Number(ts.actual_hours || 0) + minutes / 60).toFixed(2));
    state.studyLogs.push({
      id: `log-${Date.now()}`,
      date: todayIso(),
      subject_id: subjectId,
      topic_id: topicId,
      minutes,
    });
  }

  state.activeTimer = {
    subject_id: "",
    topic_id: "",
    started_at: 0,
    accumulated_ms: 0,
    running: false,
  };
  saveState(state);
  return { minutes, topicId, subjectId };
}

export function bindTimerTicker(state, curriculum, onLogged) {
  if (intervalHandle) clearInterval(intervalHandle);

  const renderBanner = () => {
    const banner = document.getElementById("global-timer-banner");
    if (!banner) return;
    const t = state.activeTimer;
    if (!t.topic_id) {
      banner.hidden = true;
      return;
    }
    banner.hidden = false;
    const subj = (curriculum.subjects || []).find((s) => s.id === t.subject_id);
    let topTitle = t.topic_id;
    for (const ch of subj?.chapters || []) {
      const found = (ch.topics || []).find((x) => x.id === t.topic_id);
      if (found) {
        topTitle = found.title;
        break;
      }
    }
    const labelEl = document.getElementById("global-timer-topic");
    const clockEl = document.getElementById("global-timer-clock");
    const pauseBtn = document.getElementById("global-timer-pause");
    if (labelEl) labelEl.textContent = `${subj?.nav_label || t.subject_id} · ${topTitle}`;
    if (clockEl) clockEl.textContent = formatDurationMs(getElapsedMs(t));
    if (pauseBtn) pauseBtn.textContent = t.running ? "⏸ Pause" : "▶ Resume";

    document.querySelectorAll("[data-topic-clock]").forEach((el) => {
      if (el.getAttribute("data-topic-clock") === t.topic_id) {
        el.textContent = formatDurationMs(getElapsedMs(t));
      }
    });
  };

  const pauseBtn = document.getElementById("global-timer-pause");
  const stopBtn = document.getElementById("global-timer-stop");
  if (pauseBtn && !pauseBtn.dataset.bound) {
    pauseBtn.dataset.bound = "1";
    pauseBtn.addEventListener("click", () => {
      if (state.activeTimer.running) {
        pauseTopicTimer(state);
      } else if (state.activeTimer.topic_id) {
        startTopicTimer(state, state.activeTimer.subject_id, state.activeTimer.topic_id);
      }
      renderBanner();
    });
  }
  if (stopBtn && !stopBtn.dataset.bound) {
    stopBtn.dataset.bound = "1";
    stopBtn.addEventListener("click", () => {
      stopAndLogTimer(state);
      renderBanner();
      if (onLogged) onLogged();
    });
  }

  renderBanner();
  intervalHandle = setInterval(renderBanner, 1000);
  return renderBanner;
}
