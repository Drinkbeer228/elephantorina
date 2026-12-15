import type { VisualDiagramId } from '../practice/trainers';

/** Гравюры вместо схем там, где важно разглядеть позу. Остальные случаи показываются векторной схемой. */
export const TRAINER_DRAWINGS: Partial<Record<VisualDiagramId, string>> = {
  'alert-freeze': 'img/keepers/alert-freeze.webp',
  'standing-rest': 'img/keepers/standing-rest.webp',
  'trunk-to-mouth': 'img/keepers/trunk-to-mouth.webp',
  'mock-vs-real-charge': 'img/keepers/mock-vs-real-charge.webp',
};

/**
 * Тематическая палитра схем через CSS-переменные с тёплым светлым fallback
 * для совместимости с автономной и станционной версиями.
 */
const C = {
  bg: 'var(--diag-bg, #E8E4DA)',
  panel: 'var(--diag-panel, #F4F1EA)',
  ink: 'var(--diag-ink, #2C302E)',
  mut: 'var(--diag-mut, #5A625E)',
  ok: 'var(--diag-ok, #2E5A44)',
  warn: 'var(--diag-warn, #B85D42)',
  onBadge: 'var(--diag-on-badge, #FFFFFF)',
} as const;

/**
 * Полевые схемы и силуэты поз для практических тренажёров павильона.
 * Чистый вектор без внешних картинок и сетевых запросов.
 * При `revealed = false` скрывает диагностические выводы и подписи-подсказки до ответа пользователя.
 */
export function TrainerDiagram({
  id,
  caption,
  revealed = true,
  hiddenCaption,
}: {
  id: VisualDiagramId;
  caption: string;
  revealed?: boolean;
  hiddenCaption?: string;
}) {
  const drawing = TRAINER_DRAWINGS[id];
  const visibleCaption = revealed ? caption : (hiddenCaption ?? '');
  const ariaLabel = revealed ? caption : (hiddenCaption || 'Схема наблюдения');

  if (drawing) {
    return (
      <figure className={`stand-diagram${revealed ? ' is-revealed' : ''}`} data-revealed={revealed ? 'true' : 'false'}>
        <img
          src={`${import.meta.env.BASE_URL}${drawing}`}
          alt={ariaLabel}
          width={1200}
          height={896}
          className="stand-diagram-img"
        />
        {visibleCaption && <figcaption className="stand-diagram-cap">{visibleCaption}</figcaption>}
      </figure>
    );
  }
  return (
    <figure className={`stand-diagram${revealed ? ' is-revealed' : ''}`} data-revealed={revealed ? 'true' : 'false'}>
      <svg
        viewBox="0 0 560 210"
        className="w-full h-auto block"
        role="img"
        aria-label={ariaLabel}
      >
        <rect x="1" y="1" width="558" height="208" rx="12" fill={C.bg} stroke={C.ink} strokeWidth="1.5" />
        <DiagramContent id={id} revealed={revealed} />
      </svg>
      {visibleCaption && <figcaption className="stand-diagram-cap">{visibleCaption}</figcaption>}
    </figure>
  );
}

function DiagramContent({ id, revealed }: { id: VisualDiagramId; revealed: boolean }) {
  switch (id) {
    case 'alert-freeze':
      return (
        <g>
          <line x1="28" y1="168" x2="532" y2="168" stroke={C.ink} strokeWidth="1.5" strokeDasharray="5 4" />
          <path
            d="M195 168 L195 122 Q188 86 218 76 L266 72 Q294 74 306 96 L312 168 L292 168 L290 128 L256 128 L254 168 L234 168 L234 126 L214 126 L212 168 Z"
            fill={C.panel}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M214 78 Q174 58 164 88 Q166 116 204 106 Z" fill={C.panel} stroke={C.ok} strokeWidth="2.4" />
          <path d="M254 78 Q294 58 304 88 Q302 116 264 106 Z" fill={C.panel} stroke={C.ok} strokeWidth="2.4" />
          <circle cx="234" cy="86" r="22" fill={C.panel} stroke={C.ink} strokeWidth="2.2" />
          <path d="M234 94 Q236 52 252 38 Q262 30 268 42" fill="none" stroke={C.ok} strokeWidth="7" strokeLinecap="round" />
          <path d="M234 94 Q236 52 252 38 Q262 30 268 42" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
          <path d="M160 66 L160 88 L182 88" fill="none" stroke={C.ok} strokeWidth="1.8" />
          {revealed && (
            <g>
              <text x="54" y="64" fill={C.ink} fontSize="13" fontWeight="700">Уши ~ 90°</text>
              <text x="54" y="81" fill={C.ink} fontSize="11.5">ловит звук</text>
              <line x1="126" y1="68" x2="164" y2="80" stroke={C.ok} strokeWidth="1.4" />
              <text x="342" y="46" fill={C.ok} fontSize="13" fontWeight="700">Хобот-перископ</text>
              <text x="342" y="63" fill={C.ink} fontSize="11.5">сканирует запах сверху</text>
              <line x1="274" y1="42" x2="334" y2="46" stroke={C.ok} strokeWidth="1.4" />
              <text x="342" y="138" fill={C.ink} fontSize="12" fontWeight="600">Корпус собран, шаг замер</text>
            </g>
          )}
        </g>
      );

    case 'standing-rest':
      return (
        <g>
          <line x1="28" y1="168" x2="532" y2="168" stroke={C.ink} strokeWidth="1.5" strokeDasharray="5 4" />
          <path
            d="M150 168 L150 112 Q154 74 205 70 L282 70 Q314 74 322 104 L322 168 L302 168 L300 128 L254 128 L248 168 L228 168 L228 128 L184 128 L174 166 L158 168 Z"
            fill={C.panel}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M276 74 Q256 76 254 108 Q266 122 284 106 Z" fill={C.bg} stroke={C.ok} strokeWidth="2.2" />
          <path d="M294 86 Q300 90 306 86" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
          <path d="M318 96 Q336 124 334 156 Q334 167 346 167" fill="none" stroke={C.ok} strokeWidth="7" strokeLinecap="round" />
          <path d="M318 96 Q336 124 334 156 Q334 167 346 167" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
          <path d="M150 96 Q142 122 146 144" fill="none" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />
          {revealed && (
            <g>
              <text x="372" y="72" fill={C.ok} fontSize="13" fontWeight="700">Уши опущены</text>
              <text x="372" y="89" fill={C.ink} fontSize="11.5">веки прикрыты</text>
              <line x1="286" y1="88" x2="365" y2="74" stroke={C.ok} strokeWidth="1.4" />
              <text x="372" y="148" fill={C.ok} fontSize="13" fontWeight="700">Хобот на грунте</text>
              <text x="372" y="164" fill={C.ink} fontSize="11.5">опора в покое</text>
              <line x1="348" y1="163" x2="368" y2="152" stroke={C.ok} strokeWidth="1.4" />
              <text x="44" y="145" fill={C.ink} fontSize="12">Задняя нога</text>
              <text x="44" y="160" fill={C.ink} fontSize="12">разгружена</text>
            </g>
          )}
        </g>
      );

    case 'displacement-grass':
      return (
        <g>
          <line x1="28" y1="168" x2="532" y2="168" stroke={C.ink} strokeWidth="1.5" strokeDasharray="5 4" />
          {/* Корпус */}
          <path
            d="M156 168 L156 112 Q162 78 214 74 L286 74 Q316 80 324 108 L324 168 L304 168 L302 128 L254 128 L252 168 L232 168 L232 128 L184 128 L182 168 Z"
            fill={C.panel}
            stroke={C.ink}
            strokeWidth="2.2"
          />
          {/* Хвост зажат плотно к ногам */}
          <path d="M156 102 Q160 128 164 148" fill="none" stroke={revealed ? C.warn : C.ink} strokeWidth="4" strokeLinecap="round" />
          {/* Хобот закидывает пучок травы на спину */}
          <path d="M320 96 Q334 62 292 48 Q266 42 254 58" fill="none" stroke={C.ok} strokeWidth="6" strokeLinecap="round" />
          {/* Пучки травы в воздухе над спиной */}
          <path d="M236 56 L246 44 M244 58 L256 49 M222 64 L232 54 M206 68 L216 58" stroke={C.ok} strokeWidth="2.4" strokeLinecap="round" />
          <text x="358" y="64" fill={C.ink} fontSize="13" fontWeight="700">Трава на спину</text>
          <text x="358" y="81" fill={C.mut} fontSize="11.5">резким движением хобота</text>
          <text x="36" y="106" fill={revealed ? C.warn : C.ink} fontSize="13" fontWeight="700">Хвост прижат</text>
          <line x1="126" y1="112" x2="156" y2="120" stroke={revealed ? C.warn : C.ink} strokeWidth="1.5" />
          {revealed && (
            <text x="36" y="123" fill={C.warn} fontSize="11.5" fontWeight="600">маркер напряжения</text>
          )}
        </g>
      );

    case 'trunk-to-mouth':
      return (
        <g>
          <line x1="28" y1="168" x2="532" y2="168" stroke={C.ink} strokeWidth="1.5" strokeDasharray="5 4" />
          <path
            d="M72 168 L74 100 Q84 64 142 62 Q188 64 198 102 L198 168 L174 168 L172 126 L110 126 L104 168 Z"
            fill={C.panel}
            stroke={C.ink}
            strokeWidth="2.2"
          />
          <circle cx="194" cy="96" r="2.5" fill={C.ink} />
          <path d="M196 106 Q204 108 208 104" fill="none" stroke={C.ink} strokeWidth="2" />
          <path
            d="M472 168 L470 108 Q458 76 406 74 Q362 76 354 110 L354 168 L376 168 L378 130 L438 130 L442 168 Z"
            fill={C.panel}
            stroke={C.ink}
            strokeWidth="2.2"
          />
          <path d="M354 102 Q284 114 210 104" fill="none" stroke={C.ok} strokeWidth="7" strokeLinecap="round" />
          <circle cx="208" cy="104" r="9" fill="none" stroke={C.ok} strokeWidth="2" strokeDasharray="3 2" />
          {revealed && (
            <g>
              <text x="206" y="54" fill={C.ok} fontSize="13" fontWeight="700">Жест «хобот в рот»</text>
              <text x="196" y="71" fill={C.ink} fontSize="11.5">обмен запахом и подтверждение связи</text>
              <line x1="256" y1="78" x2="214" y2="98" stroke={C.ok} strokeWidth="1.4" />
            </g>
          )}
        </g>
      );

    case 'mock-vs-real-charge':
      return (
        <g>
          <line x1="280" y1="18" x2="280" y2="192" stroke={C.ink} strokeWidth="1.3" strokeDasharray="4 4" />
          <path d="M98 164 L100 108 Q106 76 144 74 L178 78 L184 164 Z" fill={C.panel} stroke={C.ink} strokeWidth="2" />
          <path d="M138 74 Q108 54 104 86 Q116 102 142 94 Z" fill={C.panel} stroke={C.ok} strokeWidth="2.2" />
          <path d="M180 84 Q202 88 212 120" fill="none" stroke={C.ok} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M368 164 L372 114 Q380 84 422 82 L456 88 L460 164 Z" fill={C.panel} stroke={C.ink} strokeWidth="2" />
          <path d="M416 86 Q390 88 386 108 Q402 114 422 104 Z" fill={C.bg} stroke={C.warn} strokeWidth="2.2" />
          <path d="M456 98 Q466 126 442 132" fill="none" stroke={C.warn} strokeWidth="5.5" strokeLinecap="round" />
          {revealed && (
            <g>
              <text x="30" y="36" fill={C.ok} fontSize="13" fontWeight="700">Демонстрация</text>
              <text x="30" y="188" fill={C.ink} fontSize="11.5">Уши парусом, голова поднята</text>
              <text x="304" y="36" fill={C.warn} fontSize="13" fontWeight="700">Реальный бросок</text>
              <text x="304" y="188" fill={C.ink} fontSize="11.5">Уши прижаты, хобот подвёрнут</text>
            </g>
          )}
        </g>
      );

    case 'airlock-sequence':
      return (
        <g>
          {/* План шлюзовой камеры сверху */}
          <rect x="64" y="54" width="432" height="102" rx="6" fill={C.panel} stroke={C.ink} strokeWidth="2" />
          {/* Шибер 1 и Шибер 2 */}
          <line x1="176" y1="44" x2="176" y2="166" stroke={revealed ? C.warn : C.ink} strokeWidth="4" />
          <line x1="392" y1="44" x2="392" y2="166" stroke={C.ok} strokeWidth="4" strokeDasharray="6 3" />
          {/* Слон движется слева направо, хвост еще в створе Шибера 1 */}
          <ellipse cx="236" cy="105" rx="66" ry="26" fill={C.bg} stroke={C.ink} strokeWidth="2" />
          <path d="M170 105 L146 108" stroke={revealed ? C.warn : C.ink} strokeWidth="3.5" strokeLinecap="round" />
          {/* Посты */}
          <circle cx="448" cy="105" r="11" fill={C.ok} />
          <text x="444" y="109" fill={C.onBadge} fontSize="11" fontWeight="700">В</text>
          <text x="412" y="146" fill={C.ink} fontSize="11.5" fontWeight="700">Ведущий</text>

          <circle cx="176" cy="28" r="11" fill={C.ink} />
          <text x="172" y="32" fill={C.bg} fontSize="11" fontWeight="700">О</text>
          <text x="196" y="32" fill={C.ink} fontSize="11.5" fontWeight="700">Оператор на галерее</text>

          <circle cx="176" cy="184" r="11" fill={C.ok} />
          <text x="172" y="188" fill={C.onBadge} fontSize="11" fontWeight="700">С</text>
          <text x="196" y="188" fill={revealed ? C.ok : C.ink} fontSize="11.5" fontWeight="700">
            {revealed ? 'Споттер: «Хвост ещё в створе!»' : 'Пост споттера у створа'}
          </text>
        </g>
      );

    case 'blind-spot-approach':
      return (
        <g>
          {/* Схема обзора сверху */}
          <rect x="44" y="128" width="472" height="10" fill={C.ink} rx="2" />
          <text x="50" y="156" fill={C.ink} fontSize="11.5">Барьер защищённого контакта</text>
          {/* Слон у решётки */}
          <ellipse cx="286" cy="86" rx="74" ry="28" fill={C.panel} stroke={C.ink} strokeWidth="2.2" />
          {/* Сектор позади слона */}
          <path
            d="M214 86 L112 52 L112 120 Z"
            fill={revealed ? C.warn : C.ink}
            fillOpacity={revealed ? 0.22 : 0.12}
            stroke={revealed ? C.warn : C.ink}
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
          <text x="52" y="42" fill={revealed ? C.warn : C.ink} fontSize="12.5" fontWeight="700">
            {revealed ? 'Слепой сектор сзади' : 'Сектор позади корпуса'}
          </text>
          {revealed ? (
            <g>
              <text x="52" y="184" fill={C.ok} fontSize="12" fontWeight="700">
                Внешняя безопасная дорожка — подход с голосовой маркировкой
              </text>
              <circle cx="34" cy="180" r="8" fill={C.ok} />
            </g>
          ) : (
            <text x="52" y="184" fill={C.mut} fontSize="12">Коридор обслуживания за барьером</text>
          )}
        </g>
      );

    case 'tools-near-grille':
      return (
        <g>
          {/* Барьер вертикальный */}
          <line x1="250" y1="24" x2="250" y2="186" stroke={C.ink} strokeWidth="5" />
          <line x1="250" y1="54" x2="250" y2="156" stroke={C.bg} strokeWidth="2" strokeDasharray="8 8" />
          {/* Зона вытянутого хобота */}
          <path
            d="M250 36 A 145 145 0 0 1 250 174"
            fill={revealed ? C.warn : C.ink}
            fillOpacity={revealed ? 0.14 : 0.08}
            stroke={revealed ? C.warn : C.ink}
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          {/* Хобот тянется через решётку к швабре */}
          <path d="M170 96 Q240 100 310 112" fill="none" stroke={C.ink} strokeWidth="8" strokeLinecap="round" />
          {/* Швабра внутри рабочей зоны */}
          <line x1="316" y1="62" x2="338" y2="158" stroke={revealed ? C.warn : C.ink} strokeWidth="4" strokeLinecap="round" />
          <text x="44" y="46" fill={C.ink} fontSize="12.5" fontWeight="700">Вольер</text>
          <text x="272" y="46" fill={revealed ? C.warn : C.ink} fontSize="12" fontWeight="700">
            {revealed ? 'Радиус хобота ~2 м' : 'Зона у решётки (~2 м)'}
          </text>
          {revealed && (
            <g>
              <line x1="420" y1="24" x2="420" y2="186" stroke={C.ok} strokeWidth="3" strokeDasharray="7 4" />
              <text x="434" y="46" fill={C.ok} fontSize="12" fontWeight="700">Чистая зона</text>
              <text x="434" y="64" fill={C.ink} fontSize="11">весь инвентарь</text>
              <text x="434" y="79" fill={C.ink} fontSize="11">хранится здесь</text>
            </g>
          )}
        </g>
      );

    case 'corridor-deescalation':
      return (
        <g>
          {/* Узкий прогон */}
          <rect x="68" y="54" width="424" height="96" fill={C.panel} stroke={C.ink} strokeWidth="2" />
          {/* Передний и задний шиберы */}
          <line x1="414" y1="48" x2="414" y2="156" stroke={C.ink} strokeWidth="4" />
          <line
            x1="150"
            y1="48"
            x2="150"
            y2="156"
            stroke={revealed ? C.ok : C.ink}
            strokeWidth="4"
            strokeDasharray={revealed ? '6 4' : undefined}
          />
          {/* Слон в прогоне */}
          <ellipse cx="294" cy="102" rx="58" ry="24" fill={C.bg} stroke={revealed ? C.warn : C.ink} strokeWidth="2.2" />
          {revealed ? (
            <g>
              <path d="M222 102 L166 102 M176 94 L166 102 L176 110" fill="none" stroke={C.ok} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <text x="72" y="38" fill={C.ok} fontSize="12.5" fontWeight="700">1. Приводы СТОП · 2. Открыть путь отхода в знакомый отсек</text>
              <text x="168" y="182" fill={C.ink} fontSize="12">Никакого дожима шибером при тревоге в прогоне</text>
            </g>
          ) : (
            <g>
              <text x="72" y="38" fill={C.ink} fontSize="12.5" fontWeight="700">Перегонный коридор между двумя шиберами</text>
              <text x="180" y="182" fill={C.mut} fontSize="12">Животное остановилось в прогоне</text>
            </g>
          )}
        </g>
      );

    case 'lock-verification':
      return (
        <g>
          <rect x="74" y="42" width="176" height="126" rx="10" fill={C.panel} stroke={C.ink} strokeWidth="2" />
          <text x="108" y="72" fill={C.ink} fontSize="13" fontWeight="700">Шибер отсека</text>
          <rect x="116" y="90" width="92" height="44" rx="6" fill={C.bg} stroke={revealed ? C.ok : C.ink} strokeWidth="2.2" />
          <circle cx="144" cy="112" r="9" fill={revealed ? C.ok : C.mut} />
          <line x1="153" y1="112" x2="192" y2="112" stroke={revealed ? C.ok : C.ink} strokeWidth="5" strokeLinecap="round" />
          <text x="104" y="154" fill={revealed ? C.ok : C.mut} fontSize="11.5" fontWeight="600">
            {revealed ? 'стопор проверен лично' : 'полутёмный проход'}
          </text>

          <rect x="310" y="42" width="176" height="126" rx="10" fill={C.panel} stroke={C.ink} strokeWidth="2" strokeDasharray={revealed ? undefined : '5 4'} />
          {revealed ? (
            <g>
              <text x="342" y="72" fill={C.ink} fontSize="13" fontWeight="700">2. Сверка в паре</text>
              <circle cx="372" cy="112" r="14" fill={C.ok} />
              <circle cx="424" cy="112" r="14" fill={C.ink} />
              <line x1="388" y1="112" x2="408" y2="112" stroke={C.ok} strokeWidth="2.5" strokeDasharray="3 3" />
              <text x="328" y="154" fill={C.ok} fontSize="11.5" fontWeight="600">все слоны подтверждены</text>
            </g>
          ) : (
            <g>
              <text x="334" y="72" fill={C.ink} fontSize="13" fontWeight="700">Вход на уборку</text>
              <circle cx="398" cy="112" r="18" fill={C.bg} stroke={C.mut} strokeWidth="2" />
              <text x="392" y="118" fill={C.mut} fontSize="18" fontWeight="700">?</text>
              <text x="330" y="154" fill={C.mut} fontSize="11.5">выберите протокол входа</text>
            </g>
          )}
        </g>
      );

    case 'long-fibers':
      return (
        <g>
          {/* Проба болюса и линейка */}
          <ellipse cx="176" cy="108" rx="88" ry="52" fill={C.panel} stroke={C.ink} strokeWidth="2" />
          {/* Длинные непереваренные волокна */}
          <path d="M124 94 L198 86 M136 112 L222 104 M142 128 L214 126 M116 106 L176 118" stroke={C.warn} strokeWidth="3.5" strokeLinecap="round" />
          {/* Линейка справа */}
          <rect x="304" y="64" width="196" height="36" rx="4" fill={C.panel} stroke={C.ink} strokeWidth="1.8" />
          <line x1="324" y1="64" x2="324" y2="80" stroke={C.ink} strokeWidth="1.5" />
          <line x1="364" y1="64" x2="364" y2="76" stroke={C.ink} strokeWidth="1.5" />
          <line x1="404" y1="64" x2="404" y2="82" stroke={C.ink} strokeWidth="1.8" />
          <line x1="444" y1="64" x2="444" y2="76" stroke={C.ink} strokeWidth="1.5" />
          <line x1="484" y1="64" x2="484" y2="82" stroke={C.warn} strokeWidth="2" />
          <text x="318" y="95" fill={C.ink} fontSize="10.5">0</text>
          <text x="394" y="95" fill={C.ink} fontSize="10.5">20 мм</text>
          <text x="466" y="95" fill={C.warn} fontSize="10.5" fontWeight="700">40 мм</text>
          <text x="304" y="132" fill={C.warn} fontSize="13" fontWeight="700">Волокна длиннее 20 мм</text>
          {revealed && (
            <text x="304" y="150" fill={C.ink} fontSize="12">Признак износа или смены моляров</text>
          )}
        </g>
      );

    case 'dry-crumbly-dung':
      return (
        <g>
          {/* Слева: сухой рассыпчатый навоз */}
          <rect x="44" y="42" width="218" height="126" rx="10" fill={C.panel} stroke={C.warn} strokeWidth="1.8" />
          <circle cx="114" cy="100" r="20" fill={C.bg} stroke={C.warn} strokeWidth="2" strokeDasharray="4 2" />
          <circle cx="158" cy="112" r="16" fill={C.bg} stroke={C.warn} strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="192" cy="96" r="14" fill={C.bg} stroke={C.warn} strokeWidth="2" />
          <circle cx="136" cy="134" r="6" fill={C.warn} />
          <circle cx="176" cy="136" r="5" fill={C.warn} />
          <text x="64" y="66" fill={C.warn} fontSize="12.5" fontWeight="700">Сухие мелкие комки</text>
          {/* Справа: разбор (скрыт до ответа) */}
          <rect x="298" y="42" width="218" height="126" rx="10" fill={C.panel} stroke={revealed ? C.ok : C.ink} strokeWidth="1.8" strokeDasharray={revealed ? undefined : '5 4'} />
          {revealed ? (
            <g>
              <text x="320" y="66" fill={C.ok} fontSize="12.5" fontWeight="700">Проверить поилку</text>
              <path d="M398 86 Q418 112 418 124 A 20 20 0 1 1 378 124 Q378 112 398 86 Z" fill={C.bg} stroke={C.ok} strokeWidth="2.2" />
              <text x="320" y="156" fill={C.ink} fontSize="11.5">Дебит клапана и тёплое питьё</text>
            </g>
          ) : (
            <g>
              <text x="320" y="66" fill={C.ink} fontSize="12.5" fontWeight="700">Действие кипера</text>
              <circle cx="407" cy="108" r="18" fill={C.bg} stroke={C.mut} strokeWidth="2" />
              <text x="401" y="114" fill={C.mut} fontSize="18" fontWeight="700">?</text>
              <text x="328" y="154" fill={C.mut} fontSize="11.5">выберите протокол оценки</text>
            </g>
          )}
        </g>
      );

    case 'sour-fermentation':
      return (
        <g>
          <ellipse cx="184" cy="114" rx="92" ry="44" fill={C.panel} stroke={C.warn} strokeWidth="2.2" />
          <circle cx="152" cy="106" r="6" fill="none" stroke={C.warn} strokeWidth="1.8" />
          <circle cx="192" cy="118" r="8" fill="none" stroke={C.warn} strokeWidth="1.8" />
          <circle cx="218" cy="104" r="5" fill="none" stroke={C.warn} strokeWidth="1.8" />
          {/* Волнистые линии резкого запаха */}
          <path d="M150 64 Q142 50 152 38 M184 62 Q176 48 186 36 M218 64 Q210 50 220 38" fill="none" stroke={C.warn} strokeWidth="2.2" strokeLinecap="round" />
          <text x="306" y="76" fill={C.warn} fontSize="13" fontWeight="700">Резкий кислый запах + слизь</text>
          {revealed ? (
            <g>
              <text x="306" y="96" fill={C.ink} fontSize="12">Брожение сахаров в задней кишке</text>
              <line x1="306" y1="112" x2="508" y2="112" stroke={C.ink} strokeWidth="1" strokeDasharray="3 3" />
              <text x="306" y="132" fill={C.ok} fontSize="12" fontWeight="700">Убрать сладкие плоды и зерно</text>
              <text x="306" y="149" fill={C.ink} fontSize="11.5">Оставить только сено и воду</text>
            </g>
          ) : (
            <text x="306" y="102" fill={C.mut} fontSize="12">Рыхлая неоформленная проба</text>
          )}
        </g>
      );

    case 'coarse-roots':
      return (
        <g>
          {/* Слева: крупные шайбы на раздаче */}
          <rect x="44" y="38" width="218" height="134" rx="10" fill={C.panel} stroke={revealed ? C.warn : C.ink} strokeWidth="1.8" />
          <text x="64" y="64" fill={revealed ? C.warn : C.ink} fontSize="12.5" fontWeight="700">
            {revealed ? 'Опасно: крупные «шайбы»' : 'На поддоне: «шайбы» 7–9 см'}
          </text>
          <circle cx="118" cy="112" r="24" fill={C.bg} stroke={revealed ? C.warn : C.ink} strokeWidth="2.4" />
          <circle cx="184" cy="118" r="20" fill={C.bg} stroke={revealed ? C.warn : C.ink} strokeWidth="2.4" />
          {revealed && (
            <text x="64" y="158" fill={C.ink} fontSize="11.5">Риск удушья и непереваривания</text>
          )}
          {/* Справа: безопасная нарезка (раскрывается после ответа) */}
          <rect x="298" y="38" width="218" height="134" rx="10" fill={C.panel} stroke={revealed ? C.ok : C.ink} strokeWidth="1.8" strokeDasharray={revealed ? undefined : '5 4'} />
          {revealed ? (
            <g>
              <text x="318" y="64" fill={C.ok} fontSize="12.5" fontWeight="700">Безопасно: продольные бруски</text>
              <rect x="330" y="90" width="68" height="14" rx="4" fill={C.bg} stroke={C.ok} strokeWidth="2" />
              <rect x="342" y="112" width="76" height="14" rx="4" fill={C.bg} stroke={C.ok} strokeWidth="2" />
              <rect x="412" y="90" width="70" height="14" rx="4" fill={C.bg} stroke={C.ok} strokeWidth="2" />
              <text x="318" y="158" fill={C.ink} fontSize="11.5">Легко пережёвывается молярами</text>
            </g>
          ) : (
            <g>
              <text x="318" y="64" fill={C.ink} fontSize="12.5" fontWeight="700">Решение перед раздачей</text>
              <circle cx="407" cy="110" r="18" fill={C.bg} stroke={C.mut} strokeWidth="2" />
              <text x="401" y="116" fill={C.mut} fontSize="18" fontWeight="700">?</text>
              <text x="330" y="156" fill={C.mut} fontSize="11.5">выберите протокол кормокухни</text>
            </g>
          )}
        </g>
      );

    case 'sand-sediment':
      return (
        <g>
          {/* Ведро с промывкой */}
          <path d="M118 52 L242 52 L226 168 L134 168 Z" fill={C.panel} stroke={C.ink} strokeWidth="2.2" />
          <line x1="125" y1="90" x2="235" y2="90" stroke={C.ok} strokeWidth="2" strokeDasharray="5 3" />
          {/* Слой песка на дне */}
          <path d="M136 146 L224 146 L226 168 L134 168 Z" fill={C.warn} fillOpacity="0.35" stroke={C.warn} strokeWidth="1.6" />
          <circle cx="158" cy="158" r="2" fill={C.ink} />
          <circle cx="176" cy="154" r="2" fill={C.ink} />
          <circle cx="196" cy="160" r="2" fill={C.ink} />
          <text x="284" y="76" fill={C.warn} fontSize="13" fontWeight="700">Плотный слой песка на дне</text>
          {revealed ? (
            <g>
              <text x="284" y="96" fill={C.ink} fontSize="12">Накапливается при кормлении с грунта</text>
              <text x="284" y="132" fill={C.ok} fontSize="12.5" fontWeight="700">Сено — только на чистые маты</text>
              <text x="284" y="150" fill={C.ink} fontSize="11.5">и в кормовые столы</text>
            </g>
          ) : (
            <text x="284" y="102" fill={C.mut} fontSize="12">Проба после промывки в ведре</text>
          )}
        </g>
      );
  }
}
