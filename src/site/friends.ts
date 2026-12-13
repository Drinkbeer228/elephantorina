import { weekDays, weeklyXp } from './gamify';
import { getProgress, subscribe, updateProgress } from './state';
import { toAvatar, type Avatar } from './playerTypes';
import type { Progress } from './store';

/** Таблица друзей в Supabase. Ключ публичный: сама таблица закрыта, открыты только три функции. */
const URL = 'https://vzimjtrcgcsllenaasmz.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_VcTrvZcyjnT7i8AEaSGEIA_WqF-N6OA';

export interface Row { name: string; avatar: Avatar; xp: number; week_xp: number; week: string; me: boolean }

async function rpc(fn: string, body: object): Promise<unknown> {
  const r = await fetch(URL + fn, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

export const weekStart = (now = new Date()): string => weekDays({ v: 1, lessons: {}, ex: {} }, now)[0]!.key;

/** Что отправлять о себе; null — имени нет, в таблице быть не надо. */
export function payload(p: Progress, now = new Date()) {
  const name = p.player?.name.trim();
  if (!name) return null;
  return {
    p_name: name,
    p_avatar: toAvatar(p.player?.avatar),
    p_xp: p.xp ?? 0,
    p_week_xp: weeklyXp(p, now),
    p_week: weekStart(now),
  };
}

/** Свежие очки: у строк с прошлой недели недельный счёт равен нулю. */
export function ranked(rows: Row[], week: string): Row[] {
  return rows
    .map((r) => (r.week === week ? r : { ...r, week_xp: 0 }))
    .sort((a, b) => b.week_xp - a.week_xp || b.xp - a.xp);
}

let sent = '';
export async function pushMe(): Promise<void> {
  const p = getProgress();
  const me = payload(p);
  let id = p.player?.id;
  if (!me) {
    if (id && sent !== 'left') { await rpc('slon_leave', { p_secret: id }); sent = 'left'; }
    return;
  }
  if (!id) {
    id = crypto.randomUUID();
    const secret = id;
    updateProgress((x) => (x.player ? { ...x, player: { ...x.player, id: secret } } : x));
  }
  const body = { p_secret: id, ...me };
  const mark = JSON.stringify(body);
  if (mark === sent) return;
  await rpc('slon_save', body);
  sent = mark;
}

export async function loadBoard(): Promise<Row[]> {
  await pushMe();
  const rows = (await rpc('slon_board', { p_secret: getProgress().player?.id })) as Row[];
  return ranked(rows, weekStart());
}

/** Досылает изменения через пару секунд после последнего (чтобы не слать каждую букву имени). */
export function startFriendsSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const plan = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { pushMe().catch(() => { /* нет сети: отправим в следующий раз */ }); }, 2000);
  };
  plan();
  const off = subscribe(plan);
  return () => { off(); clearTimeout(timer); };
}
