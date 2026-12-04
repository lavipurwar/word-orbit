const verbGroupDefinitions = [
  ["Criticizing and scolding", 'admonish berate carp censure chastise chide decry denounce deplore disparage harangue rail rebuke reproach reprove upbraid vituperate'],
  ["Insulting, offending, and upsetting", 'abase accost debase debauch deface defile demean denigrate deprecate deride desecrate disdain exasperate repulse vex vilify'],
  ["Persuading and spurring action", 'advocate beseech blandish cajole clamor coerce dissuade elicit espouse exhort foster goad induce instigate'],
  ["Encouraging, helping, and improving", 'abet ameliorate aspire attain burnish buttress catalyze complement cultivate emend emulate implement innovate inoculate inure nurture refurbish renovate'],
  ["Calming and easing", 'allay alleviate appease assuage enervate mitigate mollify palliate placate quell reconcile satiate'],
  ["Opposing, blocking, and controlling", 'avenge balk constrain contravene counteract deter discomfit dissent encumber fetter flout foil forestall impinge inhibit preclude prescribe proscribe subjugate transgress'],
  ["Agreeing, yielding, and letting go", 'abdicate abide abjure abort abstain accede acquiesce atone capitulate concede condone defer disavow dither expiate forsake repudiate vacillate'],
  ["Canceling, cutting, and clearing away", 'abate abridge abrogate annul curtail dispel efface expunge expurgate raze rescind retract revoke truncate wane'],
  ["Gathering, combining, and compressing", 'aggregate amalgamate annex cleave coagulate coalesce compound compress congeal consummate convene entail synthesize yoke'],
  ["Giving, assigning, and exchanging", 'allocate ascribe attribute bequeath compensate consecrate consign delegate dispatch enfranchise lavish reciprocate relegate'],
  ["Seizing, acquiring, and escaping", 'abduct abscond apprehend appropriate arrogate assail circumvent embezzle eschew forage pillage procure usurp'],
  ["Examining, judging, and understanding", 'analyze appraise ascertain assess calibrate canvas confound construe discern fathom obfuscate perplex resolve ruminate surmise'],
  ["Describing, showing, and revealing", 'accentuate adumbrate allege catalog chronicle delineate disclose divulge elucidate evince insinuate interject manifest promulgate recapitulate'],
  ["Claims, deception, and proof", 'beguile bilk concoct connive corroborate debunk dissemble exculpate exonerate fabricate implicate impute refute substantiate validate vindicate'],
  ["Admiring, enjoying, and celebrating", 'abhor captivate carouse cherish covet emote enamor enthrall exalt extol exult immerse relish revel revere rhapsodize stupefy venerate'],
  ["Creating, changing, and spreading", 'adorn aggrandize atrophy augment diffuse disperse disseminate dissipate distend embellish engender exacerbate incarnate inundate modulate permeate propagate refract stagnate transmute'],
  ["Movement and physical actions", 'buffet cavort elude excavate extricate oscillate regurgitate repose undulate wallow'],
];

let verbGroups, verbWords;

function initVerbs(words) {
  const verbsByName = new Map();
  for (const word of words) {
    const senses = word.senses.filter(sense => sense.pos === 'v.');
    if (senses.length) verbsByName.set(word.word, {...word, senses});
  }
  verbGroups = verbGroupDefinitions.map(([title, names]) => ({
    title,
    words: names.split(' ').map(name => verbsByName.get(name)),
  }));
  verbWords = verbGroups.flatMap(group => group.words);
}

function verbsPage() {
  return `<h1 class="page-title">Verbs by meaning</h1>${verbCards()}`;
}

function verbCards() {
  return `<p class="sub">Study ${verbWords.length} verbs in ${verbGroups.length} groups, then quiz yourself. This is separate from the 10-day plan.</p>
    <div class="batch-grid verb-groups">${verbGroups.map((group,index) => `<article class="batch verb-group">
      <div class="card-top"><span class="eyebrow">${group.words.length} VERBS</span></div>
      <h3>${E(group.title)}</h3>
      <p>${group.words.slice(0,3).map(word => E(word.word)).join(' · ')}…</p>
      <details>
        <summary>See all ${group.words.length} verbs</summary>
        <dl>${group.words.map(word => `<div><dt>${E(word.word)}</dt><dd>${word.senses.map(sense => E(sense.definition)).join('; ')}</dd></div>`).join('')}</dl>
      </details>
      <div class="batch-actions"><button class="btn secondary" data-verb-quiz="${index}" aria-label="Take the quiz for ${E(group.title)}">Take quiz</button></div>
    </article>`).join('')}</div>
    <section class="panel review-hero">
      <div><h2>All-verbs quiz</h2><p>One question per verb · ${verbWords.length} questions total.</p></div>
      <button class="btn green" data-verb-quiz="all">Start all-verbs quiz</button>
    </section>`;
}

function startVerbQuiz(groupId) {
  if (groupId === 'all') {
    startQuiz(verbWords,'verbs',null,'All-verbs quiz','verbs');
    return;
  }
  const group = verbGroups[Number(groupId)];
  if (group) startQuiz(group.words,'verbs',null,group.title,'verbs');
}
