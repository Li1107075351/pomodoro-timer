// ========== Pomodoro Timer - Core Logic ==========

// Timer durations in seconds
const DURATIONS = {
  work: 25 * 60,       // 25 minutes
  shortBreak: 5 * 60,  // 5 minutes
  longBreak: 15 * 60,  // 15 minutes
};

const MODE_LABELS = {
  work: '专注中...',
  shortBreak: '休息一下',
  longBreak: '好好休息',
};

const MODE_READY_LABELS = {
  work: '准备开始',
  shortBreak: '准备休息',
  longBreak: '准备长休息',
};

// ========== State ==========
let state = {
  mode: 'work',
  duration: DURATIONS.work,
  remaining: DURATIONS.work,
  isRunning: false,
  intervalId: null,
  sessionsToday: 0,
  totalSessions: 0,
  streakDays: 0,
  lastSessionDate: null,
};

// ========== DOM Elements ==========
const elements = {
  timerMinutes: document.getElementById('timer-minutes'),
  timerSeconds: document.getElementById('timer-seconds'),
  timerLabel: document.getElementById('timer-label'),
  progressCircle: document.getElementById('progress-circle'),
  timerContainer: document.getElementById('timer-container'),
  btnStart: document.getElementById('btn-start'),
  btnPause: document.getElementById('btn-pause'),
  btnReset: document.getElementById('btn-reset'),
  modeBtns: document.querySelectorAll('.mode-btn'),
  statSessions: document.getElementById('stat-sessions'),
  statTotal: document.getElementById('stat-total'),
  statStreak: document.getElementById('stat-streak'),
  alarmSound: document.getElementById('alarm-sound'),
};

const CIRCUMFERENCE = 2 * Math.PI * 120; // ~753.98

// ========== Load saved stats ==========
function loadStats() {
  try {
    const saved = JSON.parse(localStorage.getItem('pomodoro-stats') || '{}');
    state.sessionsToday = saved.sessionsToday || 0;
    state.totalSessions = saved.totalSessions || 0;
    state.streakDays = saved.streakDays || 0;
    state.lastSessionDate = saved.lastSessionDate || null;

    // Reset daily count if it's a new day
    const today = new Date().toDateString();
    if (state.lastSessionDate !== today) {
      state.sessionsToday = 0;
      // Check streak
      if (state.lastSessionDate) {
        const lastDate = new Date(state.lastSessionDate);
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (lastDate.toDateString() !== yesterday.toDateString()) {
          state.streakDays = 0;
        }
      }
    }
  } catch (e) {
    // Ignore parse errors
  }
  updateStatsDisplay();
}

function saveStats() {
  const today = new Date().toDateString();
  state.lastSessionDate = today;
  localStorage.setItem('pomodoro-stats', JSON.stringify({
    sessionsToday: state.sessionsToday,
    totalSessions: state.totalSessions,
    streakDays: state.streakDays,
    lastSessionDate: state.lastSessionDate,
  }));
}

function updateStatsDisplay() {
  elements.statSessions.textContent = state.sessionsToday;
  elements.statTotal.textContent = state.totalSessions;
  elements.statStreak.textContent = state.streakDays;
}

// ========== Timer Display ==========
function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return {
    minutes: String(mins).padStart(2, '0'),
    seconds: String(secs).padStart(2, '0'),
  };
}

function updateDisplay() {
  const { minutes, seconds } = formatTime(state.remaining);
  elements.timerMinutes.textContent = minutes;
  elements.timerSeconds.textContent = seconds;

  // Update progress circle
  const progress = state.remaining / state.duration;
  const offset = CIRCUMFERENCE * (1 - progress);
  elements.progressCircle.setAttribute('stroke-dashoffset', offset);
}

function updateLabel(text) {
  elements.timerLabel.textContent = text;
}

// ========== Mode Switching ==========
function setMode(mode) {
  if (state.isRunning) {
    // Confirm before switching while running
    if (!confirm('切换模式将重置当前计时，确定吗？')) return;
    stopTimer();
  }

  state.mode = mode;
  state.duration = DURATIONS[mode];
  state.remaining = DURATIONS[mode];

  // Update UI
  document.body.className = '';
  if (mode === 'work') document.body.classList.add('work-mode');
  if (mode === 'shortBreak') document.body.classList.add('short-break-mode');
  if (mode === 'longBreak') document.body.classList.add('long-break-mode');

  elements.modeBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  // Reset controls
  elements.btnStart.style.display = '';
  elements.btnPause.style.display = 'none';
  elements.timerContainer.classList.remove('paused');

  updateDisplay();
  updateLabel(MODE_READY_LABELS[mode]);
}

// ========== Timer Controls ==========
function startTimer() {
  if (state.remaining <= 0) {
    state.remaining = state.duration;
  }

  state.isRunning = true;
  elements.btnStart.style.display = 'none';
  elements.btnPause.style.display = '';
  elements.timerContainer.classList.remove('paused');
  updateLabel(MODE_LABELS[state.mode]);

  state.intervalId = setInterval(() => {
    state.remaining--;

    if (state.remaining <= 0) {
      completeTimer();
    }

    updateDisplay();
  }, 1000);
}

function pauseTimer() {
  state.isRunning = false;
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  elements.btnStart.style.display = '';
  elements.btnPause.style.display = 'none';
  elements.timerContainer.classList.add('paused');
  updateLabel('已暂停');
}

function resetTimer() {
  if (state.isRunning) {
    clearInterval(state.intervalId);
    state.intervalId = null;
    state.isRunning = false;
  }
  state.remaining = state.duration;
  elements.btnStart.style.display = '';
  elements.btnPause.style.display = 'none';
  elements.timerContainer.classList.remove('paused');
  updateDisplay();
  updateLabel(MODE_READY_LABELS[state.mode]);
}

function stopTimer() {
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  state.isRunning = false;
  state.remaining = state.duration;
  elements.btnStart.style.display = '';
  elements.btnPause.style.display = 'none';
  elements.timerContainer.classList.remove('paused');
  updateDisplay();
  updateLabel(MODE_READY_LABELS[state.mode]);
}

// ========== Session Completion ==========
function completeTimer() {
  clearInterval(state.intervalId);
  state.intervalId = null;
  state.isRunning = false;
  state.remaining = 0;
  updateDisplay();

  // Play sound
  playAlarm();

  if (state.mode === 'work') {
    // Increment session counters
    state.sessionsToday++;
    state.totalSessions++;

    // Check streak
    const today = new Date().toDateString();
    if (state.lastSessionDate && state.lastSessionDate !== today) {
      const lastDate = new Date(state.lastSessionDate);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      if (lastDate.toDateString() === yesterday.toDateString()) {
        state.streakDays++;
      } else {
        state.streakDays = 1;
      }
    } else if (!state.lastSessionDate || state.lastSessionDate !== today) {
      state.streakDays = Math.max(state.streakDays, 1);
    }

    saveStats();
    updateStatsDisplay();

    // Notification
    notify('🍅 番茄完成！', '一个番茄钟已完成，休息一下吧~');

    // Auto-switch to break after work session
    updateLabel('完成！休息吧 🎉');

    // Suggest break
    const breakMode = state.sessionsToday % 4 === 0 ? 'longBreak' : 'shortBreak';
    setTimeout(() => {
      if (!state.isRunning) {
        setMode(breakMode);
      }
    }, 1500);

  } else {
    // Break finished
    notify('⏰ 休息结束！', '休息时间到，开始新的番茄吧~');
    updateLabel('休息结束！');
    state.remaining = state.duration;
    updateDisplay();

    // Suggest work
    setTimeout(() => {
      if (!state.isRunning) {
        setMode('work');
      }
    }, 1500);
  }

  elements.btnStart.style.display = '';
  elements.btnPause.style.display = 'none';
  elements.timerContainer.classList.remove('paused');
}

// ========== Audio Alarm ==========
function playAlarm() {
  // Use Web Audio API to generate a pleasant chime
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    // Play a pleasant 3-note chime
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.2);

      gainNode.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.2);
      gainNode.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + i * 0.2 + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + i * 0.2 + 0.5);

      oscillator.start(audioCtx.currentTime + i * 0.2);
      oscillator.stop(audioCtx.currentTime + i * 0.2 + 0.5);
    });

    // Repeat after a pause
    setTimeout(() => {
      notes.forEach((freq, i) => {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.2);

        gainNode.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.2);
        gainNode.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + i * 0.2 + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + i * 0.2 + 0.5);

        oscillator.start(audioCtx.currentTime + i * 0.2);
        oscillator.stop(audioCtx.currentTime + i * 0.2 + 0.5);
      });
    }, 800);
  } catch (e) {
    // Fallback: no sound
  }
}

// ========== Notifications ==========
async function notify(title, body) {
  try {
    if (window.pomodoroAPI) {
      await window.pomodoroAPI.sendNotification(title, body);
    }
  } catch (e) {
    // Fallback to web notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    } else if ('Notification' in window && Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        new Notification(title, { body });
      }
    }
  }
}

// ========== Window Controls ==========
document.getElementById('btn-minimize').addEventListener('click', () => {
  if (window.pomodoroAPI) {
    window.pomodoroAPI.minimizeWindow();
  }
});

document.getElementById('btn-close').addEventListener('click', () => {
  if (window.pomodoroAPI) {
    window.pomodoroAPI.closeWindow();
  }
});

// ========== Event Listeners ==========
elements.btnStart.addEventListener('click', startTimer);
elements.btnPause.addEventListener('click', pauseTimer);
elements.btnReset.addEventListener('click', resetTimer);

elements.modeBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    setMode(btn.dataset.mode);
  });
});

// ========== Keyboard Shortcuts ==========
document.addEventListener('keydown', (e) => {
  // Ignore if typing in an input
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      if (state.isRunning) {
        pauseTimer();
      } else {
        startTimer();
      }
      break;
    case 'KeyR':
      if (!e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        resetTimer();
      }
      break;
    case 'Digit1':
      e.preventDefault();
      setMode('work');
      break;
    case 'Digit2':
      e.preventDefault();
      setMode('shortBreak');
      break;
    case 'Digit3':
      e.preventDefault();
      setMode('longBreak');
      break;
  }
});

// ========== Request notification permission on load ==========
if ('Notification' in window && Notification.permission === 'default') {
  Notification.requestPermission();
}

// ========== Initialize ==========
function init() {
  loadStats();
  setMode('work');
  updateDisplay();
}

init();
