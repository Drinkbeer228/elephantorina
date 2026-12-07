import type { VisualDiagramId } from '../practice/trainers';

/** Гравюры вместо схем там, где важно разглядеть позу. Остальные случаи показываются векторной схемой. */
export const TRAINER_DRAWINGS: Partial<Record<VisualDiagramId, string>> = {
  'alert-freeze': 'img/keepers/alert-freeze.webp',
  'standing-rest': 'img/keepers/standing-rest.webp',
  'trunk-to-mouth': 'img/keepers/trunk-to-mouth.webp',
  'mock-vs-real-charge': 'img/keepers/mock-vs-real-charge.webp',
};

/**
 * Полевые схемы и силуэты поз для практических тренажёров павильона.
 * Чистый вектор без внешних картинок и сетевых запросов, в палитре станции (#E8E4DA, #F4F1EA, #2C302E, #2E5A44).
 */
export function TrainerDiagram({ id, caption }: { id: VisualDiagramId; caption: string }) {
  const drawing = TRAINER_DRAWINGS[id];
  if (drawing) {
    return (
      <figure className="stand-diagram">
        <img src={`${import.meta.env.BASE_URL}${drawing}`} alt={caption} width={1200} height={896} style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 12 }} />
        <figcaption className="stand-diagram-cap">{caption}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="stand-diagram">
      <svg
        viewBox="0 0 560 210"
        className="w-full h-auto block"
        role="img"
        aria-label={caption}
      >
        <rect x="1" y="1" width="558" height="208" rx="12" fill="#E8E4DA" stroke="#2C302E" strokeWidth="1.5" />
        <DiagramContent id={id} />
      </svg>
      <figcaption className="stand-diagram-cap">{caption}</figcaption>
    </figure>
  );
}

function DiagramContent({ id }: { id: VisualDiagramId }) {
  switch (id) {
    case 'alert-freeze':
      return (
        <g>
          {/* Горизонт и барьер */}
          <line x1="28" y1="168" x2="532" y2="168" stroke="#2C302E" strokeWidth="1.5" strokeDasharray="5 4" />
          {/* Силуэт настороженного слона (вид спереди-сбоку) */}
          <path
            d="M195 168 L195 122 Q188 86 218 76 L266 72 Q294 74 306 96 L312 168 L292 168 L290 128 L256 128 L254 168 L234 168 L234 126 L214 126 L212 168 Z"
            fill="#F4F1EA"
            stroke="#2C302E"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Уши под 90° */}
          <path d="M214 78 Q174 58 164 88 Q166 116 204 106 Z" fill="#F4F1EA" stroke="#2E5A44" strokeWidth="2.4" />
          <path d="M254 78 Q294 58 304 88 Q302 116 264 106 Z" fill="#F4F1EA" stroke="#2E5A44" strokeWidth="2.4" />
          {/* Голова */}
          <circle cx="234" cy="86" r="22" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2.2" />
          {/* Хобот-перископ вверх */}
          <path d="M234 94 Q236 52 252 38 Q262 30 268 42" fill="none" stroke="#2E5A44" strokeWidth="7" strokeLinecap="round" />
          <path d="M234 94 Q236 52 252 38 Q262 30 268 42" fill="none" stroke="#2C302E" strokeWidth="2" strokeLinecap="round" />
          {/* Дуга угла 90° */}
          <path d="M160 66 L160 88 L182 88" fill="none" stroke="#2E5A44" strokeWidth="1.8" />
          {/* Поясняющие подписи */}
          <text x="54" y="64" fill="#2C302E" fontSize="13" fontWeight="700">Уши ~ 90°</text>
          <text x="54" y="81" fill="#2C302E" fontSize="11.5">ловит звук</text>
          <line x1="126" y1="68" x2="164" y2="80" stroke="#2E5A44" strokeWidth="1.4" />
          <text x="342" y="46" fill="#2E5A44" fontSize="13" fontWeight="700">Хобот-перископ</text>
          <text x="342" y="63" fill="#2C302E" fontSize="11.5">сканирует запах сверху</text>
          <line x1="274" y1="42" x2="334" y2="46" stroke="#2E5A44" strokeWidth="1.4" />
          <text x="342" y="138" fill="#2C302E" fontSize="12" fontWeight="600">Корпус собран, шаг замер</text>
        </g>
      );

    case 'standing-rest':
      return (
        <g>
          <line x1="28" y1="168" x2="532" y2="168" stroke="#2C302E" strokeWidth="1.5" strokeDasharray="5 4" />
          {/* Слон в профиль в спокойной позе */}
          <path
            d="M150 168 L150 112 Q154 74 205 70 L282 70 Q314 74 322 104 L322 168 L302 168 L300 128 L254 128 L248 168 L228 168 L228 128 L184 128 L174 166 L158 168 Z"
            fill="#F4F1EA"
            stroke="#2C302E"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Расслабленное ухо опущено */}
          <path d="M276 74 Q256 76 254 108 Q266 122 284 106 Z" fill="#E8E4DA" stroke="#2E5A44" strokeWidth="2.2" />
          {/* Прикрытый глаз */}
          <path d="M294 86 Q300 90 306 86" fill="none" stroke="#2C302E" strokeWidth="2" strokeLinecap="round" />
          {/* Хобот спокойно опирается на землю */}
          <path d="M318 96 Q336 124 334 156 Q334 167 346 167" fill="none" stroke="#2E5A44" strokeWidth="7" strokeLinecap="round" />
          <path d="M318 96 Q336 124 334 156 Q334 167 346 167" fill="none" stroke="#2C302E" strokeWidth="2" strokeLinecap="round" />
          {/* Хвост расслаблен */}
          <path d="M150 96 Q142 122 146 144" fill="none" stroke="#2C302E" strokeWidth="2.4" strokeLinecap="round" />
          {/* Подписи */}
          <text x="372" y="72" fill="#2E5A44" fontSize="13" fontWeight="700">Уши опущены</text>
          <text x="372" y="89" fill="#2C302E" fontSize="11.5">веки прикрыты</text>
          <line x1="286" y1="88" x2="365" y2="74" stroke="#2E5A44" strokeWidth="1.4" />
          <text x="372" y="148" fill="#2E5A44" fontSize="13" fontWeight="700">Хобот на грунте</text>
          <text x="372" y="164" fill="#2C302E" fontSize="11.5">опора в покое</text>
          <line x1="348" y1="163" x2="368" y2="152" stroke="#2E5A44" strokeWidth="1.4" />
          <text x="44" y="145" fill="#2C302E" fontSize="12">Задняя нога</text>
          <text x="44" y="160" fill="#2C302E" fontSize="12">разгружена</text>
        </g>
      );

    case 'displacement-grass':
      return (
        <g>
          <line x1="28" y1="168" x2="532" y2="168" stroke="#2C302E" strokeWidth="1.5" strokeDasharray="5 4" />
          {/* Корпус */}
          <path
            d="M156 168 L156 112 Q162 78 214 74 L286 74 Q316 80 324 108 L324 168 L304 168 L302 128 L254 128 L252 168 L232 168 L232 128 L184 128 L182 168 Z"
            fill="#F4F1EA"
            stroke="#2C302E"
            strokeWidth="2.2"
          />
          {/* Хвост зажат плотно к ногам */}
          <path d="M156 102 Q160 128 164 148" fill="none" stroke="#B85D42" strokeWidth="4" strokeLinecap="round" />
          {/* Хобот закидывает пучок травы на спину */}
          <path d="M320 96 Q334 62 292 48 Q266 42 254 58" fill="none" stroke="#2E5A44" strokeWidth="6" strokeLinecap="round" />
          {/* Пучки травы в воздухе над спиной */}
          <path d="M236 56 L246 44 M244 58 L256 49 M222 64 L232 54 M206 68 L216 58" stroke="#2E5A44" strokeWidth="2.4" strokeLinecap="round" />
          <text x="358" y="64" fill="#2E5A44" fontSize="13" fontWeight="700">Бросок травы на спину</text>
          <text x="358" y="81" fill="#2C302E" fontSize="11.5">резким движением хобота</text>
          <text x="36" y="106" fill="#B85D42" fontSize="13" fontWeight="700">Хвост зажат</text>
          <text x="36" y="123" fill="#2C302E" fontSize="11.5">маркер напряжения</text>
          <line x1="126" y1="112" x2="156" y2="120" stroke="#B85D42" strokeWidth="1.5" />
        </g>
      );

    case 'trunk-to-mouth':
      return (
        <g>
          <line x1="28" y1="168" x2="532" y2="168" stroke="#2C302E" strokeWidth="1.5" strokeDasharray="5 4" />
          {/* Старшая самка слева */}
          <path
            d="M72 168 L74 100 Q84 64 142 62 Q188 64 198 102 L198 168 L174 168 L172 126 L110 126 L104 168 Z"
            fill="#F4F1EA"
            stroke="#2C302E"
            strokeWidth="2.2"
          />
          <circle cx="194" cy="96" r="2.5" fill="#2C302E" />
          <path d="M196 106 Q204 108 208 104" fill="none" stroke="#2C302E" strokeWidth="2" />
          {/* Младшая самка справа */}
          <path
            d="M472 168 L470 108 Q458 76 406 74 Q362 76 354 110 L354 168 L376 168 L378 130 L438 130 L442 168 Z"
            fill="#F4F1EA"
            stroke="#2C302E"
            strokeWidth="2.2"
          />
          {/* Хобот тянется к углу рта старшей */}
          <path d="M354 102 Q284 114 210 104" fill="none" stroke="#2E5A44" strokeWidth="7" strokeLinecap="round" />
          <circle cx="208" cy="104" r="9" fill="none" stroke="#2E5A44" strokeWidth="2" strokeDasharray="3 2" />
          <text x="206" y="54" fill="#2E5A44" fontSize="13" fontWeight="700">Жест «хобот в рот»</text>
          <text x="196" y="71" fill="#2C302E" fontSize="11.5">обмен запахом и подтверждение связи</text>
          <line x1="256" y1="78" x2="214" y2="98" stroke="#2E5A44" strokeWidth="1.4" />
        </g>
      );

    case 'mock-vs-real-charge':
      return (
        <g>
          {/* Разделение на два сравнения */}
          <line x1="280" y1="18" x2="280" y2="192" stroke="#2C302E" strokeWidth="1.3" strokeDasharray="4 4" />
          {/* Левая половина: демонстративный выпад */}
          <text x="30" y="36" fill="#2E5A44" fontSize="13" fontWeight="700">Демонстрация</text>
          <path d="M98 164 L100 108 Q106 76 144 74 L178 78 L184 164 Z" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2" />
          <path d="M138 74 Q108 54 104 86 Q116 102 142 94 Z" fill="#F4F1EA" stroke="#2E5A44" strokeWidth="2.2" />
          <path d="M180 84 Q202 88 212 120" fill="none" stroke="#2E5A44" strokeWidth="5.5" strokeLinecap="round" />
          <text x="30" y="188" fill="#2C302E" fontSize="11.5">Уши парусом, голова поднята</text>
          {/* Правая половина: реальная атака */}
          <text x="304" y="36" fill="#B85D42" fontSize="13" fontWeight="700">Реальный бросок</text>
          <path d="M368 164 L372 114 Q380 84 422 82 L456 88 L460 164 Z" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2" />
          {/* Уши прижаты назад */}
          <path d="M416 86 Q390 88 386 108 Q402 114 422 104 Z" fill="#E8E4DA" stroke="#B85D42" strokeWidth="2.2" />
          {/* Хобот подвёрнут под грудь */}
          <path d="M456 98 Q466 126 442 132" fill="none" stroke="#B85D42" strokeWidth="5.5" strokeLinecap="round" />
          <text x="304" y="188" fill="#2C302E" fontSize="11.5">Уши прижаты, хобот подвёрнут</text>
        </g>
      );

    case 'airlock-sequence':
      return (
        <g>
          {/* План шлюзовой камеры сверху */}
          <rect x="64" y="54" width="432" height="102" rx="6" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2" />
          {/* Шибер 1 и Шибер 2 */}
          <line x1="176" y1="44" x2="176" y2="166" stroke="#B85D42" strokeWidth="4" />
          <line x1="392" y1="44" x2="392" y2="166" stroke="#2E5A44" strokeWidth="4" strokeDasharray="6 3" />
          {/* Слон движется слева направо, хвост еще в створе Шибера 1 */}
          <ellipse cx="236" cy="105" rx="66" ry="26" fill="#E8E4DA" stroke="#2C302E" strokeWidth="2" />
          <path d="M170 105 L146 108" stroke="#B85D42" strokeWidth="3.5" strokeLinecap="round" />
          {/* Посты */}
          <circle cx="448" cy="105" r="11" fill="#2E5A44" />
          <text x="444" y="109" fill="#FFFFFF" fontSize="11" fontWeight="700">В</text>
          <text x="412" y="146" fill="#2E5A44" fontSize="11.5" fontWeight="700">Ведущий</text>

          <circle cx="176" cy="28" r="11" fill="#2C302E" />
          <text x="172" y="32" fill="#FFFFFF" fontSize="11" fontWeight="700">О</text>
          <text x="196" y="32" fill="#2C302E" fontSize="11.5" fontWeight="700">Оператор на галерее</text>

          <circle cx="176" cy="184" r="11" fill="#2E5A44" />
          <text x="172" y="188" fill="#FFFFFF" fontSize="11" fontWeight="700">С</text>
          <text x="196" y="188" fill="#2E5A44" fontSize="11.5" fontWeight="700">Споттер: «Хвост ещё в створе!»</text>
        </g>
      );

    case 'blind-spot-approach':
      return (
        <g>
          {/* Схема обзора сверху */}
          <rect x="44" y="128" width="472" height="10" fill="#2C302E" rx="2" />
          <text x="50" y="156" fill="#2C302E" fontSize="11.5">Барьер защищённого контакта</text>
          {/* Слон у решётки */}
          <ellipse cx="286" cy="86" rx="74" ry="28" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2.2" />
          {/* Секторы обзора спереди/сбоку и слепой сектор сзади */}
          <path d="M214 86 L112 52 L112 120 Z" fill="#B85D42" fillOpacity="0.22" stroke="#B85D42" strokeWidth="1.6" strokeDasharray="4 3" />
          <text x="52" y="42" fill="#B85D42" fontSize="12.5" fontWeight="700">Слепой сектор сзади</text>
          <text x="52" y="184" fill="#2E5A44" fontSize="12" fontWeight="700">Внешняя безопасная дорожка — подход только с голосовой маркировкой</text>
          <circle cx="152" cy="178" r="9" fill="#2E5A44" />
          <path d="M164 174 Q174 166 184 174" fill="none" stroke="#2E5A44" strokeWidth="2" />
        </g>
      );

    case 'tools-near-grille':
      return (
        <g>
          {/* Барьер вертикальный */}
          <line x1="250" y1="24" x2="250" y2="186" stroke="#2C302E" strokeWidth="5" />
          <line x1="250" y1="54" x2="250" y2="156" stroke="#E8E4DA" strokeWidth="2" strokeDasharray="8 8" />
          {/* Зона вытянутого хобота */}
          <path d="M250 36 A 145 145 0 0 1 250 174" fill="#B85D42" fillOpacity="0.14" stroke="#B85D42" strokeWidth="2" strokeDasharray="5 4" />
          {/* Жёлтая/зелёная безопасная линия */}
          <line x1="420" y1="24" x2="420" y2="186" stroke="#2E5A44" strokeWidth="3" strokeDasharray="7 4" />
          {/* Хобот тянется через решётку к швабре */}
          <path d="M170 96 Q240 100 310 112" fill="none" stroke="#2C302E" strokeWidth="8" strokeLinecap="round" />
          {/* Швабра внутри опасной зоны */}
          <line x1="316" y1="62" x2="338" y2="158" stroke="#B85D42" strokeWidth="4" strokeLinecap="round" />
          <text x="44" y="46" fill="#2C302E" fontSize="12.5" fontWeight="700">Вольер</text>
          <text x="272" y="46" fill="#B85D42" fontSize="12" fontWeight="700">Радиус хобота ~2 м</text>
          <text x="434" y="46" fill="#2E5A44" fontSize="12" fontWeight="700">Чистая зона</text>
          <text x="434" y="64" fill="#2C302E" fontSize="11">весь инвентарь</text>
          <text x="434" y="79" fill="#2C302E" fontSize="11">хранится здесь</text>
        </g>
      );

    case 'corridor-deescalation':
      return (
        <g>
          {/* Узкий прогон */}
          <rect x="68" y="54" width="424" height="96" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2" />
          {/* Передний шибер закрыт, задний приоткрывают для отхода */}
          <line x1="414" y1="48" x2="414" y2="156" stroke="#2C302E" strokeWidth="4" />
          <line x1="150" y1="48" x2="150" y2="156" stroke="#2E5A44" strokeWidth="4" strokeDasharray="6 4" />
          {/* Стрелка отхода назад в знакомый отсек */}
          <ellipse cx="294" cy="102" rx="58" ry="24" fill="#E8E4DA" stroke="#B85D42" strokeWidth="2.2" />
          <path d="M222 102 L166 102 M176 94 L166 102 L176 110" fill="none" stroke="#2E5A44" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <text x="72" y="38" fill="#2E5A44" fontSize="12.5" fontWeight="700">1. Приводы СТОП · 2. Открыть путь отхода в знакомый отсек</text>
          <text x="168" y="182" fill="#2C302E" fontSize="12">Никакого дожима шибером при тревоге в прогоне</text>
        </g>
      );

    case 'lock-verification':
      return (
        <g>
          <rect x="74" y="42" width="176" height="126" rx="10" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2" />
          <text x="108" y="72" fill="#2C302E" fontSize="13" fontWeight="700">1. Замок шибера</text>
          <rect x="116" y="90" width="92" height="44" rx="6" fill="#E8E4DA" stroke="#2E5A44" strokeWidth="2.2" />
          <circle cx="144" cy="112" r="9" fill="#2E5A44" />
          <line x1="153" y1="112" x2="192" y2="112" stroke="#2E5A44" strokeWidth="5" strokeLinecap="round" />
          <text x="104" y="154" fill="#2E5A44" fontSize="11.5" fontWeight="600">стопор проверен лично</text>

          <rect x="310" y="42" width="176" height="126" rx="10" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2" />
          <text x="342" y="72" fill="#2C302E" fontSize="13" fontWeight="700">2. Сверка в паре</text>
          <circle cx="372" cy="112" r="14" fill="#2E5A44" />
          <circle cx="424" cy="112" r="14" fill="#2C302E" />
          <line x1="388" y1="112" x2="408" y2="112" stroke="#2E5A44" strokeWidth="2.5" strokeDasharray="3 3" />
          <text x="328" y="154" fill="#2E5A44" fontSize="11.5" fontWeight="600">все слоны подтверждены</text>
        </g>
      );

    case 'long-fibers':
      return (
        <g>
          {/* Проба болюса и линейка */}
          <ellipse cx="176" cy="108" rx="88" ry="52" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2" />
          {/* Длинные непереваренные волокна */}
          <path d="M124 94 L198 86 M136 112 L222 104 M142 128 L214 126 M116 106 L176 118" stroke="#B85D42" strokeWidth="3.5" strokeLinecap="round" />
          {/* Линейка справа */}
          <rect x="304" y="64" width="196" height="36" rx="4" fill="#F4F1EA" stroke="#2C302E" strokeWidth="1.8" />
          <line x1="324" y1="64" x2="324" y2="80" stroke="#2C302E" strokeWidth="1.5" />
          <line x1="364" y1="64" x2="364" y2="76" stroke="#2C302E" strokeWidth="1.5" />
          <line x1="404" y1="64" x2="404" y2="82" stroke="#2C302E" strokeWidth="1.8" />
          <line x1="444" y1="64" x2="444" y2="76" stroke="#2C302E" strokeWidth="1.5" />
          <line x1="484" y1="64" x2="484" y2="82" stroke="#B85D42" strokeWidth="2" />
          <text x="318" y="95" fill="#2C302E" fontSize="10.5">0</text>
          <text x="394" y="95" fill="#2C302E" fontSize="10.5">20 мм</text>
          <text x="466" y="95" fill="#B85D42" fontSize="10.5" fontWeight="700">40 мм</text>
          <text x="304" y="132" fill="#B85D42" fontSize="13" fontWeight="700">Волокна длиннее 20 мм</text>
          <text x="304" y="150" fill="#2C302E" fontSize="12">Признак износа или смены моляров</text>
        </g>
      );

    case 'dry-crumbly-dung':
      return (
        <g>
          {/* Слева: сухой рассыпчатый навоз */}
          <rect x="44" y="42" width="218" height="126" rx="10" fill="#F4F1EA" stroke="#B85D42" strokeWidth="1.8" />
          <circle cx="114" cy="100" r="20" fill="#E8E4DA" stroke="#B85D42" strokeWidth="2" strokeDasharray="4 2" />
          <circle cx="158" cy="112" r="16" fill="#E8E4DA" stroke="#B85D42" strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="192" cy="96" r="14" fill="#E8E4DA" stroke="#B85D42" strokeWidth="2" />
          <circle cx="136" cy="134" r="6" fill="#B85D42" />
          <circle cx="176" cy="136" r="5" fill="#B85D42" />
          <text x="64" y="66" fill="#B85D42" fontSize="12.5" fontWeight="700">Сухие мелкие комки</text>
          {/* Справа: нормальный болюс + поилка */}
          <rect x="298" y="42" width="218" height="126" rx="10" fill="#F4F1EA" stroke="#2E5A44" strokeWidth="1.8" />
          <text x="320" y="66" fill="#2E5A44" fontSize="12.5" fontWeight="700">Проверить поилку</text>
          <path d="M398 86 Q418 112 418 124 A 20 20 0 1 1 378 124 Q378 112 398 86 Z" fill="#E8E4DA" stroke="#2E5A44" strokeWidth="2.2" />
          <text x="320" y="156" fill="#2C302E" fontSize="11.5">Дебит клапана и тёплое питьё</text>
        </g>
      );

    case 'sour-fermentation':
      return (
        <g>
          <ellipse cx="184" cy="114" rx="92" ry="44" fill="#F4F1EA" stroke="#B85D42" strokeWidth="2.2" />
          <circle cx="152" cy="106" r="6" fill="none" stroke="#B85D42" strokeWidth="1.8" />
          <circle cx="192" cy="118" r="8" fill="none" stroke="#B85D42" strokeWidth="1.8" />
          <circle cx="218" cy="104" r="5" fill="none" stroke="#B85D42" strokeWidth="1.8" />
          {/* Волнистые линии резкого запаха */}
          <path d="M150 64 Q142 50 152 38 M184 62 Q176 48 186 36 M218 64 Q210 50 220 38" fill="none" stroke="#B85D42" strokeWidth="2.2" strokeLinecap="round" />
          <text x="306" y="76" fill="#B85D42" fontSize="13" fontWeight="700">Резкий кислый запах + слизь</text>
          <text x="306" y="96" fill="#2C302E" fontSize="12">Брожение сахаров в задней кишке</text>
          <line x1="306" y1="112" x2="508" y2="112" stroke="#2C302E" strokeWidth="1" strokeDasharray="3 3" />
          <text x="306" y="132" fill="#2E5A44" fontSize="12" fontWeight="700">Убрать сладкие плоды и зерно</text>
          <text x="306" y="149" fill="#2C302E" fontSize="11.5">Оставить только сено и воду</text>
        </g>
      );

    case 'coarse-roots':
      return (
        <g>
          {/* Слева опасные шайбы */}
          <rect x="44" y="38" width="218" height="134" rx="10" fill="#F4F1EA" stroke="#B85D42" strokeWidth="1.8" />
          <text x="64" y="64" fill="#B85D42" fontSize="12.5" fontWeight="700">Опасно: крупные «шайбы»</text>
          <circle cx="118" cy="112" r="24" fill="#E8E4DA" stroke="#B85D42" strokeWidth="2.4" />
          <circle cx="184" cy="118" r="20" fill="#E8E4DA" stroke="#B85D42" strokeWidth="2.4" />
          <text x="64" y="158" fill="#2C302E" fontSize="11.5">Риск удушья и непереваривания</text>
          {/* Справа безопасная нарезка */}
          <rect x="298" y="38" width="218" height="134" rx="10" fill="#F4F1EA" stroke="#2E5A44" strokeWidth="1.8" />
          <text x="318" y="64" fill="#2E5A44" fontSize="12.5" fontWeight="700">Безопасно: продольные бруски</text>
          <rect x="330" y="90" width="68" height="14" rx="4" fill="#E8E4DA" stroke="#2E5A44" strokeWidth="2" />
          <rect x="342" y="112" width="76" height="14" rx="4" fill="#E8E4DA" stroke="#2E5A44" strokeWidth="2" />
          <rect x="412" y="90" width="70" height="14" rx="4" fill="#E8E4DA" stroke="#2E5A44" strokeWidth="2" />
          <text x="318" y="158" fill="#2C302E" fontSize="11.5">Легко пережёвывается молярами</text>
        </g>
      );

    case 'sand-sediment':
      return (
        <g>
          {/* Ведро с промывкой */}
          <path d="M118 52 L242 52 L226 168 L134 168 Z" fill="#F4F1EA" stroke="#2C302E" strokeWidth="2.2" />
          <line x1="125" y1="90" x2="235" y2="90" stroke="#2E5A44" strokeWidth="2" strokeDasharray="5 3" />
          {/* Слой песка на дне */}
          <path d="M136 146 L224 146 L226 168 L134 168 Z" fill="#B85D42" fillOpacity="0.35" stroke="#B85D42" strokeWidth="1.6" />
          <circle cx="158" cy="158" r="2" fill="#2C302E" />
          <circle cx="176" cy="154" r="2" fill="#2C302E" />
          <circle cx="196" cy="160" r="2" fill="#2C302E" />
          <text x="284" y="76" fill="#B85D42" fontSize="13" fontWeight="700">Плотный слой песка на дне</text>
          <text x="284" y="96" fill="#2C302E" fontSize="12">Накапливается при кормлении с грунта</text>
          <text x="284" y="132" fill="#2E5A44" fontSize="12.5" fontWeight="700">Сено — только на чистые маты</text>
          <text x="284" y="150" fill="#2C302E" fontSize="11.5">и в кормовые столы</text>
        </g>
      );
  }
}
