/**
 * Страница для содержательной проверки курса: одна самодостаточная HTML-страница со всем курсом —
 * карточки, упражнения, варианты, разборы, источники и подтверждаемые ими утверждения.
 * Чистая функция: содержимое на входе, строка HTML на выходе. Содержание не меняет.
 */
import type { ContentSet, Course, Exercise, Source, SourceRef, Term } from './types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const para = (s: string) => s.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join('');
const BASIS: Record<string, string> = { full_text: 'полный текст', abstract: 'только аннотация', assessment: 'текст оценки МСОП', press_release: 'пресс-релиз' };
const LEVEL: Record<string, string> = { editorial: 'редакционная сверка', expert: 'экспертная рецензия' };

function sourceLine(s: Source): string {
  const link = s.doi ? `https://doi.org/${s.doi}` : s.url;
  return `<div class="src"><b id="${esc(s.id)}">${esc(s.citation ?? s.title)}</b>${link ? ` <a href="${esc(link)}">ссылка</a>` : ''}<div class="mut">Выходные данные: ${esc(s.checked_via ?? 'не проверены')} (${esc(s.checked_at ?? '—')}). Права: ${esc(s.rights)}.</div></div>`;
}

function refs(rs: SourceRef[], byId: Map<string, Source>): string {
  return `<ul class="refs">${rs
    .map((r) => {
      const s = byId.get(r.source_id);
      const name = s ? `${(s.authors ?? [])[0] ?? s.title}${s.year ? ' ' + s.year : ''}` : r.source_id;
      return `<li><a href="#${esc(r.source_id)}">${esc(name)}</a> <span class="tag">${esc(BASIS[r.basis ?? ''] ?? '—')}</span> ${esc(r.evidence_note ?? '')}</li>`;
    })
    .join('')}</ul>`;
}

function exercise(e: Exercise, n: number, byId: Map<string, Source>): string {
  const kindLabel = e.type === 'single_choice' ? 'Выбор ответа' : e.type === 'case_decision' ? 'Разбор случая' : 'Распределение по категориям';
  const head = `<div class="ex" id="${esc(e.id)}"><div class="exh"><span class="num">${n}</span><span class="kind">${kindLabel}</span><code>${esc(e.id)}</code></div>`;
  let body: string;
  if (e.type === 'single_choice') {
    body = `<div class="q">${esc(e.prompt)}</div><ol class="opts">${e.options
      .map((o, i) => `<li class="${i === e.correct_index ? 'ok' : 'no'}"><span class="mark ans">${i === e.correct_index ? '✓' : '✗'}</span><div>${esc(o)}${e.option_notes?.[i] ? `<div class="note ans">${esc(e.option_notes[i]!)}</div>` : ''}</div></li>`)
      .join('')}</ol><div class="expl ans"><b>Объяснение.</b> ${esc(e.explanation)}</div>`;
  } else if (e.type === 'case_decision') {
    body = `<div class="case"><b>${esc(e.title)}.</b> ${esc(e.situation)}</div><ol class="opts">${e.options
      .map((o) => `<li class="${o.correct ? 'ok' : 'no'}"><span class="mark ans">${o.correct ? '✓' : '✗'}</span><div>${esc(o.text)}<div class="note ans">${esc(o.feedback)}</div></div></li>`)
      .join('')}</ol>`;
  } else {
    const catName = new Map(e.categories.map((c) => [c.id, c.label]));
    body = `<div class="q">${esc(e.prompt)}</div><div class="mut">Категории: ${e.categories.map((c) => esc(c.label)).join(' · ')}</div><ol class="opts">${e.cards
      .map((c) => `<li class="ok"><span class="mark ans">→</span><div>${esc(c.text)}<div class="note ans"><b>${esc(catName.get(c.category_id) ?? c.category_id)}.</b> ${esc(c.feedback)}</div></div></li>`)
      .join('')}</ol>${e.explanation ? `<div class="expl ans"><b>Объяснение.</b> ${esc(e.explanation)}</div>` : ''}`;
  }
  const replaces = e.replaces?.length ? `<div class="mut">Заменяет старый черновик: ${e.replaces.map((r) => `<code>${esc(r)}</code>`).join(', ')}</div>` : '';
  return `${head}${body}${replaces}<details class="evid" open><summary>Источники и что они подтверждают</summary>${refs(e.source_refs, byId)}</details><label class="cm">Замечание<textarea data-id="${esc(e.id)}" placeholder="Ваше замечание к этому заданию"></textarea></label></div>`;
}

export function renderReviewPage(set: ContentSet, courseId: string): string {
  const course = set.courses.find((c) => c.id === courseId) as Course;
  const byId = new Map(set.sources.map((s) => [s.id, s]));
  const exs = new Map(set.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));
  const lessons = course.units.flatMap((u, ui) => u.lessons.map((l) => ({ u, ui, l })));
  const courseTermIds = new Set(lessons.flatMap(({ l }) => l.term_ids ?? []));
  const terms: Term[] = set.banks.flatMap((b) => b.file.terms).filter((t) => courseTermIds.has(t.id));
  const level = LEVEL[course.review.level ?? ''] ?? 'не указан';
  const nav = course.units.map((u) => `<div class="nu">${esc(u.title)}</div>${u.lessons.map((l) => `<a href="#${esc(l.id)}">${esc(l.title)}</a>`).join('')}`).join('') + '<div class="nu">Дополнительно</div><a href="#terms">Термины</a><a href="#sources">Источники</a><a href="#comments">Все замечания</a>';
  let exN = 0;
  const lessonHtml = lessons
    .map(({ u, l }, i) => {
      const cards = (l.intro_cards ?? []).map((c) => `<div class="card"><h4>${esc(c.heading)}</h4>${para(c.body)}</div>`).join('');
      const srcs = (l.source_ids ?? []).map((id) => { const s = byId.get(id); return `<a href="#${esc(id)}">${esc(s ? `${(s.authors ?? [])[0] ?? s.title} ${s.year}` : id)}</a>`; }).join(', ');
      return `<section class="lesson" id="${esc(l.id)}"><div class="mut">${esc(u.title)} · урок ${i + 1} из ${lessons.length}</div><h2>${esc(l.title)}</h2><div class="mut">Источники урока: ${srcs}</div><h3>Вводные карточки</h3><div class="cards">${cards}</div><h3>Упражнения (${l.exercise_ids.length})</h3>${l.exercise_ids.map((id) => exercise(exs.get(id)!, ++exN, byId)).join('')}</section>`;
    })
    .join('');
  const termHtml = terms.map((t) => `<div class="ex" id="${esc(t.id)}"><div class="exh"><span class="kind">Термин</span><code>${esc(t.id)}</code></div><div class="q">${esc(t.term)}</div><div>${esc(t.definition)}</div><details class="evid" open><summary>Источники</summary>${refs(t.source_refs, byId)}</details><label class="cm">Замечание<textarea data-id="${esc(t.id)}"></textarea></label></div>`).join('');
  const used = new Set<string>();
  for (const e of exs.values()) for (const r of e.source_refs) used.add(r.source_id);
  for (const c of course.sources) used.add(c.source_id);
  const srcHtml = course.sources.map((cs) => { const s = byId.get(cs.source_id)!; return `${sourceLine(s)}<div class="mut">Роль в курсе: ${cs.role === 'required' ? 'основной' : 'дополнительный'}</div>`; }).join('');
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Просмотр курса «${esc(course.title)}»</title><style>
:root{--ink:#2c302e;--mut:#6b706c;--g:#2e5a44;--t:#c86d51;--line:#d9d4c7;--bg:#f4f1ea}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,Segoe UI,Roboto,sans-serif;color:var(--ink);background:var(--bg)}
.wrap{display:grid;grid-template-columns:260px 1fr;min-height:100vh}
nav{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;padding:16px;border-right:1px solid var(--line);background:#fff}
nav a{display:block;padding:4px 0;color:var(--ink);text-decoration:none;font-size:14px}nav a:hover{color:var(--g)}
.nu{margin:14px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut)}
main{padding:24px 32px;max-width:900px}
h1{margin:0 0 6px}h2{margin:4px 0}h3{margin:22px 0 8px;color:var(--g)}
.mut{color:var(--mut);font-size:13px}.box{background:#fff;border:1px solid var(--line);border-left:5px solid var(--t);border-radius:10px;padding:12px 16px;margin:14px 0}
.lesson{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px 22px;margin:26px 0}
.cards{display:grid;gap:10px}.card{background:#f0f5f1;border-radius:10px;padding:8px 14px}.card h4{margin:2px 0}.card p{margin:4px 0}
.ex{border-top:1px solid var(--line);padding:14px 0}.exh{display:flex;gap:10px;align-items:center;font-size:13px;color:var(--mut)}
.num{background:var(--g);color:#fff;border-radius:50%;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;font-size:12px}
.kind{font-weight:700;color:var(--g)}code{font-size:12px;background:#f3f0e8;padding:1px 5px;border-radius:4px}
.q{font-size:17px;font-weight:600;margin:6px 0}.case{margin:6px 0}
.opts{list-style:none;padding:0;margin:8px 0}.opts li{display:flex;gap:10px;padding:8px 10px;border-radius:8px;margin:5px 0;border:1px solid var(--line)}
.opts li.ok{background:#e4f0e8;border-color:#9cc3ab}.mark{font-weight:700;width:18px}.ok .mark{color:var(--g)}.no .mark{color:var(--t)}
.note{font-size:13px;color:var(--mut);margin-top:2px}.expl{background:#faf7ef;border-radius:8px;padding:8px 12px;margin:8px 0}
.evid{margin:8px 0;font-size:14px}.evid summary{cursor:pointer;color:var(--g);font-weight:600}.refs{margin:6px 0;padding-left:20px}
.tag{font-size:11px;background:#ece7da;border-radius:10px;padding:1px 8px;margin:0 4px}
.src{margin:12px 0 2px}.cm{display:block;font-size:13px;color:var(--mut)}.cm textarea{display:block;width:100%;min-height:40px;margin-top:3px;font:inherit;padding:6px;border:1px solid var(--line);border-radius:8px}
.cm textarea:not(:placeholder-shown),.cm textarea:focus{min-height:70px}
.bar{position:sticky;top:0;background:var(--bg);padding:8px 0;z-index:2;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
button{font:inherit;padding:6px 12px;border:1px solid var(--g);background:var(--g);color:#fff;border-radius:8px;cursor:pointer}
body.hide .ans{display:none}body.hide .opts li{background:#fff;border-color:var(--line)}body.hide .opts li.ok{background:#fff}
pre{white-space:pre-wrap;background:#fff;border:1px solid var(--line);padding:10px;border-radius:8px}
@media(max-width:800px){.wrap{grid-template-columns:1fr}nav{position:static;height:auto}}
@media print{nav,.bar{display:none}.wrap{display:block}.lesson{break-inside:auto}.ex{break-inside:avoid}}
</style></head><body><div class="wrap"><nav>${nav}</nav><main>
<h1>Курс «${esc(course.title)}»: просмотр для проверки</h1>
<div class="mut">${esc(course.subtitle ?? '')} · ${lessons.length} уроков, ${exN || [...lessons].reduce((a, x) => a + x.l.exercise_ids.length, 0)} упражнений, ${terms.length} терминов · сгенерировано из <code>content/</code>, содержание не изменено</div>
<div class="box"><b>Что означает статус «проверено» (verified).</b> Уровень проверки у этого курса: <b>${esc(level)}</b>. Это сверка разработчиком утверждений с указанными источниками, при которой каждое задание связано с источником и пометкой, чем именно оно подтверждено. Это <b>не независимая экспертная рецензия</b> и не гарантия научной точности. Экспертная рецензия — отдельный, более высокий уровень (<code>expert</code>); пока он не присвоен. Пять статей сверены только по аннотации: пометка «только аннотация».</div>
<div class="bar"><label><input type="checkbox" id="show" checked> Показывать правильные ответы и разборы</label><button id="copy">Скопировать все замечания</button><span class="mut">Замечания хранятся в этом браузере и ничего не меняют в курсе.</span></div>
${lessonHtml}
<section class="lesson" id="terms"><h2>Термины (${terms.length})</h2>${termHtml}</section>
<section class="lesson" id="sources"><h2>Источники курса</h2>${srcHtml}</section>
<section class="lesson" id="comments"><h2>Все замечания</h2><pre id="all">Пока замечаний нет.</pre></section>
</main></div><script>
(function(){var K='slonolingo-review-${esc(courseId)}',st={};try{st=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
var tas=document.querySelectorAll('textarea[data-id]');
function dump(){var out=[];tas.forEach(function(t){var v=t.value.trim();if(v)out.push('['+t.dataset.id+']\\n'+v)});document.getElementById('all').textContent=out.length?out.join('\\n\\n'):'Пока замечаний нет.';return out.join('\\n\\n')}
tas.forEach(function(t){if(st[t.dataset.id])t.value=st[t.dataset.id];t.addEventListener('input',function(){st[t.dataset.id]=t.value;try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}dump()})});dump();
document.getElementById('show').addEventListener('change',function(e){document.body.classList.toggle('hide',!e.target.checked)});
document.getElementById('copy').addEventListener('click',function(){var t=dump();if(navigator.clipboard)navigator.clipboard.writeText(t);else{var a=document.getElementById('all');var r=document.createRange();r.selectNode(a);getSelection().removeAllRanges();getSelection().addRange(r);document.execCommand('copy')}this.textContent='Скопировано'})
})();
</script></body></html>`;
}
