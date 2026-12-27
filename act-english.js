const actQuestionSets = new Map();

function registerActPassages(passages) {
  for (const [id, title, sentences, rows] of passages) {
    actQuestionSets.set(id, rows.map(([skill, target, prompt, choices, correct, explanation], index) => ({
      id: id + '-' + index, title, sentences, target, skill, prompt, choices, correct, explanation,
    })));
  }
}

registerActPassages(actPassages);
registerActPassages(actExamPassages);
for (const [skill, rows] of Object.entries(actDrills)) {
  actQuestionSets.set(skill, rows.map(([sentence, prompt, choices, correct, explanation], index) => ({
    id: skill + '-' + index, title: actSkills[skill][1], sentences: [sentence], target: 0,
    skill, prompt, choices, correct, explanation,
  })));
}

const actModes = {
  diagnostic: {title: 'Diagnostic', sets: ['repair', 'shade', 'radio']},
  seeds: {title: 'Seeds to Share', sets: ['seeds'], seconds: 210},
  murals: {title: 'A Wall with a History', sets: ['murals'], seconds: 210},
  exam: {title: 'Full English practice section', sets: actExamPassages.map(([id]) => id), seconds: 2100},
};
const actQuestionsById = new Map([...actQuestionSets.values()].flat().map(q => [q.id, q]));
let actScreen = 'home';

function actProgress() {
  if (!state.actEnglish || typeof state.actEnglish !== 'object' || Array.isArray(state.actEnglish)) {
    state.actEnglish = {};
  }
  const progress = state.actEnglish;
  progress.seen ??= {};
  progress.due ??= {};
  return progress;
}

function actReviewQuestions() {
  const progress = actProgress();
  const practice = [...Object.keys(actSkills), 'seeds', 'murals'].flatMap(id => actQuestionSets.get(id));
  return Object.keys(actSkills).filter(skill => progress.due[skill] <= practiceDay()).flatMap(skill => {
    const questions = practice.filter(question => question.skill === skill);
    questions.sort((a,b) => (progress.seen[a.id] || 0) - (progress.seen[b.id] || 0));
    return questions.slice(0,2);
  });
}

function actClock(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0');
}

function actHome() {
  const {run, latest, bestExam} = actProgress();
  const due = actReviewQuestions().length;
  const mixedCards = ['seeds','murals'].map(id => {
    const mode = actModes[id];
    return `<article class="batch"><h3>${E(mode.title)}</h3><p>5 questions · 3:30 timed option</p>
      <div class="batch-actions"><button class="btn secondary" data-act-start="${id}">Practice</button>
      <button class="btn secondary" data-act-start="${id}" data-act-timed>Timed practice</button></div></article>`;
  }).join('');
  return `<h1 class="page-title" tabindex="-1" data-act-focus="title">ACT English</h1>
    <p class="sub">Practice editing sentences and revising passages, then try a full timed section.</p>
    ${run ? `<section class="panel act-block"><h2>${E(run.title)}</h2>
      <p>${run.answers.filter(answer => answer !== null).length} of ${run.ids.length} answered${run.deadline ? ' · timer keeps running' : ''}</p>
      <button class="btn" data-act-action="resume">Resume practice</button></section>` : ''}
    <div class="batch-grid act-block">
      <article class="batch"><h3>Diagnostic</h3><p>15 questions across three passages. Find two skills to practice next.</p>
        <div class="batch-actions"><button class="btn" data-act-start="diagnostic">Start diagnostic</button></div></article>
      <article class="batch"><h3>Review misses and guesses</h3><p>${due ? due + ' questions ready based on your recent attempts.' : 'Skills you miss or flag as guesses come back the next day.'}</p>
        <div class="batch-actions"><button class="btn secondary" data-act-start="review" ${due ? '' : 'disabled'}>Start review</button>
        ${latest ? '<button class="btn secondary" data-act-action="results">Last results</button>' : ''}</div></article>
    </div>
    <h2>Skill drills</h2>
    <div class="batch-grid act-block">${Object.entries(actSkills).map(([id,[category,title,tip]]) => `
      <article class="batch"><div class="eyebrow">${E(category)}</div><h3>${E(title)}</h3><p>${E(tip)}</p>
      <div class="batch-actions"><button class="btn secondary" data-act-start="${id}">Start drill · 5 questions</button></div></article>`).join('')}</div>
    <h2>Mixed passages</h2><div class="batch-grid act-block">${mixedCards}</div>
    <section class="panel review-hero"><div><h2>Full English practice section</h2>
      <p>50 questions · 35 minutes${Number.isInteger(bestExam) ? ' · Best: ' + bestExam + '/50' : ''}</p></div>
      <button class="btn green" data-act-start="exam" data-act-timed>Start timed section</button></section>`;
}

function actPage() {
  if (actScreen === 'run' && actProgress().run) return actRunPage();
  if (actScreen === 'results' && actProgress().latest) return actResultsPage();
  return actHome();
}

function startAct(modeId, timed) {
  const progress = actProgress();
  const mode = actModes[modeId] || (actSkills[modeId] && {title: actSkills[modeId][1], sets: [modeId]});
  const questions = modeId === 'review' ? actReviewQuestions() : mode?.sets.flatMap(id => actQuestionSets.get(id));
  if (!questions?.length) return;
  if (progress.run && !confirm('Start a new ACT practice set? This replaces your unfinished set.')) return;
  const started = Date.now();
  progress.run = {
    modeId, title: mode?.title || 'Review misses and guesses', ids: questions.map(q => q.id), index: 0,
    answers: questions.map(() => null), flags: questions.map(() => false), started,
    deadline: timed && mode?.seconds ? started + mode.seconds * 1000 : null,
  };
  save();
  actScreen = 'run';
  renderAct('title');
}

function renderAct(focus = null) {
  render();
  if (focus) document.querySelector('[data-act-focus="' + focus + '"]')?.focus({preventScroll: focus !== 'title'});
}

function actPrompt(question) {
  return `<article class="panel act-passage" aria-label="Passage">
    <h2>${E(question.title)}</h2>
    <div class="act-passage-text">${question.sentences.map((sentence,index) =>
      index === question.target ? '<mark>' + E(sentence) + '</mark>' : E(sentence)
    ).join(' ')}</div></article>`;
}

function actExplanation(question, selected) {
  return `<div class="feedback ${selected === question.correct ? '' : 'miss'}" role="status">
    <strong>${selected === question.correct ? 'Correct' : 'Correct answer: ' + E(question.choices[question.correct])}</strong>
    <p>${E(question.explanation)}</p></div>`;
}

function actRunPage() {
  const run = actProgress().run;
  const {index, ids, answers, flags, deadline, modeId} = run;
  const question = actQuestionsById.get(ids[index]);
  const answered = answers.filter(answer => answer !== null).length;
  const locked = !deadline && modeId !== 'diagnostic' && answers[index] !== null;
  const flagged = flags[index];
  return `<section class="act-session">
    <button class="back" data-act-action="home">← ACT English</button>
    <h1 class="page-title" tabindex="-1" data-act-focus="title">${E(run.title)}</h1>
    <div class="act-controls">
      <div class="act-nav">
        <button class="btn secondary" data-act-action="previous" data-act-focus="previous" ${index === 0 ? 'disabled' : ''}>← Previous</button>
        <button class="btn secondary" data-act-action="next" data-act-focus="next" ${index === ids.length - 1 ? 'disabled' : ''}>Next →</button>
        <button class="btn" data-act-action="finish" data-act-focus="finish">Submit</button>
      </div>
      <p class="act-status">Question ${index+1} / ${ids.length} · ${answered} answered
        ${deadline ? ' · <strong id="act-clock" role="timer" aria-label="Time remaining">' + actClock(actSecondsLeft(run)) + '</strong>' : ''}</p>
    </div>
    <div class="act-question-grid">
      ${actPrompt(question)}
      <article class="panel act-question">
        <h2>${E(question.prompt)}</h2>
        <div class="answers">${question.choices.map((choice,i) => `
          <button class="answer ${locked && i === question.correct ? 'correct' : locked && i === answers[index] ? 'wrong' : ''}"
            data-act-choice="${i}" data-act-focus="choice-${i}" aria-pressed="${answers[index] === i}" ${locked ? 'disabled' : ''}>
            <span class="letter">${'ABCD'[i]}</span><span>${E(choice)}</span></button>`).join('')}</div>
        <button class="btn secondary" data-act-action="flag" data-act-focus="flag" aria-pressed="${flagged}">${flagged ? '★ Flagged as a guess' : '☆ Flag as a guess'}</button>
        ${locked ? actExplanation(question,answers[index]) : ''}
      </article>
    </div>
    <p class="keyboard">A–D or 1–4 to answer · ← and → to move between questions</p>
    <details class="act-jump"><summary>Jump to a question</summary>
      ${ids.map((_,i) => `<button class="tiny-btn" data-act-jump="${i}" ${i === index ? 'aria-current="step"' : ''}
        aria-label="Question ${i+1}, ${answers[i] === null ? 'unanswered' : 'answered'}${flags[i] ? ', flagged' : ''}">${i+1}${flags[i] ? ' ★' : ''}</button>`).join('')}
    </details>
  </section>`;
}

function actResultsPage() {
  const {latest} = actProgress();
  const items = latest.ids.map((id,i) => ({question:actQuestionsById.get(id), answer:latest.answers[i], flagged:latest.flags[i]}));
  const skills = Object.entries(actSkills).flatMap(([id,[category,title]]) => {
    const subset = items.filter(item => item.question.skill === id);
    if (!subset.length) return [];
    const correct = subset.filter(item => item.answer === item.question.correct).length;
    return [{id, title, category, total:subset.length, correct, needs:subset.filter(item => item.flagged || item.answer !== item.question.correct).length}];
  });
  const categories = [...new Set(skills.map(skill => skill.category))];
  const recommendations = skills.filter(skill => skill.needs)
    .sort((a,b) => b.needs / b.total - a.needs / a.total || b.needs - a.needs).slice(0,2);
  const answered = items.filter(item => item.answer !== null).length;
  const pace = answered ? ` · ${Math.round(latest.elapsed / answered)} sec per answered question on average` : '';
  return `<button class="back" data-act-action="home">← ACT English</button>
    <h1 class="page-title" tabindex="-1" data-act-focus="title">${E(latest.title)} results</h1>
    <p class="sub"><strong>${latest.correct} / ${items.length} correct</strong> · ${actClock(latest.elapsed)} elapsed${latest.expired ? ' · time expired' : ''} · ${items.length-answered} unanswered${pace}</p>
    ${recommendations.length ? `<section class="panel act-block"><h2>Practice next</h2><div class="batch-actions">
      ${recommendations.map(skill => `<button class="btn secondary" data-act-start="${skill.id}">${E(skill.title)}</button>`).join('')}
      </div></section>` : ''}
    <section class="batch-grid act-block">${categories.map(category => {
      const rows = skills.filter(skill => skill.category === category);
      const correct = rows.reduce((sum,skill) => sum + skill.correct,0);
      const total = rows.reduce((sum,skill) => sum + skill.total,0);
      return `<article class="batch"><h3>${E(category)} · ${correct}/${total}</h3>
        <ul>${rows.map(skill => `<li>${E(skill.title)} · ${skill.correct}/${skill.total}${skill.needs ? ' · ' + skill.needs + ' to review' : ''}</li>`).join('')}</ul></article>`;
    }).join('')}</section>
    <h2>Answer review</h2>
    <div class="act-review">${items.map(({question,answer,flagged},i) => `<details class="panel">
      <summary>${i+1}. ${E(actSkills[question.skill][1])} · ${answer === null ? 'Unanswered' : answer === question.correct ? 'Correct' : 'Incorrect'}${flagged ? ' · Flagged' : ''}</summary>
      ${actPrompt(question)}
      <p><strong>${E(question.prompt)}</strong></p>
      <p>Your answer: ${answer === null ? 'Unanswered' : E(question.choices[answer])}</p>
      ${actExplanation(question,answer)}
    </details>`).join('')}</div>`;
}

function actSecondsLeft(run) {
  return Math.max(0,Math.ceil((run.deadline - Date.now()) / 1000));
}

function finishAct(expired = false) {
  const progress = actProgress();
  const run = progress.run;
  if (!run) return;
  const missed = new Set();
  const practiced = new Set();
  let correct = 0;
  run.ids.forEach((id,index) => {
    const question = actQuestionsById.get(id);
    practiced.add(question.skill);
    if (run.answers[index] !== null) progress.seen[id] = Date.now();
    if (run.answers[index] === question.correct) correct++;
    if (run.answers[index] !== question.correct || run.flags[index]) missed.add(question.skill);
  });
  const tomorrow = practiceDay()+1;
  for (const skill of practiced) {
    if (missed.has(skill)) progress.due[skill] = tomorrow;
    else if (run.modeId === 'review') delete progress.due[skill];
  }
  const ended = expired ? run.deadline : Date.now();
  progress.latest = {...run, correct, expired, elapsed: Math.max(0,Math.floor((ended - run.started) / 1000))};
  if (run.modeId === 'exam') progress.bestExam = Math.max(progress.bestExam || 0,correct);
  delete progress.run;
  save();
  actScreen = 'results';
  renderAct('title');
}

function checkActDeadline(run) {
  if (!run.deadline || actSecondsLeft(run) > 0) return false;
  finishAct(true);
  return true;
}

function actChoose(run, choice) {
  if (!run.deadline && run.modeId !== 'diagnostic' && run.answers[run.index] !== null) return;
  run.answers[run.index] = choice;
  save();
  renderAct(run.deadline || run.modeId === 'diagnostic' ? 'choice-' + choice : run.index === run.ids.length - 1 ? 'finish' : 'next');
}

function actMove(run, index, focus) {
  if (index < 0 || index >= run.ids.length) return;
  run.index = index;
  save();
  renderAct(focus);
}

document.addEventListener('click', event => {
  if (view !== 'act') return;
  const button = event.target.closest('button');
  if (!button) return;
  const {actStart,actAction,actChoice,actJump} = button.dataset;
  if (actStart) { startAct(actStart,button.hasAttribute('data-act-timed')); return; }
  if (actAction === 'home' || actAction === 'results') {
    actScreen = actAction;
    renderAct('title');
    return;
  }
  const run = actProgress().run;
  if (!run || !(actAction || actChoice !== undefined || actJump !== undefined) || checkActDeadline(run)) return;
  if (actAction === 'resume') { actScreen = 'run'; renderAct('title'); }
  else if (actChoice !== undefined) actChoose(run,Number(actChoice));
  else if (actJump !== undefined) actMove(run,Number(actJump),'title');
  else if (actAction === 'previous') actMove(run,run.index-1,run.index===1?'next':'previous');
  else if (actAction === 'next') actMove(run,run.index+1,run.index===run.ids.length-2?'finish':'next');
  else if (actAction === 'flag') { run.flags[run.index] = !run.flags[run.index]; save(); renderAct('flag'); }
  else if (actAction === 'finish') {
    const remaining = run.answers.filter(answer => answer === null).length;
    if ((!remaining || confirm('Submit with ' + remaining + ' unanswered?')) && !checkActDeadline(run)) finishAct();
  }
});

document.addEventListener('keydown', event => {
  if (view !== 'act' || actScreen !== 'run' || event.ctrlKey || event.altKey || event.metaKey ||
    event.target.closest('input, textarea, select, dialog, .puzzle-panel, .puzzle-launch')) return;
  const run = actProgress().run;
  if (!run || checkActDeadline(run)) return;
  const key = event.key.toLowerCase();
  if (/^[a-d1-4]$/.test(key)) {
    event.preventDefault();
    if (!event.repeat) actChoose(run,'abcd'.includes(key) ? 'abcd'.indexOf(key) : Number(key)-1);
  } else if (key === 'arrowleft' || key === 'arrowright') {
    event.preventDefault();
    actMove(run,run.index+(key === 'arrowleft' ? -1 : 1),null);
  }
});

setInterval(() => {
  if (typeof view === 'undefined' || view !== 'act' || actScreen !== 'run') return;
  const run = actProgress().run;
  if (!run?.deadline || checkActDeadline(run)) return;
  const clock = document.getElementById('act-clock');
  if (clock) clock.textContent = actClock(actSecondsLeft(run));
}, 250);
