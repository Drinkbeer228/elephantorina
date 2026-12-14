import { loadBoard } from './friends';
import { useAsync } from './data';
import { useT } from './i18n';
import { avatarSrc } from './Player';
import { useProgress } from './state';

export function FriendsBoard() {
  const { t } = useT();
  const named = !!useProgress().player?.name.trim();
  const board = useAsync(() => (named ? loadBoard() : Promise.resolve([])), [named]);
  return (
    <section className="board">
      <h2>{t('friends.title')}</h2>
      {!named ? (
        <p>{t('friends.join')} <a href="#/settings">{t('friends.toProfile')}</a></p>
      ) : board.state === 'ready' ? (
        <ol>
          {board.value.map((r, i) => (
            <li key={i} className={r.me ? 'me' : ''}>
              <img src={avatarSrc(r.avatar)} alt="" width={40} height={40} />
              <b>{r.name}{r.me ? ` (${t('friends.you')})` : ''}</b>
              <span className="pts">{r.week_xp}<small>{t('friends.week')}</small></span>
              <span className="pts">{r.xp}<small>{t('friends.total')}</small></span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mut">{t(board.state === 'loading' ? 'friends.loading' : 'friends.error')}</p>
      )}
    </section>
  );
}
