/**
 * Чтение статьи библиотеки. Разбирает ту разметку, что есть в статьях: заголовки, списки (с вложенными),
 * таблицы, схемы, цитаты, картинки, ссылки и сноски. Без innerHTML.
 */
import { createContext, Fragment, useContext, useState, type ReactNode } from 'react';
import { useT } from './i18n';
import { href } from './logic';
import { Sheet } from './ui';

/** `\frac{3}{3}` и прочие простые формулы — обычным текстом. */
const plainFormula = (s: string) =>
  s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2').replace(/\\(?:text|mathbf|mathrm)\{([^{}]*)\}/g, '$1')
    .replace(/\\(?:quad|qquad|Big|big)/g, ' ').replace(/\\(?:rightarrow|to)\b/g, '→').replace(/\\approx/g, '≈')
    .replace(/\\times/g, '×').replace(/\\geq?\b/g, '≥').replace(/\\leq?\b/g, '≤').replace(/\^\{?\\circ\}?/g, '°').replace(/\\circ/g, '°').replace(/\\pm/g, '±').replace(/\\delta/g, 'δ').replace(/\\mu/g, 'μ')
    .replace(/\^\{?([^{}\s]+)\}?/g, '$1').replace(/\\([%|_ ])/g, '$1').replace(/\\/g, '').replace(/[{}]/g, '');

const TOKEN = /(\\{1,2}\(.+?\\{1,2}\)|`[^`]+`|\*\*.+?\*\*|\*[^*\s][^*]*\*|\$\$[^$]+\$\$|\$[^$]+\$|\[\^[^\]]+\]|\[[^\]]+\]\([^)\s]+\)|<br\s*\/?>)/g;

/** Ссылка на соседнюю статью ведёт внутрь сайта, внешняя — наружу, прочие остаются текстом. */
function link(label: ReactNode, url: string, key: number): ReactNode {
  const book = /([a-z0-9-]+\/[a-z0-9-]+)\.md(?:#.*)?$/.exec(url);
  if (book && !/^https?:/.test(url)) return <a key={key} href={href.book(book[1]!)}>{label}</a>;
  if (/^https?:/.test(url)) return <a key={key} href={url} target="_blank" rel="noreferrer">{label}</a>;
  return <Fragment key={key}>{label}</Fragment>;
}

function inline(s: string): ReactNode[] {
  return s.split(TOKEN).map((t, i) => {
    if (i % 2 === 0) return t;
    if (t.startsWith('\\')) return <i key={i} className="fx">{plainFormula(t.replace(/^\\+\(|\\+\)$/g, ''))}</i>;
    if (t.startsWith('`')) return <code key={i}>{t.slice(1, -1)}</code>;
    if (t.startsWith('**')) return <b key={i}>{inline(t.slice(2, -2))}</b>;
    if (t.startsWith('*')) return <i key={i}>{inline(t.slice(1, -1))}</i>;
    if (t.startsWith('$')) return <i key={i} className="fx">{plainFormula(t.replace(/^\$+|\$+$/g, ''))}</i>;
    if (t.startsWith('[^')) return <FootRef key={i} id={t.slice(2, -1)} />;
    if (t.startsWith('<br')) return <br key={i} />;
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t)!;
    return link(inline(m[1]!), m[2]!, i);
  });
}

export type ArticleLang = 'ru' | 'en';

/** Возвращает фактический язык текста статьи (`en` для переведённой статьи, иначе `ru`). */
export function resolveArticleLang(translated: boolean): ArticleLang {
  return translated ? 'en' : 'ru';
}

/**
 * Разбирает одиночную (`1`) или групповую (`1, ^2`, `3; ^5`, `ref_a, ^ref_b`)
 * ссылку на сноску в упорядоченный список уникальных ID без префикса `^`.
 */
export function parseFootRefIds(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;]+/)) {
    const clean = part.trim().replace(/^\^+/, '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

const Notes = createContext<{ map: Record<string, string>; lang: ArticleLang }>({ map: {}, lang: 'ru' });

function SingleFootRef({ id }: { id: string }) {
  const { t } = useT();
  const { map, lang } = useContext(Notes);
  const text = map[id];
  const [shown, setShown] = useState(false);
  if (!text) return <span className="fnref">{id}</span>;
  return (
    <>
      <button type="button" className="fnref" onClick={() => setShown(true)}>{id}</button>
      {shown && <Sheet title={t('sheet.title')} onClose={() => setShown(false)}><p lang={lang}>{inline(text)}</p></Sheet>}
    </>
  );
}

/** Номер сноски (одиночной или групповой вида `[^1, ^2]`): нажатие открывает источник поверх статьи. */
function FootRef({ id }: { id: string }) {
  const parts = parseFootRefIds(id);
  if (parts.length === 0) return <sup className="fnref">{id}</sup>;
  return (
    <sup>
      {parts.map((part, idx) => (
        <Fragment key={part}>
          {idx > 0 && ', '}
          <SingleFootRef id={part} />
        </Fragment>
      ))}
    </sup>
  );
}

const ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
type Item = { depth: number; ordered: boolean; text: string };

function list(items: Item[], key: number): ReactNode {
  const base = items[0]!.depth;
  const rows: { text: string; sub: Item[] }[] = [];
  for (const it of items) {
    if (it.depth <= base || !rows.length) rows.push({ text: it.text, sub: [] });
    else rows[rows.length - 1]!.sub.push(it);
  }
  const lis = rows.map((r, i) => <li key={i}>{inline(r.text)}{r.sub.length > 0 && list(r.sub, 0)}</li>);
  return items[0]!.ordered ? <ol key={key}>{lis}</ol> : <ul key={key}>{lis}</ul>;
}

function blocks(lines: string[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  const take = (test: (l: string) => boolean) => { const b: string[] = []; while (i < lines.length && test(lines[i]!)) b.push(lines[i++]!); return b; };
  while (i < lines.length) {
    const line = lines[i]!;
    const k = out.length;
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    const img = /^!\[([^\]]*)\]\(\/images\/([^)\s]+)\)/.exec(line.trim());
    if (!line.trim()) i++;
    else if (line.trim().startsWith('```')) {
      i++;
      out.push(<pre key={k} className="scheme">{take((l) => !l.trim().startsWith('```')).join('\n')}</pre>);
      i++;
    } else if (h) {
      const Tag = h[1]!.length <= 2 ? 'h2' : h[1]!.length === 3 ? 'h3' : 'h4';
      out.push(<Tag key={k}>{inline(h[2]!)}</Tag>);
      i++;
    } else if (/^---+\s*$/.test(line)) { out.push(<hr key={k} />); i++; }
    else if (img) {
      out.push(<img key={k} loading="lazy" alt={img[1]} src={`${import.meta.env.BASE_URL}img/articles/${img[2]!.replace(/\.\w+$/, '.jpg')}`} />);
      i++;
    } else if (line.startsWith('>')) {
      out.push(<blockquote key={k}>{blocks(take((l) => l.startsWith('>')).map((l) => l.replace(/^>\s?/, '')))}</blockquote>);
    } else if (/^(!!!|\?\?\?)/.test(line)) {
      const title = /"([^"]*)"/.exec(line)?.[1];
      i++;
      out.push(<blockquote key={k}>{title && <p><b>{title}</b></p>}{blocks(take((l) => /^ {4}/.test(l) || !l.trim()).map((l) => l.slice(4)))}</blockquote>);
    } else if (line.trim().startsWith('|')) {
      const rows = take((l) => l.trim().startsWith('|')).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())).filter((c) => !c.every((x) => /^:?-+:?$/.test(x)));
      const [head, ...body] = rows;
      out.push(<div key={k} className="tablewrap"><table><thead><tr>{head?.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead><tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody></table></div>);
    } else if (ITEM.test(line)) {
      const items: Item[] = [];
      while (i < lines.length) {
        const m = ITEM.exec(lines[i]!);
        if (m) items.push({ depth: m[1]!.length, ordered: /\d/.test(m[2]!), text: m[3]! });
        else if (/^\s{2,}\S/.test(lines[i]!) && items.length) items[items.length - 1]!.text += ` ${lines[i]!.trim()}`;
        else break;
        i++;
      }
      out.push(list(items, k));
    } else {
      const buf = [lines[i++]!, ...take((l) => !!l.trim() && !/^(#{1,6}\s|>|!\[|!!!|\?\?\?|\s*```|\s*\||---+\s*$)/.test(l) && !ITEM.test(l))];
      out.push(<p key={k}>{inline(buf.map((b) => b.trim()).join(' '))}</p>);
    }
  }
  return out;
}

/** Отделяет служебную шапку и сноски от текста статьи. */
export function splitArticle(source: string): { body: string; notes: { id: string; text: string }[] } {
  const text = source.replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n/, '');
  const notes: { id: string; text: string }[] = [];
  const body = text.replace(/^\[\^([^\]]+)\]:[ \t]*(.*)$/gm, (_, id: string, t: string) => { notes.push({ id, text: t }); return ''; });
  const cleaned = body
    .replace(/^\s*# .*\n/, '')
    .replace(/^(?:\s*---+[ \t]*(?:\n|$))+/, '');
  return { body: cleaned, notes };
}

export function ArticleBody({ source, notesTitle, lang = 'ru' }: { source: string; notesTitle: string; lang?: ArticleLang }) {
  const { body, notes } = splitArticle(source);
  return (
    <Notes.Provider value={{ map: Object.fromEntries(notes.map((n) => [n.id, n.text])), lang }}>
    <div className="md article" lang={lang}>
      {blocks(body.split('\n'))}
      {notes.length > 0 && (
        <details className="fnotes">
          <summary>{notesTitle} ({notes.length})</summary>
          <ul>{notes.map((n) => <li key={n.id}><b>{n.id}.</b> {inline(n.text)}</li>)}</ul>
        </details>
      )}
    </div>
    </Notes.Provider>
  );
}
