const Eap = (() => {
  'use strict';
  const count = 25;
  const validId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,47}$/.test(value);
  const present = value => typeof value === 'string' && value.trim().length > 0;
  const levels = [
    { key: 'c1', label: 'C1', advice: 'Ready for the EAP course.' },
    { key: 'strongB2', label: 'Strong B2', advice: 'Ready for the EAP course.' },
    { key: 'shakyB2', label: 'Shaky B2', advice: 'Ready for the EAP course. Some review before the course may help.' },
    { key: null, label: 'Below B2', advice: 'Additional English training is recommended before the EAP course.' }
  ];

  function normalise(value, caseSensitive) {
    const text = value.normalize('NFC').replace(/[‘’]/g, "'").replace(/[‐‑]/g, '-')
      .trim().replace(/\s+/g, ' ');
    return caseSensitive ? text : text.toLowerCase();
  }

  function validate(test) {
    function require(condition, message) {
      if (!condition) throw new Error(message);
    }
    require(test?.schemaVersion === 1, 'Use a source JSON file with schemaVersion 1.');
    require(validId(test.id), 'Enter a test ID using 1–48 lowercase letters, digits, hyphens or underscores. Start with a letter or digit.');
    require(present(test.title), 'Enter a title.');
    require(Number.isInteger(test.durationMinutes) && test.durationMinutes >= 1 && test.durationMinutes <= 180,
      'Enter a time limit between 1 and 180 minutes.');
    require(typeof test.review?.showMissedQuestions === 'boolean' &&
      typeof test.review?.showCorrectAnswers === 'boolean', 'Set both review options.');
    const cuts = test.cutScores;
    require([cuts?.shakyB2, cuts?.strongB2, cuts?.c1].every(Number.isInteger) &&
      0 < cuts.shakyB2 && cuts.shakyB2 < cuts.strongB2 && cuts.strongB2 < cuts.c1 && cuts.c1 <= count,
    'Cut scores must be whole numbers in ascending order between 1 and 25.');
    require(Array.isArray(test.passages), 'Provide a passages array.');
    const passageIds = new Set();
    for (const passage of test.passages) {
      require(validId(passage?.id) && !passageIds.has(passage.id), 'Each passage needs a unique valid ID.');
      require(present(passage.title) && present(passage.text), 'Each passage needs a title and text.');
      passageIds.add(passage.id);
    }
    require(Array.isArray(test.questions) && test.questions.length === count, 'Each test must contain exactly 25 questions.');
    const questionIds = new Set();
    test.questions.forEach((q, i) => {
      const item = `Question ${i + 1}`;
      require(validId(q?.id) && !questionIds.has(q.id), `${item} needs a unique valid ID.`);
      questionIds.add(q.id);
      require(present(q.prompt), `${item} needs a prompt.`);
      require(q.explanation === undefined || typeof q.explanation === 'string', `${item} has an invalid explanation.`);
      require(q.passageId === undefined || passageIds.has(q.passageId), `${item} references an unknown passage.`);
      if (q.type === 'choice') {
        require(Array.isArray(q.choices) && q.choices.length >= 2 && q.choices.every(present),
          `${item} needs at least two choices.`);
        require(new Set(q.choices.map(answer => normalise(answer, false))).size === q.choices.length,
          `${item} contains duplicate choices.`);
        require(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.choices.length,
          `${item} needs a correct choice.`);
      } else {
        require(q.type === 'input', `${item} has an unsupported question type.`);
        require(Array.isArray(q.accepted) && q.accepted.length > 0 && q.accepted.every(present),
          `${item} needs at least one accepted answer.`);
        require(typeof q.caseSensitive === 'boolean', `${item} needs a case-sensitivity setting.`);
      }
    });
    return test;
  }

  function xor(bytes, id) {
    const key = new TextEncoder().encode(id);
    return bytes.map((byte, i) => byte ^ key[i % key.length]);
  }

  function encode(test) {
    validate(test);
    const bytes = xor(new TextEncoder().encode(JSON.stringify(test)), test.id);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return JSON.stringify({ schemaVersion: 1, payload: btoa(binary) }) + '\n';
  }

  function decode(id, data) {
    if (!validId(id) || data?.schemaVersion !== 1 || typeof data.payload !== 'string') {
      throw new Error('This test package is invalid.');
    }
    const bytes = Uint8Array.from(atob(data.payload), c => c.charCodeAt(0));
    const test = validate(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(xor(bytes, id))));
    if (test.id !== id) throw new Error('The package ID does not match the selected test.');
    return test;
  }

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function answered(q, value) {
    return q.type === 'choice' ? Number.isInteger(value) && value >= 0 && value < q.choices.length :
      typeof value === 'string' && value.trim() !== '';
  }

  function correct(q, value) {
    if (!answered(q, value)) return false;
    if (q.type === 'choice') return value === q.correctIndex;
    return q.accepted.some(answer => normalise(answer, q.caseSensitive) === normalise(value, q.caseSensitive));
  }

  function estimate(test, score) {
    return levels.find(level => level.key === null || score >= test.cutScores[level.key]);
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  }

  function fingerprint(value) {
    let hash = 2166136261;
    for (const char of value) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return (hash >>> 0).toString(36);
  }

  return { count, validId, validate, encode, decode, shuffle, correct, answered, estimate, el, fingerprint };
})();
