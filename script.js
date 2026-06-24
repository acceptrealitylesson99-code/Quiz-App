/**
 * QuizMind — script.js
 * Features: 12 questions, 20s timer, shuffled order,
 *           score tracking, review screen, dark/light mode,
 *           sound feedback (Web Audio API)
 */

'use strict';

/* ══════════════════════════════════════════════
   QUIZ DATA — 12 questions across 4 categories
══════════════════════════════════════════════ */
const QUESTIONS = [
  {
    category: 'Science',
    question: 'What is the speed of light in a vacuum?',
    options: ['300,000 km/s', '150,000 km/s', '450,000 km/s', '1,080,000 km/h'],
    answer: 0
  },
  {
    category: 'Science',
    question: 'Which element has the chemical symbol "Fe"?',
    options: ['Fluorine', 'Iron', 'Francium', 'Fermium'],
    answer: 1
  },
  {
    category: 'Science',
    question: 'What is the powerhouse of the cell?',
    options: ['Nucleus', 'Ribosome', 'Mitochondria', 'Golgi apparatus'],
    answer: 2
  },
  {
    category: 'Technology',
    question: 'What does "HTTP" stand for?',
    options: [
      'HyperText Transfer Protocol',
      'High Transfer Text Process',
      'Hyper Transfer Text Protocol',
      'HyperText Terminal Protocol'
    ],
    answer: 0
  },
  {
    category: 'Technology',
    question: 'Which data structure uses LIFO (Last In, First Out) order?',
    options: ['Queue', 'Linked List', 'Stack', 'Tree'],
    answer: 2
  },
  {
    category: 'Technology',
    question: 'What year was the World Wide Web invented?',
    options: ['1983', '1989', '1994', '1991'],
    answer: 1
  },
  {
    category: 'Geography',
    question: 'Which is the largest continent by area?',
    options: ['Africa', 'North America', 'Asia', 'Antarctica'],
    answer: 2
  },
  {
    category: 'Geography',
    question: 'Which river is the longest in the world?',
    options: ['Amazon', 'Nile', 'Yangtze', 'Mississippi'],
    answer: 1
  },
  {
    category: 'Geography',
    question: 'What is the capital city of Australia?',
    options: ['Sydney', 'Melbourne', 'Brisbane', 'Canberra'],
    answer: 3
  },
  {
    category: 'History',
    question: 'In which year did World War II end?',
    options: ['1943', '1944', '1945', '1946'],
    answer: 2
  },
  {
    category: 'History',
    question: 'Who was the first person to walk on the Moon?',
    options: ['Buzz Aldrin', 'Neil Armstrong', 'Yuri Gagarin', 'John Glenn'],
    answer: 1
  },
  {
    category: 'History',
    question: 'Which ancient wonder was located in Alexandria, Egypt?',
    options: ['The Colossus', 'Statue of Zeus', 'The Great Lighthouse', 'Hanging Gardens'],
    answer: 2
  }
];

const TIMER_SECONDS = 20;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

/* ══════════════════════════════════════════════
   SOUND ENGINE (Web Audio API — no files needed)
══════════════════════════════════════════════ */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new AudioCtx();
  return audioCtx;
}

function playTone(frequency, type, duration, gain = 0.18) {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.connect(vol);
    vol.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    vol.gain.setValueAtTime(gain, ctx.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch (_) { /* Audio not supported — silent fallback */ }
}

const SFX = {
  correct() {
    playTone(520, 'sine', 0.12);
    setTimeout(() => playTone(660, 'sine', 0.18), 80);
  },
  wrong() {
    playTone(220, 'sawtooth', 0.22, 0.12);
  },
  timeout() {
    playTone(180, 'square', 0.25, 0.08);
  },
  tick() {
    playTone(880, 'square', 0.04, 0.05);
  },
  complete() {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => playTone(f, 'sine', 0.3), i * 100)
    );
  }
};

/* ══════════════════════════════════════════════
   STATE
══════════════════════════════════════════════ */
let questions   = [];   // shuffled subset
let currentIdx  = 0;
let score       = 0;
let correct     = 0;
let wrong       = 0;
let skipped     = 0;
let answered    = false;
let timerID     = null;
let timeLeft    = TIMER_SECONDS;
let userAnswers = []; // {chosen: index|null, correct: index}

/* ══════════════════════════════════════════════
   DOM REFERENCES
══════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const screens = {
  start:  $('startScreen'),
  quiz:   $('quizScreen'),
  result: $('resultScreen'),
  review: $('reviewScreen')
};

const DOM = {
  themeToggle:  $('themeToggle'),
  startBtn:     $('startBtn'),
  nextBtn:      $('nextBtn'),
  nextBtnLabel: $('nextBtnLabel'),
  restartBtn:   $('restartBtn'),
  reviewBtn:    $('reviewBtn'),
  backBtn:      $('backBtn'),

  currentQ:     $('currentQ'),
  totalQ:       $('totalQ'),
  progressFill: $('progressFill'),
  categoryTag:  $('categoryTag'),
  questionText: $('questionText'),
  optionsGrid:  $('optionsGrid'),
  feedbackBanner:$('feedbackBanner'),
  feedbackIcon: $('feedbackIcon'),
  feedbackMsg:  $('feedbackMsg'),
  liveScore:    $('liveScore'),

  timerArc:     $('timerArc'),
  timerNum:     $('timerNum'),
  timerWrap:    $('timerWrap'),

  resultBadge:  $('resultBadge'),
  resultTitle:  $('resultTitle'),
  resultSubtitle:$('resultSubtitle'),
  scorePct:     $('scorePct'),
  scoreFrac:    $('scoreFrac'),
  scoreRingFill:$('scoreRingFill'),
  statCorrect:  $('statCorrect'),
  statWrong:    $('statWrong'),
  statSkipped:  $('statSkipped'),
  reviewList:   $('reviewList')
};

/* Arc constants */
const ARC_FULL = 2 * Math.PI * 22; // ≈138.2 — matches SVG r=22

/* ══════════════════════════════════════════════
   UTILITIES
══════════════════════════════════════════════ */

/** Fisher–Yates shuffle (in-place) */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.add('hidden'));
  screens[name].classList.remove('hidden');
  screens[name].querySelector('.card').classList.add('screen-enter');
  setTimeout(() => screens[name].querySelector('.card').classList.remove('screen-enter'), 400);
}

/* ══════════════════════════════════════════════
   TIMER
══════════════════════════════════════════════ */
function startTimer() {
  timeLeft = TIMER_SECONDS;
  updateTimerUI();

  timerID = setInterval(() => {
    timeLeft--;
    updateTimerUI();

    /* Tick sound in last 5 seconds */
    if (timeLeft <= 5 && timeLeft > 0) SFX.tick();

    if (timeLeft <= 0) {
      clearInterval(timerID);
      handleTimeout();
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(timerID);
  timerID = null;
}

function updateTimerUI() {
  const ratio = timeLeft / TIMER_SECONDS;
  const offset = ARC_FULL * (1 - ratio);

  DOM.timerArc.style.strokeDashoffset = offset;
  DOM.timerNum.textContent = timeLeft;

  /* Color transitions: green → amber → red */
  DOM.timerArc.classList.remove('urgent', 'critical');
  if (timeLeft <= 5)  DOM.timerArc.classList.add('critical');
  else if (timeLeft <= 10) DOM.timerArc.classList.add('urgent');
}

/* ══════════════════════════════════════════════
   QUESTION RENDERING
══════════════════════════════════════════════ */
function loadQuestion() {
  answered = false;
  const q = questions[currentIdx];
  const total = questions.length;

  /* Header */
  DOM.currentQ.textContent = currentIdx + 1;
  DOM.totalQ.textContent   = total;
  DOM.progressFill.style.width = `${(currentIdx / total) * 100}%`;
  DOM.categoryTag.textContent  = q.category;
  DOM.questionText.textContent = q.question;

  /* Next button label */
  DOM.nextBtnLabel.textContent = currentIdx === total - 1 ? 'See Results' : 'Next Question';

  /* Hide feedback and next */
  DOM.feedbackBanner.classList.add('hidden');
  DOM.feedbackBanner.className = 'feedback-banner hidden';
  DOM.nextBtn.classList.add('hidden');

  /* Render options */
  DOM.optionsGrid.innerHTML = '';
  q.options.forEach((text, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `
      <span class="option-letter">${OPTION_LETTERS[i]}</span>
      <span class="option-text">${text}</span>
    `;
    btn.addEventListener('click', () => selectAnswer(i, btn));
    /* Track ripple position */
    btn.addEventListener('mousemove', e => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--rx', `${((e.clientX - r.left) / r.width) * 100}%`);
      btn.style.setProperty('--ry', `${((e.clientY - r.top)  / r.height) * 100}%`);
    });
    DOM.optionsGrid.appendChild(btn);
  });

  startTimer();
}

/* ══════════════════════════════════════════════
   ANSWER HANDLING
══════════════════════════════════════════════ */
function selectAnswer(chosenIdx, clickedBtn) {
  if (answered) return;
  answered = true;
  stopTimer();

  const q = questions[currentIdx];
  const isCorrect = chosenIdx === q.answer;
  const allBtns = DOM.optionsGrid.querySelectorAll('.option-btn');

  /* Record answer */
  userAnswers.push({ chosen: chosenIdx, correct: q.answer });

  /* Highlight chosen */
  clickedBtn.classList.add('selected');

  /* Brief pause then reveal */
  setTimeout(() => {
    allBtns.forEach(btn => btn.disabled = true);

    /* Show correct answer */
    allBtns[q.answer].classList.add('correct');

    if (isCorrect) {
      score += 10;
      correct++;
      SFX.correct();
      showFeedback('correct', '✅', 'Correct! Well done.');
      /* Animate score counter */
      animateScore();
    } else {
      wrong++;
      clickedBtn.classList.add('wrong');
      SFX.wrong();
      showFeedback('wrong', '❌', `Wrong! Correct: "${q.options[q.answer]}"`);
    }

    DOM.nextBtn.classList.remove('hidden');
  }, 150);
}

function handleTimeout() {
  if (answered) return;
  answered = true;

  const q = questions[currentIdx];
  const allBtns = DOM.optionsGrid.querySelectorAll('.option-btn');

  userAnswers.push({ chosen: null, correct: q.answer });
  skipped++;

  allBtns.forEach(btn => btn.disabled = true);
  allBtns[q.answer].classList.add('correct');

  SFX.timeout();
  showFeedback('timeout', '⏱', `Time\'s up! The answer was "${q.options[q.answer]}"`);
  DOM.nextBtn.classList.remove('hidden');
}

function showFeedback(type, icon, msg) {
  DOM.feedbackIcon.textContent = icon;
  DOM.feedbackMsg.textContent  = msg;
  DOM.feedbackBanner.className = `feedback-banner ${type}-fb`;
}

function animateScore() {
  DOM.liveScore.style.transform = 'scale(1.3)';
  setTimeout(() => {
    DOM.liveScore.textContent = score;
    DOM.liveScore.style.transform = 'scale(1)';
  }, 100);
}

/* ══════════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════════ */
function nextQuestion() {
  currentIdx++;
  if (currentIdx >= questions.length) {
    showResults();
  } else {
    loadQuestion();
  }
}

/* ══════════════════════════════════════════════
   RESULTS
══════════════════════════════════════════════ */
function showResults() {
  stopTimer();
  const total  = questions.length;
  const pct    = Math.round((correct / total) * 100);

  /* Progress bar to 100% */
  DOM.progressFill.style.width = '100%';

  showScreen('result');

  /* Badge + message */
  let badge, title, subtitle;
  if (pct === 100)      { badge = '🏆'; title = 'Perfect Score!';  subtitle = 'Absolutely flawless. You\'re a genius!'; }
  else if (pct >= 80)   { badge = '🌟'; title = 'Excellent!';      subtitle = 'Outstanding performance. Keep it up!'; }
  else if (pct >= 60)   { badge = '👍'; title = 'Good Job!';        subtitle = 'Solid result — a little more study and you\'ll ace it.'; }
  else if (pct >= 40)   { badge = '📚'; title = 'Keep Learning!';   subtitle = 'Not bad, but there\'s room to improve.'; }
  else                   { badge = '💪'; title = 'Try Again!';       subtitle = 'Don\'t give up — practice makes perfect.'; }

  DOM.resultBadge.textContent     = badge;
  DOM.resultTitle.textContent     = title;
  DOM.resultSubtitle.textContent  = subtitle;
  DOM.scorePct.textContent        = `${pct}%`;
  DOM.scoreFrac.textContent       = `${correct}/${total}`;
  DOM.statCorrect.textContent     = correct;
  DOM.statWrong.textContent       = wrong;
  DOM.statSkipped.textContent     = skipped;

  /* Animate score ring */
  const circumference = 2 * Math.PI * 50; // r=50
  const offset = circumference - (pct / 100) * circumference;
  requestAnimationFrame(() => {
    DOM.scoreRingFill.style.strokeDashoffset = offset;
  });

  SFX.complete();
}

/* ══════════════════════════════════════════════
   REVIEW SCREEN
══════════════════════════════════════════════ */
function showReview() {
  DOM.reviewList.innerHTML = '';

  questions.forEach((q, i) => {
    const ua = userAnswers[i];
    const wasCorrect = ua.chosen === ua.correct;
    const wasSkipped = ua.chosen === null;

    const cls = wasCorrect ? 'r-correct' : wasSkipped ? 'r-skipped' : 'r-wrong';
    const yourTxt = wasSkipped
      ? '⏱ Skipped (timed out)'
      : `${wasCorrect ? '✅' : '❌'} Your answer: ${q.options[ua.chosen]}`;

    const item = document.createElement('div');
    item.className = `review-item ${cls}`;
    item.innerHTML = `
      <div class="review-q-num">Q${i + 1} · ${q.category}</div>
      <div class="review-q">${q.question}</div>
      <div class="review-answers">
        <span class="review-your ${wasCorrect ? 'correct' : wasSkipped ? 'skipped' : 'wrong'}">${yourTxt}</span>
        ${!wasCorrect ? `<span class="review-correct-ans">✅ Correct: ${q.options[ua.correct]}</span>` : ''}
      </div>
    `;
    DOM.reviewList.appendChild(item);
  });

  showScreen('review');
}

/* ══════════════════════════════════════════════
   QUIZ INIT / RESTART
══════════════════════════════════════════════ */
function initQuiz() {
  /* Reset state */
  currentIdx  = 0;
  score       = 0;
  correct     = 0;
  wrong       = 0;
  skipped     = 0;
  answered    = false;
  userAnswers = [];

  /* Reset live score display */
  DOM.liveScore.textContent = '0';
  DOM.progressFill.style.width = '0%';

  /* Shuffle questions */
  questions = shuffle([...QUESTIONS]);

  showScreen('quiz');
  loadQuestion();
}

/* ══════════════════════════════════════════════
   DARK / LIGHT TOGGLE
══════════════════════════════════════════════ */
function initTheme() {
  const saved = localStorage.getItem('quizTheme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  DOM.themeToggle.querySelector('.toggle-icon').textContent = saved === 'dark' ? '🌙' : '☀️';
}

DOM.themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  DOM.themeToggle.querySelector('.toggle-icon').textContent = next === 'dark' ? '🌙' : '☀️';
  localStorage.setItem('quizTheme', next);
});

/* ══════════════════════════════════════════════
   EVENT LISTENERS
══════════════════════════════════════════════ */
DOM.startBtn.addEventListener('click', initQuiz);

DOM.nextBtn.addEventListener('click', nextQuestion);

DOM.restartBtn.addEventListener('click', initQuiz);

DOM.reviewBtn.addEventListener('click', showReview);

DOM.backBtn.addEventListener('click', () => showScreen('result'));

/* Keyboard navigation */
document.addEventListener('keydown', e => {
  /* 1–4 selects answer option */
  if (['1','2','3','4'].includes(e.key)) {
    const idx = parseInt(e.key) - 1;
    const btns = DOM.optionsGrid.querySelectorAll('.option-btn');
    if (btns[idx] && !answered) btns[idx].click();
  }
  /* Enter / Space advances when Next is visible */
  if ((e.key === 'Enter' || e.key === ' ') && !DOM.nextBtn.classList.contains('hidden')) {
    e.preventDefault();
    DOM.nextBtn.click();
  }
});

/* ══════════════════════════════════════════════
   BOOT
══════════════════════════════════════════════ */
initTheme();
showScreen('start');
