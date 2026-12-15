import { useState } from 'react';
import { useT } from './i18n';
import { getProgress, updateProgress } from './state';
import { parseProgress } from './store';

/** Код переноса: весь прогресс текстом, чтобы на втором устройстве был тот же профиль. */
export function Transfer() {
  const { t } = useT();
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const copy = () => {
    const mine = JSON.stringify(getProgress());
    setCode(mine);
    navigator.clipboard?.writeText(mine).then(() => setNote(t('transfer.copied')), () => setNote(''));
  };
  const load = () => {
    const next = parseProgress(code.trim());
    if (!next.player?.id) { setNote(t('transfer.bad')); return; }
    if (!window.confirm(t('transfer.confirm'))) return;
    updateProgress(() => next);
    setNote(t('transfer.done'));
  };
  return (
    <details>
      <summary>{t('transfer.title')}</summary>
      <p className="small mut">{t('transfer.text')}</p>
      <textarea className="search" rows={3} value={code} onChange={(e) => setCode(e.target.value)} aria-label={t('transfer.title')} />
      <p><button type="button" onClick={copy}>{t('transfer.copy')}</button> <button type="button" onClick={load} disabled={!code.trim()}>{t('transfer.load')}</button></p>
      <p className="small" role="status">{note}</p>
    </details>
  );
}
