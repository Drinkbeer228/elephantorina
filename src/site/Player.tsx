import { useT } from './i18n';
import { Transfer } from './Transfer';
import { updateProgress, useProgress } from './state';
import { AVATARS, NAME_MAX, setPlayer, toAvatar } from './playerTypes';

export const avatarSrc = (a: string): string => `${import.meta.env.BASE_URL}avatar/${toAvatar(a)}.webp`;

/** Имя и аватарка: сохраняются сразу, без кнопки. */
export function PlayerCard() {
  const { t } = useT();
  const p = useProgress();
  const name = p.player?.name ?? '';
  const avatar = toAvatar(p.player?.avatar);
  return (
    <section className="player">
      <div className="player-top">
        <img className="player-face" src={avatarSrc(avatar)} alt="" width={72} height={72} />
        <label className="player-name">
          <span className="small mut">{t('player.name')}</span>
          <input
            value={name}
            maxLength={NAME_MAX}
            placeholder={t('player.placeholder')}
            autoComplete="nickname"
            onChange={(e) => updateProgress((x) => setPlayer(x, { name: e.target.value }))}
          />
        </label>
      </div>
      <div className="player-avatars" role="group" aria-label={t('player.avatar')}>
        {AVATARS.map((a, i) => (
          <button
            key={a}
            type="button"
            className={a === avatar ? 'on' : ''}
            aria-pressed={a === avatar}
            aria-label={`${t('player.avatar')} ${i + 1}`}
            onClick={() => updateProgress((x) => setPlayer(x, { avatar: a }))}
          >
            <img src={avatarSrc(a)} alt="" width={44} height={44} />
          </button>
        ))}
      </div>
      <p className="small mut">{t('player.public')}</p>
      <Transfer />
    </section>
  );
}
