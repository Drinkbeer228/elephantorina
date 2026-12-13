import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATION_PROGRESS_KEY,
  TRAINERS,
  createTrainerSession,
  formatMentorNote,
  formatOptionFeedback,
  getCompletionVerdict,
  getStandLabels,
  getTrainer,
  goToTrainerCase,
  loadTrainerRecords,
  saveTrainerCompletion,
  selectTrainerOption,
  sendTrainerCloseRequest,
  summarizeTrainer,
} from './trainers';

const WEB_LEAK_RE = /(?:сайт|браузер|вкладк|страниц|приложени|интернет|клик|ссылк|онлайн|сервер|веб|https?:\/\/)/i;
const CHARACTER_NAME_RE = /борис|сергеевич/i;

test('три тренажёра павильона заполнены корректно и без дублей id', () => {
  assert.equal(TRAINERS.length, 3);
  const caseIds = new Set<string>();
  for (const t of TRAINERS) {
    assert.ok(t.cases.length >= 4, `${t.id} should have at least 4 cases`);
    for (const c of t.cases) {
      assert.ok(!caseIds.has(c.id), `duplicate case id: ${c.id}`);
      caseIds.add(c.id);
      assert.ok(c.options.length >= 3, `${c.id} should have 3+ options`);
      assert.ok(c.correctIndex >= 0 && c.correctIndex < c.options.length);
      assert.ok(c.summaryNote.includes(' ') && c.summaryNote.length > 20);
      assert.ok(c.options[c.correctIndex]!.feedback.length > 20);
    }
  }
});

test('в автономном режиме нет упоминаний персонажа, а в режиме станции присутствует Борис Сергеевич', () => {
  const standaloneLabels = getStandLabels(false);
  assert.equal(standaloneLabels.protocolHeading, 'Протокол кипера');
  assert.equal(standaloneLabels.cueLabel, 'Разбор ситуации');
  assert.match(standaloneLabels.feedbackOk, /Методический комментарий/i);
  assert.equal(CHARACTER_NAME_RE.test(JSON.stringify(standaloneLabels)), false);

  for (const s of [0, 60, 100]) {
    const verdict = getCompletionVerdict(s, false);
    assert.equal(CHARACTER_NAME_RE.test(verdict), false);
    assert.match(verdict, /Методический комментарий/);

    const stationVerdict = getCompletionVerdict(s, true);
    assert.match(stationVerdict, /Борис Сергеевич/);
  }

  for (const t of TRAINERS) {
    const standaloneTexts: string[] = [
      t.title,
      t.subtitle,
      t.stage,
      t.mentorNote,
      formatMentorNote(t.mentorNote, false),
    ];
    for (const c of t.cases) {
      standaloneTexts.push(
        c.stageTag,
        c.title,
        c.diagramCaption,
        c.observationCue,
        c.situation,
        c.summaryNote,
      );
      for (const o of c.options) {
        standaloneTexts.push(o.label, o.feedback, formatOptionFeedback(o.feedback, false));
      }
    }
    for (const text of standaloneTexts) {
      assert.equal(CHARACTER_NAME_RE.test(text), false, `character leak in standalone mode (${t.id}): ${text}`);
    }

    assert.match(formatMentorNote(t.mentorNote, true), /Борис Сергеевич/);
    assert.match(formatOptionFeedback(t.cases[0]!.options[0]!.feedback, true), /Борис Сергеевич/);
  }

  const stationLabels = getStandLabels(true);
  assert.match(stationLabels.heading, /Борисом Сергеевичем/);
  assert.match(stationLabels.feedbackOk, /Бориса Сергеевича/);
});

test('тренажёры покрывают обязательные темы стажировки 3–4 этапов', () => {
  const ethoText = JSON.stringify(getTrainer('ethogram-body-signals'));
  assert.match(ethoText, /тревожное замирание/i);
  assert.match(ethoText, /хобот-перископ/i);
  assert.match(ethoText, /дневной отдых стоя/i);
  assert.match(ethoText, /смещённую активность|смещённая активность/i);
  assert.match(ethoText, /хобот в рот/i);

  const rotText = JSON.stringify(getTrainer('pc-rotation-safety'));
  assert.match(rotText, /шлюз/i);
  assert.match(rotText, /хвост прошёл/i);
  assert.match(rotText, /со спины|сзади/i);
  assert.match(rotText, /инвентарь/i);
  assert.match(rotText, /стресс/i);

  const coproText = JSON.stringify(getTrainer('coprology-diet-diagnostics'));
  assert.match(coproText, /20 мм/);
  assert.match(coproText, /моляр/i);
  assert.match(coproText, /сух/i);
  assert.match(coproText, /водопо/i);
  assert.match(coproText, /закисление/i);
  assert.match(coproText, /кислым/i);
  assert.match(coproText, /корнеплод/i);
});

test('в текстах тренажёров нет веб-терминов и внешних адресов', () => {
  for (const t of TRAINERS) {
    const fields: string[] = [t.title, t.subtitle, t.stage, t.mentorNote];
    for (const c of t.cases) {
      fields.push(c.stageTag, c.title, c.diagramCaption, c.observationCue, c.situation, c.summaryNote);
      for (const o of c.options) fields.push(o.label, o.feedback);
    }
    for (const text of fields) {
      assert.equal(WEB_LEAK_RE.test(text), false, `web-leak in trainer ${t.id}: ${text}`);
    }
  }
});

test('подсчёт балла 0–100 и список допущенных ошибок', () => {
  const trainer = getTrainer('ethogram-body-signals')!;
  let session = createTrainerSession(trainer);
  // Кейс 0 — ошибочный выбор, остальные — верные.
  const wrongIdx = (trainer.cases[0]!.correctIndex + 1) % trainer.cases[0]!.options.length;
  session = selectTrainerOption(session, wrongIdx);
  // Повторный выбор не меняет первый ответ.
  session = selectTrainerOption(session, trainer.cases[0]!.correctIndex);
  assert.equal(session.picks[0], wrongIdx);

  for (let i = 1; i < trainer.cases.length; i++) {
    session = goToTrainerCase(session, i);
    session = selectTrainerOption(session, trainer.cases[i]!.correctIndex);
  }

  const summary = summarizeTrainer(session);
  const expectedScore = Math.round(((trainer.cases.length - 1) / trainer.cases.length) * 100);
  assert.equal(summary.score, expectedScore);
  assert.equal(summary.correct, trainer.cases.length - 1);
  assert.equal(summary.mistakes.length, 1);
  assert.equal(summary.mistakes[0]!.caseId, trainer.cases[0]!.id);
  assert.equal(summary.mistakes[0]!.chosenLabel, trainer.cases[0]!.options[wrongIdx]!.label);
  assert.equal(summary.mistakes[0]!.correctLabel, trainer.cases[0]!.options[trainer.cases[0]!.correctIndex]!.label);
});

test('saveTrainerCompletion пишет ers.progress/1 в ers_progress_v1:elephantorina со статусом done и числовым score', () => {
  const mem = new Map<string, string>();
  mem.set(
    STATION_PROGRESS_KEY,
    JSON.stringify({
      schema: 'ers.progress/1',
      module: 'elephantorina',
      updatedAt: '2026-11-14T10:00:00.000Z',
      items: {
        'anatomy/trunk': { kind: 'quiz', status: 'done', score: 90, at: '2026-11-14T10:00:00.000Z', ref: { book: 'anatomy/trunk' } },
      },
    }),
  );

  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
  };

  saveTrainerCompletion('pc-rotation-safety', 80, '2026-11-15T06:15:00.000Z', storage);

  const records = loadTrainerRecords(storage);
  assert.equal(records['pc-rotation-safety']?.score, 80);

  const station = JSON.parse(mem.get(STATION_PROGRESS_KEY)!);
  assert.equal(station.schema, 'ers.progress/1');
  assert.equal(station.module, 'elephantorina');
  assert.equal(station.updatedAt, '2026-11-15T06:15:00.000Z');
  assert.equal(station.items['anatomy/trunk'].status, 'done');
  assert.deepEqual(station.items['pc-rotation-safety'], {
    kind: 'scenario',
    status: 'done',
    score: 80,
    at: '2026-11-15T06:15:00.000Z',
    ref: { trainer: 'pc-rotation-safety' },
  });
});

test('sendTrainerCloseRequest отправляет postMessage({ type: "ers:close-request" }, origin)', () => {
  const calls: Array<{ msg: unknown; origin: string }> = [];
  const ok = sendTrainerCloseRequest(
    { postMessage: (msg, origin) => calls.push({ msg, origin }) },
    'https://station.local',
  );
  assert.equal(ok, true);
  assert.deepEqual(calls, [{ msg: { type: 'ers:close-request' }, origin: 'https://station.local' }]);
});

test('длины вариантов ответа выровнены: правильный ответ нельзя угадать по объёму текста', () => {
  let correctIsStrictLongest = 0;
  for (const t of TRAINERS) {
    for (const c of t.cases) {
      const lens = c.options.map((o) => o.label.length);
      const min = Math.min(...lens);
      const max = Math.max(...lens);
      assert.ok(
        max / min <= 1.3,
        `${t.id}/${c.id}: option length spread too wide (${min}..${max})`,
      );
      const correctLen = lens[c.correctIndex]!;
      const maxDistractor = Math.max(...lens.filter((_, i) => i !== c.correctIndex));
      if (correctLen > maxDistractor) correctIsStrictLongest++;
    }
  }
  // Правильный вариант не доминирует как «всегда самый длинный» (меньше половины кейсов).
  assert.ok(correctIsStrictLongest <= 7, `correct option is strictly longest in ${correctIsStrictLongest}/15 cases`);
});

test('перемешивание вариантов распределяет правильный ответ по разным позициям и меняется при повторе', async () => {
  const { optionOrder } = await import('../site/logic');
  const positions = new Set<number>();
  let changedOnRetry = 0;
  for (const t of TRAINERS) {
    for (const c of t.cases) {
      const order0 = optionOrder(`${t.id}:${c.id}`, c.options.length, 0);
      const order1 = optionOrder(`${t.id}:${c.id}`, c.options.length, 1);
      assert.deepEqual([...order0].sort((a, b) => a - b), c.options.map((_, i) => i));
      positions.add(order0.indexOf(c.correctIndex));
      if (order0.join(',') !== order1.join(',')) changedOnRetry++;
    }
  }
  assert.ok(positions.has(0) && positions.has(1) && positions.has(2), `expected correct option across positions 0, 1, 2; got ${[...positions]}`);
  assert.ok(changedOnRetry >= 8, `expected retry attempt to change option order in most cases, changed: ${changedOnRetry}`);
});
