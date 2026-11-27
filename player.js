'use strict';
const { el } = Eap;
const app = document.querySelector('#app');
const dialog = document.querySelector('#confirmation');
const testId = new URLSearchParams(location.search).get('testId');
let test;
let attempt;
let storageKey;
let interval;
let timer;
let timerNotice;
let questionPanel;
let navButtons;
let progress;
let warned = false;

function renderHome() {
  const links = ['A', 'B', 'C'].map(letter =>
    el('a', { class: 'panel form-card', href: `?testId=eap-${letter.toLowerCase()}` },
      el('h2', {}, `Form ${letter}`), el('span', { class: 'go' }, `Open Form ${letter} →`)));
  app.replaceChildren(
    el('section', { class: 'hero' }, el('p', { class: 'kicker' }, 'Pre-C1 course'),
      el('h1', {}, 'EAP placement test'),
      el('p', {}, 'Check your readiness for an English for Academic Purposes course with questions on grammar, academic vocabulary, research reading and interpretation. Use the form assigned by your teacher.')),
    el('nav', { class: 'grid forms', 'aria-label': 'Test forms' }, ...links));
}

async function load() {
  if (testId === null) return renderHome();
  if (!Eap.validId(testId)) return showError('This test link has an invalid ID.');
  try {
    const response = await fetch(`./data/tests/${testId}.eap.json`, { cache: 'no-cache' });
    if (response.status === 404) return showError('That test could not be found. Check the link from your teacher.');
    if (!response.ok) throw new Error('Test request failed');
    const packageData = await response.json();
    test = Eap.decode(testId, packageData);
    document.title = test.title;
    storageKey = `eap-placement:${testId}:${Eap.fingerprint(packageData.payload)}`;
    attempt = readAttempt();
    if (!attempt) return renderIntro();
    if (attempt.finished) return renderResult();
    if (Date.now() >= attempt.deadline) return finish(true);
    renderAttempt();
  } catch {
    showError(location.protocol === 'file:' ?
      'Open the student page on GitHub Pages or through a local web server.' :
      'The test could not be loaded. Refresh the page or check the link.');
  }
}

function showError(message) {
  app.replaceChildren(el('section', { class: 'panel' }, el('h1', {}, 'Test unavailable'),
    el('p', { role: 'alert' }, message), el('a', { href: './' }, 'View test forms')));
}

function readAttempt() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.order) || saved.order.length !== Eap.count ||
        new Set(saved.order).size !== Eap.count || !Number.isFinite(saved.deadline) ||
        !Number.isInteger(saved.current) || saved.current < 0 || saved.current >= Eap.count ||
        !saved.answers || !saved.options) return null;
    const valid = test.questions.every(q => saved.order.includes(q.id) && (q.type === 'input' ||
      (Array.isArray(saved.options[q.id]) && saved.options[q.id].length === q.choices.length &&
        new Set(saved.options[q.id]).size === q.choices.length &&
        saved.options[q.id].every(i => Number.isInteger(i) && i >= 0 && i < q.choices.length))));
    return valid ? saved : null;
  } catch {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(attempt));
  } catch {
    // The attempt still works in memory when storage is unavailable.
  }
}

function renderIntro() {
  const start = el('button', { type: 'button' }, 'Start timed test');
  start.addEventListener('click', startAttempt);
  app.replaceChildren(el('section', { class: 'hero' },
    el('p', { class: 'kicker' }, `${Eap.count} questions · ${test.durationMinutes} minutes`),
    el('h1', { tabindex: '-1' }, test.title),
    el('p', {}, 'Choose one option or type the response requested. You can skip questions and return to them before submitting. The timer starts when you select Start and submits your answers when time runs out.'),
    el('p', {}, 'Work independently and without reference materials for a useful placement estimate.'),
    el('div', { class: 'row wall' }, start, el('a', { href: './' }, 'All forms'))));
}

function startAttempt() {
  const choices = test.questions.filter(q => q.type === 'choice')
    .map(q => [q.id, Eap.shuffle(q.choices.map((_, i) => i))]);
  attempt = {
    deadline: Date.now() + test.durationMinutes * 60_000,
    current: 0,
    order: Eap.shuffle(test.questions.map(q => q.id)),
    options: Object.fromEntries(choices),
    answers: {}
  };
  warned = false;
  save();
  renderAttempt();
}

function orderedQuestions() {
  const lookup = new Map(test.questions.map(q => [q.id, q]));
  return attempt.order.map(id => lookup.get(id));
}

function checked(question) {
  return Eap.answered(question, attempt.answers[question.id]);
}

function renderAttempt() {
  timer = el('div', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining' });
  timerNotice = el('span', { class: 'sr-only', role: 'status' });
  questionPanel = el('section', { class: 'panel', 'aria-labelledby': 'question-heading' });
  progress = el('p', { class: 'muted small', role: 'status' });
  const submit = el('button', { type: 'button' }, 'Review & submit');
  submit.addEventListener('click', confirmSubmit);
  navButtons = orderedQuestions().map((_, i) => {
    const button = el('button', { type: 'button' }, String(i + 1));
    button.addEventListener('click', () => go(i));
    return button;
  });
  app.replaceChildren(
    el('div', { class: 'test-head row between' }, el('h1', {}, test.title), timer, timerNotice),
    el('div', { class: 'attempt-grid' }, questionPanel,
      el('nav', { class: 'panel', 'aria-label': 'Question navigator' },
        el('h2', {}, 'Your progress'), progress, el('div', { class: 'nav-grid' }, ...navButtons), submit)));
  renderQuestion();
  if (!updateTimer()) return;
  clearInterval(interval);
  interval = setInterval(updateTimer, 250);
}

function updateTimer() {
  const remaining = Math.max(0, Math.ceil((attempt.deadline - Date.now()) / 1000));
  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, '0');
  const value = `${String(minutes).padStart(2, '0')}:${seconds}`;
  if (timer.textContent !== value) timer.textContent = value;
  timer.classList.toggle('urgent', remaining <= 60);
  if (remaining > 0 && remaining <= 60 && !warned) {
    timerNotice.textContent = 'One minute or less remaining.';
    warned = true;
  }
  if (remaining === 0) finish(true);
  return remaining > 0;
}

function go(index) {
  if (Date.now() >= attempt.deadline) return finish(true);
  if (index < 0 || index >= Eap.count) return;
  attempt.current = index;
  save();
  renderQuestion();
}

function setAnswer(question, value) {
  if (Date.now() >= attempt.deadline) return finish(true);
  attempt.answers[question.id] = value;
  save();
  updateProgress();
}

function renderPassage(id) {
  const passage = test.passages.find(item => item.id === id);
  return el('aside', { class: 'passage', 'aria-label': 'Reading passage' },
    el('h3', {}, passage.title), el('p', {}, passage.text));
}

function renderQuestion() {
  const index = attempt.current;
  const question = orderedQuestions()[index];
  const selected = attempt.answers[question.id];
  const heading = el('h2', { id: 'question-heading', tabindex: '-1' }, question.prompt);
  const parts = [el('p', { class: 'kicker' }, `Question ${index + 1} of ${Eap.count}`)];
  if (question.passageId) parts.push(renderPassage(question.passageId));
  parts.push(heading);

  if (question.type === 'choice') {
    const options = attempt.options[question.id].map(i => {
      const input = el('input', { type: 'radio', name: 'choice' });
      input.checked = selected === i;
      input.addEventListener('change', () => setAnswer(question, i));
      return el('label', { class: 'option' }, input, el('span', {}, question.choices[i]));
    });
    parts.push(el('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': heading.id }, ...options));
  } else {
    const input = el('input', {
      id: 'answer', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      'aria-labelledby': heading.id
    });
    input.value = typeof selected === 'string' ? selected : '';
    input.addEventListener('input', () => setAnswer(question, input.value));
    parts.push(input);
  }

  const prev = el('button', { type: 'button', class: 'secondary' }, 'Previous');
  prev.disabled = index === 0;
  prev.addEventListener('click', () => go(index - 1));
  const next = el('button', { type: 'button' }, index === Eap.count - 1 ? 'Review & submit' : 'Next');
  next.addEventListener('click', () => index === Eap.count - 1 ? confirmSubmit() : go(index + 1));
  parts.push(el('div', { class: 'row between step-buttons' }, prev, next));
  questionPanel.replaceChildren(...parts);
  updateProgress();
  heading.focus({ preventScroll: true });
  // Keep the passage and prompt in view when moving between questions on mobile.
  questionPanel.scrollIntoView({ block: 'start' });
}

function updateProgress() {
  const questions = orderedQuestions();
  const total = questions.filter(checked).length;
  const text = `${total} of ${Eap.count} answered`;
  if (progress.textContent !== text) progress.textContent = text;
  navButtons.forEach((button, i) => {
    const done = checked(questions[i]);
    button.classList.toggle('done', done);
    button.setAttribute('aria-label', `Question ${i + 1}, ${done ? 'answered' : 'unanswered'}`);
    if (i === attempt.current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
}

function confirmSubmit() {
  if (Date.now() >= attempt.deadline) return finish(true);
  const missing = orderedQuestions().filter(q => !checked(q)).length;
  document.querySelector('#confirm-copy').textContent = missing ?
    `${missing} ${missing === 1 ? 'question is' : 'questions are'} unanswered. Unanswered questions earn zero points.` :
    'You have answered every question.';
  dialog.returnValue = 'cancel';
  dialog.showModal();
}

dialog.addEventListener('close', () => {
  if (dialog.returnValue === 'submit' && attempt && !attempt.finished) {
    finish(Date.now() >= attempt.deadline);
  }
});
document.addEventListener('visibilitychange', () => {
  if (attempt && !attempt.finished && timer) updateTimer();
});

function finish(timedOut) {
  if (attempt.finished) return;
  clearInterval(interval);
  attempt.finished = true;
  attempt.timedOut = timedOut;
  save();
  if (dialog.open) dialog.close('cancel');
  renderResult();
}

function renderResult() {
  const questions = orderedQuestions();
  const score = questions.filter(q => Eap.correct(q, attempt.answers[q.id])).length;
  const result = Eap.estimate(test, score);
  const heading = el('h1', { tabindex: '-1' }, result.label);
  const retake = el('button', { class: 'secondary', type: 'button' }, 'Start a new attempt');
  retake.addEventListener('click', renderIntro);
  app.replaceChildren(el('section', { class: 'hero' },
    el('p', { class: 'kicker' }, test.title), heading,
    el('div', { class: 'score serif' }, `${score} / ${Eap.count}`),
    el('p', {}, result.advice),
    ...(attempt.timedOut ? [el('p', { class: 'info' }, 'Time expired. Your saved answers were submitted.')] : []),
    el('p', { class: 'muted small' }, 'This is a course placement estimate based on this test.'),
    el('div', { class: 'row wall' }, retake, el('a', { href: './' }, 'All forms'))));
  if (test.review.showMissedQuestions || test.review.showCorrectAnswers) {
    app.append(renderReview(questions));
  }
  heading.focus();
}

function renderReview(questions) {
  const { showMissedQuestions, showCorrectAnswers } = test.review;
  const items = questions.flatMap((question, i) => {
    const value = attempt.answers[question.id];
    const correct = Eap.correct(question, value);
    if (showMissedQuestions && correct) return [];
    const response = !checked(question) ? 'Unanswered' : question.type === 'choice' ? question.choices[value] : value;
    const key = question.type === 'choice' ? question.choices[question.correctIndex] : question.accepted.join(' / ');
    const item = el('li', { value: String(i + 1) },
      el('h3', {}, question.prompt),
      ...(question.passageId ? [renderPassage(question.passageId)] : []),
      el('p', {}, el('strong', {}, 'Your response '), response),
      ...(showCorrectAnswers ? [el('p', {}, el('strong', {}, 'Accepted answer '), key)] : []),
      ...(showCorrectAnswers && question.explanation ? [el('p', { class: 'muted' }, question.explanation)] : []));
    return [item];
  });
  return el('section', { class: 'panel wall review' },
    el('h2', {}, showMissedQuestions ? 'Missed questions' : 'Answer key'),
    items.length ? el('ol', {}, ...items) : el('p', {}, 'You answered every question correctly.'));
}

load();
