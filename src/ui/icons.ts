/** Hand-drawn inline SVG icons. Every call returns markup with its own gradient ids, so icons can be repeated or hidden freely. */
import type { CatId, HatId, ItemId } from '../core/types';

export const INK = '#2b1a3d';
let uid = 0;
/** `%` inside the markup becomes a unique id suffix. */
function svg(body: string, box = '0 0 100 100', cls = 'ico'): string {
  const u = '_' + (++uid).toString(36);
  return `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body.replace(/%/g, u)}</svg>`;
}
type Stop = [number, string, number?];
const stops = (s: Stop[]) => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
const lin = (id: string, s: Stop[], x2 = 0, y2 = 1) => `<linearGradient id="${id}%" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;
const rad = (id: string, s: Stop[], cx = 0.36, cy = 0.3, r = 0.75) => `<radialGradient id="${id}%" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`;
const S = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const spark = (x: number, y: number, r: number, c = '#fff') => `<path fill="${c}" d="M${x} ${y - r}Q${x + r * .16} ${y - r * .16} ${x + r} ${y}Q${x + r * .16} ${y + r * .16} ${x} ${y + r}Q${x - r * .16} ${y + r * .16} ${x - r} ${y}Q${x - r * .16} ${y - r * .16} ${x} ${y - r}Z"/>`;
const paw = (fill: string, x: number, y: number, s: number, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}" ${extra}><path d="M0 -2C9 -2 18 8 18 16C18 24 11 25 0 22C-11 25 -18 24 -18 16C-18 8 -9 -2 0 -2Z"/><ellipse cx="-19" cy="-2" rx="6.4" ry="8.4" transform="rotate(-28 -19 -2)"/><ellipse cx="-7.6" cy="-13.5" rx="6.6" ry="9" transform="rotate(-9 -7.6 -13.5)"/><ellipse cx="7.6" cy="-13.5" rx="6.6" ry="9" transform="rotate(9 7.6 -13.5)"/><ellipse cx="19" cy="-2" rx="6.4" ry="8.4" transform="rotate(28 19 -2)"/></g>`;

const LEAF = 'M0 2Q-10 2 -14 -7Q-22 -12 -19 -20Q-24 -28 -17 -35Q-15 -45 0 -57Q15 -45 17 -35Q24 -28 19 -20Q22 -12 14 -7Q10 2 0 2Z';
const BOLT = 'M58 40L36 66L50 68L42 92L70 60L55 58Z';

const ITEMS: Record<ItemId, string> = {
  zoomies: `<defs>${lin('l', [[0, '#c6f264'], [.5, '#5fcf45'], [1, '#1d9a4c']])}${lin('b', [[0, '#fff27a'], [1, '#ffae1a']])}</defs>
    <g transform="translate(50 62)">
      <g transform="rotate(-58)"><path d="${LEAF}" fill="url(#l%)" ${S}/><path d="M0 -6V-44M0 -18L-9 -26M0 -18L9 -26M0 -30L-7 -36M0 -30L7 -36" fill="none" stroke="#e6ffb0" stroke-width="2.6" stroke-linecap="round" opacity=".85"/></g>
      <g transform="rotate(58)"><path d="${LEAF}" fill="url(#l%)" ${S}/><path d="M0 -6V-44M0 -18L-9 -26M0 -18L9 -26M0 -30L-7 -36M0 -30L7 -36" fill="none" stroke="#e6ffb0" stroke-width="2.6" stroke-linecap="round" opacity=".85"/></g>
      <path d="${LEAF}" fill="url(#l%)" ${S}/><path d="M0 -20V-44M0 -30L-7 -36M0 -30L7 -36" fill="none" stroke="#e6ffb0" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>
    </g>
    <path d="${BOLT}" fill="url(#b%)" ${S}/><path d="M54 48L43 62" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".9"/>${spark(84, 78, 8, '#fff6b8')}${spark(18, 82, 6, '#fff6b8')}`,

  yarn: `<defs>${rad('g', [[0, '#ff9d86'], [.5, '#ff5e55'], [1, '#c92a4c']])}<clipPath id="c%"><circle cx="47" cy="46" r="36"/></clipPath></defs>
    <path d="M60 76C70 92 92 90 90 74C89 66 80 68 82 75" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/>
    <circle cx="47" cy="46" r="36" fill="url(#g%)"/>
    <g clip-path="url(#c%)" fill="none" stroke-linecap="round"><g stroke="#a81b45" stroke-width="3" opacity=".75"><path d="M6 40C24 14 52 4 78 12"/><path d="M8 54C24 26 56 12 88 24"/><path d="M12 68C28 40 58 24 90 38"/><path d="M42 88C36 66 44 46 60 34"/><path d="M56 88C50 70 58 54 74 42"/><path d="M70 82C66 70 72 60 86 52"/><path d="M20 78C22 72 26 66 31 61"/></g>
    <g stroke="#ffc2ae" stroke-width="2.6" opacity=".9"><path d="M7 46C24 19 54 7 82 16"/><path d="M10 60C26 32 57 17 90 30"/><path d="M49 88C43 68 51 50 67 38"/></g></g>
    <circle cx="47" cy="46" r="36" fill="none" ${S}/>
    <path d="M60 76C70 92 92 90 90 74C89 66 80 68 82 75" fill="none" stroke="#ff6a5c" stroke-width="5.5" stroke-linecap="round"/>
    <ellipse cx="31" cy="26" rx="9" ry="5.5" transform="rotate(-38 31 26)" fill="#fff" opacity=".85"/>`,

  mouse: `<defs>${lin('g', [[0, '#dfe9fb'], [.5, '#9fb3dc'], [1, '#6577ab']])}${lin('k', [[0, '#fff0a0'], [1, '#f0a01c']])}${rad('e', [[0, '#ffd3dc'], [1, '#ff8fa8']])}</defs>
    <path d="M16 66C2 64 2 48 10 44" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M16 66C2 64 2 48 10 44" fill="none" stroke="#ff9fb4" stroke-width="4" stroke-linecap="round"/>
    <path d="M36 44L29 24" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M36 44L29 24" stroke="#f5b32e" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M28 22C16 30 6 24 9 14C12 6 23 8 28 18C27 7 36 0 43 6C50 13 41 24 28 22Z" fill="url(#k%)" ${S}/><circle cx="17" cy="17" r="3" fill="${INK}"/><circle cx="37" cy="12" r="3" fill="${INK}"/>
    <path d="M13 68C13 44 34 34 54 38C74 42 92 58 94 68C95 75 90 78 84 78H24C16 78 13 75 13 68Z" fill="url(#g%)" ${S}/>
    <path d="M22 60C27 50 38 45 48 45" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".85"/>
    <circle cx="58" cy="36" r="15" fill="url(#g%)" ${S}/><circle cx="58" cy="37" r="7.8" fill="url(#e%)"/>
    <circle cx="77" cy="60" r="5.4" fill="${INK}"/><circle cx="78.8" cy="58" r="1.9" fill="#fff"/><circle cx="93" cy="68" r="5.2" fill="#ff7d95" stroke="${INK}" stroke-width="3.6"/>
    <g ${S}><circle cx="34" cy="82" r="10" fill="#ff6b57"/><circle cx="70" cy="82" r="10" fill="#ff6b57"/></g><circle cx="34" cy="82" r="3.2" fill="#fff0d0"/><circle cx="70" cy="82" r="3.2" fill="#fff0d0"/>`,

  cucumber: `<defs>${lin('g', [[0, '#b4ec5a'], [.45, '#4fb83c'], [1, '#17763b']])}</defs><g transform="rotate(-36 50 50)">
    <path d="M22 32H80C92 32 92 70 80 70H22C-2 70 -2 32 22 32Z" fill="url(#g%)" ${S}/>
    <path d="M14 43C30 40 50 40 68 42M12 55C30 58 50 58 68 57" fill="none" stroke="#d9f889" stroke-width="3.4" stroke-linecap="round" opacity=".7"/>
    <g fill="#115f33" opacity=".75"><circle cx="24" cy="49" r="2.5"/><circle cx="38" cy="51" r="2.5"/><circle cx="52" cy="48.5" r="2.5"/><circle cx="31" cy="63" r="2.2"/><circle cx="46" cy="64" r="2.2"/><circle cx="60" cy="63" r="2.2"/></g>
    <path d="M18 38H56" stroke="#fff" stroke-width="4.6" stroke-linecap="round" opacity=".85"/>
    <ellipse cx="80" cy="51" rx="12.5" ry="19" fill="#5cc043" ${S}/><ellipse cx="80.5" cy="51" rx="8" ry="13.6" fill="#eefbc2"/><g fill="#a9d860"><ellipse cx="80" cy="43" rx="1.7" ry="3"/><ellipse cx="80" cy="59" rx="1.7" ry="3"/><ellipse cx="76.4" cy="51" rx="1.7" ry="3"/><ellipse cx="84" cy="51" rx="1.7" ry="3"/></g></g>`,

  bubble: `<defs>${rad('g', [[0, '#ffffff', .95], [.3, '#bdf4ff', .75], [.72, '#4fd0f2', .8], [1, '#1b8fd0', .95]], .4, .36, .68)}</defs>
    <circle cx="48" cy="50" r="38" fill="url(#g%)" ${S}/>
    ${paw('#fff', 49, 54, .84, 'opacity=".96"')}
    <path d="M19 47C20 32 30 21 44 19" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/><circle cx="18.6" cy="57" r="3.2" fill="#fff"/>
    <path d="M60 80C70 76 77 68 79 58" fill="none" stroke="#ffd1f0" stroke-width="5" stroke-linecap="round" opacity=".9"/>
    <circle cx="87" cy="17" r="8" fill="#a9ecff" stroke="${INK}" stroke-width="4"/><circle cx="84.6" cy="14.6" r="2.3" fill="#fff"/>`,

  storm: `<defs>${lin('g', [[0, '#b59bf0'], [.55, '#7257c4'], [1, '#45308c']])}${lin('b', [[0, '#fff58a'], [1, '#ffb01c']])}</defs>
    <path d="M53 52L33 78H47L40 98L70 68H55L64 52Z" fill="url(#b%)" ${S}/>
    <path d="M22 64C2 64 0 40 17 36C15 18 36 8 48 20C58 4 84 12 82 32C100 34 99 63 80 64Z" fill="url(#g%)" ${S}/>
    <path d="M22 30C24 21 34 19 40 25M55 22C60 15 70 15 74 22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/>
    <path d="M13 53C22 59 32 58 38 54C46 60 60 60 66 54C74 59 82 58 88 53" fill="none" stroke="#38246f" stroke-width="4" stroke-linecap="round" opacity=".5"/>
    <path d="M30 37L42 42M70 37L58 42" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="38" cy="46" r="4.6" fill="${INK}"/><circle cx="62" cy="46" r="4.6" fill="${INK}"/><circle cx="39.5" cy="44.6" r="1.6" fill="#fff"/><circle cx="63.5" cy="44.6" r="1.6" fill="#fff"/>`,

  star: `<defs>${rad('g', [[0, '#fffbd0'], [.35, '#ffd83d'], [.8, '#f59a12'], [1, '#cc6a08']])}${lin('r', [[0, '#ff8a75'], [1, '#d92f4b']])}</defs>
    <circle cx="50" cy="60" r="33" fill="url(#g%)" ${S}/>
    <path d="M18.5 56C36 65 64 65 81.500 56" fill="none" stroke="${INK}" stroke-width="13"/><path d="M19 56C36 65 64 65 81 56" fill="none" stroke="#ffe277" stroke-width="5.5"/>
    <path d="M50 71V90" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="72" r="6" fill="${INK}"/>
    <ellipse cx="34" cy="42" rx="8" ry="5" transform="rotate(-38 34 42)" fill="#fff" opacity=".95"/>
    <path d="M50 24C40 8 18 6 18 20C18 34 38 33 50 24C60 8 82 6 82 20C82 34 62 33 50 24Z" fill="url(#r%)" ${S}/><circle cx="50" cy="24" r="8" fill="#ff7c68" ${S}/><path d="M26 17C29 14 33 15 36 17M64 17C67 14 71 15 74 17" stroke="#ffd0c4" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    ${spark(88, 44, 9, '#fffbe0')}${spark(11, 46, 7, '#fffbe0')}`,

  box: `<defs>${lin('g', [[0, '#f3c98d'], [1, '#c98a4b']])}${lin('f', [[0, '#ffe0ae'], [1, '#e0a566']])}</defs>
    <path d="M18 46H82L76 26H24Z" fill="#6b3f2c" ${S}/>
    <path d="M30 50C28 32 29 22 32 11L43 20C48 18.500 53 18.500 58 20L69 11C72 22 73 32 71 50Z" fill="#3b2a55" ${S}/>
    <ellipse cx="41" cy="34" rx="6.6" ry="7.4" fill="#ffe14a"/><ellipse cx="60" cy="34" rx="6.600" ry="7.4" fill="#ffe14a"/><ellipse cx="41.500" cy="34.500" rx="3" ry="6" fill="${INK}"/><ellipse cx="60" cy="34.500" rx="3" ry="6" fill="${INK}"/><circle cx="43.300" cy="31" r="1.9" fill="#fff"/><circle cx="62" cy="31" r="1.9" fill="#fff"/>
    <path d="M17 46H83L78 84C77.500 89 75 91 71 91H29C25 91 22.500 89 22 84Z" fill="url(#g%)" ${S}/>
    <path d="M17 46L2 58L14 66L25 47ZM83 46L98 58L86 66L75 47Z" fill="url(#f%)" ${S}/>
    <path d="M45 47H55V57L52.500 55L50 57L47.500 55L45 57Z" fill="#fff0cf" opacity=".9"/>
    <path d="M33 69H60M54 62.500L61 69L54 75.500" transform="translate(2 -3)" fill="none" stroke="#fff" stroke-width="5.400" stroke-linecap="round" stroke-linejoin="round"/><path d="M67 80H40M46 74L39 80L46 86" transform="translate(-2 -1)" fill="none" stroke="#1b9a94" stroke-width="5.400" stroke-linecap="round" stroke-linejoin="round"/>`,
};
/** Full-colour item icon. */
export const itemIcon = (id: ItemId): string => svg(ITEMS[id], '-3 -3 106 106');

const UI = {
  fish: `<defs>${lin('g', [[0, '#ffe98a'], [.5, '#ffb728'], [1, '#f07b16']])}</defs><path d="M66 50L92 27C98 23 98 32 95 40Q92 50 95 60C98 68 98 77 92 73Z" fill="url(#g%)" ${S}/><path d="M38 28C46 12 60 14 64 20L62 32Z" fill="#ff9a2a" ${S}/><path d="M5 52C14 32 34 25 48 28C62 31 72 42 76 50C72 60 62 72 46 75C30 77 13 68 5 52Z" fill="url(#g%)" ${S}/><path d="M42 36C48 44 48 58 41 67" fill="none" stroke="#c95c0c" stroke-width="4" stroke-linecap="round"/><path d="M54 44C57 47 57 52 54 56M63 45C66 48 66 52 63 55" fill="none" stroke="#fff3bd" stroke-width="3.600" stroke-linecap="round"/><circle cx="26" cy="47" r="5.500" fill="${INK}"/><circle cx="27.800" cy="45" r="2" fill="#fff"/><path d="M22 36C27 33 32 32 37 32" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  trophy: `<defs>${lin('g', [[0, '#fff3a0'], [.5, '#ffc629'], [1, '#ee8a12']])}</defs><path d="M26 24H10C8 44 18 54 34 54M74 24H90C92 44 82 54 66 54" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M26 24H10C8 44 18 54 34 54M74 24H90C92 44 82 54 66 54" fill="none" stroke="#ffc629" stroke-width="4.500" stroke-linecap="round"/><path d="M44 62H56V76H44Z" fill="#e8860f" ${S}/><path d="M30 76H70L76 92H24Z" fill="#ff6b57" ${S}/><path d="M22 18L27 5L40 12H60L73 5L78 18C78 46 70 66 50 66C30 66 22 46 22 18Z" fill="url(#g%)" ${S}/><path d="M32 24C32 38 36 48 42 54" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"/>${paw('#c96a08', 55, 34, .52)}`,
  cat: `<path d="M12 56C9 36 11 20 16 8C17 5 20 5 22 7L37 20C45 17.500 55 17.500 63 20L78 7C80 5 83 5 84 8C89 20 91 36 88 56C86 78 68 88 50 88C32 88 14 78 12 56Z" fill="#fff6e4" ${S}/><ellipse cx="33" cy="52" rx="8" ry="10" fill="${INK}"/><ellipse cx="67" cy="52" rx="8" ry="10" fill="${INK}"/><circle cx="36" cy="48" r="3" fill="#fff"/><circle cx="70" cy="48" r="3" fill="#fff"/><path d="M45 62H55L50 67Z" fill="#ff6b57" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M40 72C44 76 48 74 50 69C52 74 56 76 60 72" fill="none" stroke="${INK}" stroke-width="3.600" stroke-linecap="round"/>`,
  flag: `<path d="M18 8V94" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M18 8V94" stroke="#ffc629" stroke-width="4" stroke-linecap="round"/><path d="M20 14C38 4 54 24 90 12L84 58C54 70 40 48 20 60Z" fill="#fff" ${S}/><path d="M22 15C30 11 38 13 44 15.500L43 34C36 31 29 32 22 35ZM66 18C73 18 80 16 87 14L85 34C79 37 72 38 65 38ZM43 34C50 37 57 38 65 38L63 58C56 57 49 54 42 53Z" fill="${INK}"/>`,
  paw: paw('currentColor', 50, 52, 1.75),
  gear: `<path fill="currentColor" fill-rule="evenodd" d="M41 6H59L62 20L69 23L81 15L94 28L85 40L88 46.500L95 41V59L82 62L78 69L85 81L72 94L60 85L59 95H41L38 82L31 78L19 86L6 73L15 60L5 59V41L18 38L22 31L14 19L27 6L39 15Z M50 34A16 16 0 1 0 50 66A16 16 0 1 0 50 34Z" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>`,
  help: `<path d="M30 34C30 6 72 8 70 34C69 50 50 50 50 64" fill="none" stroke="currentColor" stroke-width="17" stroke-linecap="round"/><circle cx="50" cy="88" r="10.500" fill="currentColor"/>`,
  pause: `<rect x="20" y="14" width="22" height="72" rx="9" fill="currentColor"/><rect x="58" y="14" width="22" height="72" rx="9" fill="currentColor"/>`,
  play: `<path d="M28 18C28 11 34 9 39 12L84 43C89 47 89 53 84 57L39 88C34 91 28 89 28 82Z" fill="currentColor"/>`,
  back: `<path d="M56 18L24 50L56 82M26 50H84" fill="none" stroke="currentColor" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>`,
  up: `<path d="M50 14L88 56C91 60 89 65 84 65H68V80C68 86 65 88 60 88H40C35 88 32 86 32 80V65H16C11 65 9 60 12 56Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>`,
  down: `<path d="M50 86L88 44C91 40 89 35 84 35H68V20C68 14 65 12 60 12H40C35 12 32 14 32 20V35H16C11 35 9 40 12 44Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>`,
  restart: `<path d="M80 34A34 34 0 1 0 84 56" fill="none" stroke="currentColor" stroke-width="15" stroke-linecap="round"/><path d="M88 8V42H54Z" fill="currentColor" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>`,
  home: `<path d="M14 48L50 16L86 48V80C86 86 83 89 77 89H61V66H39V89H23C17 89 14 86 14 80Z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>`,
  clock: `<circle cx="50" cy="54" r="34" fill="#fff6e4" ${S}/><path d="M50 34V55L64 63" fill="none" stroke="#ff6b57" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 8H60M50 9V20" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`,
  lock: `<path d="M30 46V32C30 6 70 6 70 32V46" fill="none" stroke="currentColor" stroke-width="12"/><rect x="18" y="44" width="64" height="46" rx="13" fill="currentColor"/>`,
  check: `<path d="M18 54L40 76L82 26" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>`,
  music: `<path d="M38 76V22L82 12V66" fill="none" stroke="currentColor" stroke-width="11" stroke-linejoin="round"/><ellipse cx="26" cy="77" rx="16" ry="12.500" fill="currentColor"/><ellipse cx="70" cy="67" rx="16" ry="12.500" fill="currentColor"/>`,
  sound: `<path d="M10 38H26L50 16V84L26 62H10Z" fill="currentColor" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="M66 36C74 44 74 56 66 64M79 22C95 38 95 62 79 78" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>`,
  sparkle: spark(42, 54, 40, 'currentColor') + spark(80, 22, 18, 'currentColor'),
  shake: `<rect x="32" y="14" width="36" height="72" rx="10" fill="none" stroke="currentColor" stroke-width="10"/><path d="M18 30L10 40L18 50L10 60L18 70M82 30L90 40L82 50L90 60L82 70" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
  swap: `<path d="M14 34H78M62 16L82 34L62 52M86 68H22M38 50L18 68L38 86" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
  warn: `<path d="M43 14C46 8 54 8 57 14L92 78C95 84 92 90 85 90H15C8 90 5 84 8 78Z" fill="#ffc629" ${S}/><path d="M50 36V58" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><circle cx="50" cy="74" r="6.500" fill="${INK}"/>`,
  star5: `<defs>${lin('g', [[0, '#fff3a0'], [1, '#ffae1a']])}</defs><path d="M50 8L62 36L92 39L69 59L76 89L50 73L24 89L31 59L8 39L38 36Z" fill="url(#g%)" ${S}/>`,
} as const;
export type UiIcon = keyof typeof UI;
export const icon = (id: UiIcon): string => svg(UI[id]);

// ───────────── Hats ─────────────
const HATS_ART: Record<HatId, string> = {
  none: `<path d="M14 62C12 42 14 28 19 17L38 31C46 29 54 29 62 31L81 17C86 28 88 42 86 62" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="11 10" opacity=".55"/><path d="M34 52L66 80M66 52L34 80" stroke="#ff6b57" stroke-width="9" stroke-linecap="round"/>`,
  bow: `<defs>${lin('g', [[0, '#ff9ab8'], [1, '#e8336d']])}</defs><path d="M50 50C36 22 8 20 8 38C8 48 8 56 8 66C9 82 38 78 50 50C62 22 92 20 92 38V66C91 82 62 78 50 50Z" fill="url(#g%)" ${S}/><path d="M22 42C27 42 33 46 38 49M78 42C73 42 67 46 62 49" stroke="#a81b50" stroke-width="4" stroke-linecap="round" fill="none"/><rect x="39" y="37" width="22" height="27" rx="9" fill="#ff7ba3" ${S}/><path d="M18 34C22 31 27 32 31 34" stroke="#ffe0ea" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  cap: `<defs>${lin('g', [[0, '#ff8d74'], [1, '#e23c48']])}${lin('h', [[0, '#3fdcc9'], [1, '#0f9a97']])}</defs><path d="M12 62C10 34 28 20 48 20C68 20 78 36 78 60Z" fill="url(#g%)" ${S}/><path d="M46 21C40 32 38 46 40 61" fill="none" stroke="#a82238" stroke-width="3.600"/><circle cx="48" cy="18" r="6" fill="#ff8d74" ${S}/><path d="M10 62C30 54 60 52 78 58C92 62 98 70 92 75C74 70 44 70 14 74C8 74 6 66 10 62Z" fill="url(#h%)" ${S}/>${paw('#fff6e4', 59, 43, .46)}<path d="M20 48C22 38 27 32 33 29" stroke="#fff" stroke-width="5" opacity=".75" stroke-linecap="round" fill="none"/>`,
  beanie: `<defs>${lin('g', [[0, '#6fe3f2'], [1, '#1f8fd0']])}</defs><circle cx="50" cy="17" r="13" fill="#fff6e4" ${S}/><path d="M14 66C12 40 28 26 50 26C72 26 88 40 86 66Z" fill="url(#g%)" ${S}/><path d="M22 48L34 38L46 48L58 38L70 48L80 40" fill="none" stroke="#fff6e4" stroke-width="5.500" stroke-linejoin="round" stroke-linecap="round"/><rect x="8" y="60" width="84" height="24" rx="12" fill="#ffc629" ${S}/><path d="M26 63V81M42 62V82M58 62V82M74 63V81" stroke="#c97c0a" stroke-width="4" stroke-linecap="round"/>`,
  crown: `<defs>${lin('g', [[0, '#fff09a'], [.5, '#ffc629'], [1, '#e88710']])}</defs><path d="M10 34L30 52L50 18L70 52L90 34L82 82H18Z" fill="url(#g%)" ${S}/><circle cx="10" cy="31" r="7" fill="#ff6b57" ${S}/><circle cx="50" cy="16" r="8" fill="#22c8bd" ${S}/><circle cx="90" cy="31" r="7" fill="#ff6b57" ${S}/><path d="M24 72H76" stroke="#c46c06" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="60" r="7" fill="#ff6b57" stroke="${INK}" stroke-width="4"/><path d="M22 46L27 66" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`,
  flower: `<defs>${lin('g', [[0, '#ffffff'], [1, '#ffd2e0']])}</defs><path d="M68 72C82 70 92 78 92 90C78 92 68 86 68 72ZM32 72C18 70 8 78 8 90C22 92 32 86 32 72Z" fill="#53c24a" ${S}/><g fill="url(#g%)" ${S}>${[0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="50" cy="24" rx="14" ry="18" transform="rotate(${a} 50 48)"/>`).join('')}</g><circle cx="50" cy="48" r="15" fill="#ffc629" ${S}/><path d="M42 43C44 40 47 39 50 39" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  shades: `<defs>${lin('g', [[0, '#5a4585'], [1, '#1d1130']])}</defs><path d="M4 36H96" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M8 38H46C46 60 38 70 26 70C14 70 8 58 8 38ZM54 38H92C92 58 86 70 74 70C62 70 54 60 54 38Z" fill="url(#g%)" ${S}/><path d="M4 36H96" stroke="#ff6b57" stroke-width="4.500" stroke-linecap="round"/><path d="M17 47L25 61M27 46L31 53M63 47L71 61M73 46L77 53" stroke="#8fe9ff" stroke-width="5" stroke-linecap="round"/>`,
  party: `<defs>${lin('g', [[0, '#4fe3d2'], [1, '#119c9b']])}<clipPath id="c%"><path d="M50 18L82 84C66 92 34 92 18 84Z"/></clipPath></defs><path d="M50 18L82 84C66 92 34 92 18 84Z" fill="url(#g%)"/><g clip-path="url(#c%)" fill="none" stroke="#ffe25a" stroke-width="9"><path d="M20 48L70 28M8 78L84 46M30 96L96 68"/></g><path d="M50 18L82 84C66 92 34 92 18 84Z" fill="none" ${S}/><path d="M50 2L54 11L64 9L58 17L64 26L54 24L50 33L46 24L36 26L42 17L36 9L46 11Z" fill="#ff6b57" ${S}/>`,
  wizard: `<defs>${lin('g', [[0, '#a98bff'], [1, '#4f34b0']])}</defs><path d="M22 72C34 50 38 26 58 10C64 5 74 10 82 20C74 18 68 22 68 30C70 48 74 60 80 72Z" fill="url(#g%)" ${S}/><path d="M27 62C42 68 62 68 76 62L80 73C62 80 38 80 21 73Z" fill="#ffc629" ${S}/><path d="M4 76C22 68 34 80 50 80C66 80 78 68 96 76C90 92 68 95 50 95C32 95 10 92 4 76Z" fill="url(#g%)" ${S}/>${spark(55, 40, 11, '#ffe25a')}${spark(47, 56, 6, '#ffe25a')}`,
  headphones: `<defs>${lin('g', [[0, '#ff9d86'], [1, '#e23c48']])}</defs><path d="M18 58C14 24 32 12 50 12C68 12 86 24 82 58" fill="none" stroke="${INK}" stroke-width="18" stroke-linecap="round"/><path d="M18 58C14 24 32 12 50 12C68 12 86 24 82 58" fill="none" stroke="#fff6e4" stroke-width="8" stroke-linecap="round"/><rect x="8" y="48" width="24" height="40" rx="12" fill="url(#g%)" ${S}/><rect x="68" y="48" width="24" height="40" rx="12" fill="url(#g%)" ${S}/><path d="M16 58V72M76 58V72" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
};
export const hatIcon = (id: HatId): string => svg(HATS_ART[id]);

// ───────────── Cat portraits (used until rendered ones are supplied) ─────────────
interface Coat { fur: string; dark: string; light: string; eye: string; mark: 'plain' | 'tabby' | 'points' | 'tux' | 'calico' | 'fluffy' }
const COATS: Record<CatId, Coat> = {
  mochi: { fur: '#fff7ec', dark: '#f5c792', light: '#ffffff', eye: '#4fc4d8', mark: 'plain' },
  biscuit: { fur: '#ffae55', dark: '#e07a24', light: '#fff1d8', eye: '#6bb03a', mark: 'tabby' },
  miso: { fur: '#fff6ea', dark: '#f0713a', light: '#ffffff', eye: '#7ab648', mark: 'calico' },
  pepper: { fur: '#a4adbd', dark: '#5f687c', light: '#e8edf5', eye: '#ffc53a', mark: 'tabby' },
  luna: { fur: '#4a3f63', dark: '#2e2545', light: '#7a6c9c', eye: '#ffd83d', mark: 'plain' },
  pumpkin: { fur: '#ff8f3f', dark: '#d9631c', light: '#fff0d6', eye: '#55b04a', mark: 'fluffy' },
  oreo: { fur: '#3c3448', dark: '#241c30', light: '#ffffff', eye: '#7ddc5a', mark: 'tux' },
  duchess: { fur: '#f6e7d2', dark: '#6b4a3f', light: '#fffaf0', eye: '#45b6f2', mark: 'points' },
};
/** Front-facing cat head in the given cat's colours. */
export function catFace(id: CatId): string {
  const c = COATS[id] ?? COATS.mochi, head = 'M11 58C8 40 10 23 15 12C16.500 9 20 9 22.500 11L38 23C46 21 54 21 62 23L77.500 11C80 9 83.500 9 85 12C90 23 92 40 89 58C87 80 69 91 50 91C31 91 13 80 11 58Z';
  const marks = {
    plain: '', fluffy: `<path d="M6 60L14 64L8 72L18 74L16 82L26 81" fill="${c.fur}" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"/><path d="M94 60L86 64L92 72L82 74L84 82L74 81" fill="${c.fur}" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"/>`,
    tabby: `<g stroke="${c.dark}" stroke-width="6" stroke-linecap="round" fill="none"><path d="M50 24V36M39 25L41 34M61 25L59 34M10 56L20 58M12 67L22 66M90 56L80 58M88 67L78 66"/></g>`,
    points: `<ellipse cx="50" cy="66" rx="25" ry="21" fill="${c.dark}" opacity=".9"/><path d="M8 8H40L12 48ZM92 8H60L88 48Z" fill="${c.dark}" opacity=".92"/>`,
    tux: `<path d="M50 34C56 48 72 56 74 72C70 88 60 94 50 94C40 94 30 88 26 72C28 56 44 48 50 34Z" fill="${c.light}"/>`,
    calico: `<path d="M8 8H46C48 30 34 48 8 46Z" fill="${c.dark}"/><path d="M92 8H60C56 26 70 40 92 36Z" fill="#4a3a48"/>`,
  }[c.mark];
  const muzzle = c.mark === 'points' ? '' : `<ellipse cx="50" cy="71" rx="17" ry="13" fill="${c.light}"/>`;
  const eye = (x: number) => `<ellipse cx="${x}" cy="53" rx="11" ry="12.500" fill="${INK}"/><ellipse cx="${x}" cy="54" rx="8.600" ry="10" fill="${c.eye}"/><ellipse cx="${x}" cy="54" rx="5.400" ry="8" fill="#1a0f28"/><circle cx="${x + 3.500}" cy="48.500" r="3.700" fill="#fff"/><circle cx="${x - 3}" cy="59" r="1.800" fill="#fff"/>`;
  return svg(`<defs><clipPath id="h%"><path d="${head}"/></clipPath>${rad('f', [[0, '#fff', .55], [.6, '#fff', 0]], .4, .2, .7)}</defs>${c.mark === 'fluffy' ? marks : ''}
    <path d="${head}" fill="${c.fur}"/><g clip-path="url(#h%)">${c.mark === 'fluffy' ? '' : marks}<path d="M18 36L20 18L34 28ZM82 36L80 18L66 28Z" fill="#ff9fb4" stroke="#ff9fb4" stroke-width="3" stroke-linejoin="round"/>${muzzle}<path d="${head}" fill="url(#f%)"/><path d="M8 66C20 90 80 90 92 66V96H8Z" fill="${INK}" opacity=".1"/></g><path d="${head}" fill="none" ${S}/>
    ${eye(30)}${eye(70)}<ellipse cx="20" cy="69" rx="6" ry="3.600" fill="#ff8fa0" opacity=".6"/><ellipse cx="80" cy="69" rx="6" ry="3.600" fill="#ff8fa0" opacity=".6"/>
    <path d="M45 64.500C47 63.500 53 63.500 55 64.500C55 67 52 69 50 69C48 69 45 67 45 64.500Z" fill="#ff7d8f" stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"/><path d="M41 73C44 77.500 49 76 50 70.500C51 76 56 77.500 59 73" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`, '-2 2 104 96');
}
/** The two ears that sit on top of panels and plates. */
export const earsSvg = (fill: string, cls = 'ears'): string => svg(`<g fill="${fill}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"><path d="M6 66C6 40 10 20 18 8C21 4 26 4 30 7C46 18 62 38 70 66"/><path d="M234 66C234 40 230 20 222 8C219 4 214 4 210 7C194 18 178 38 170 66"/></g><path d="M20 62C20 42 22 32 26 24C38 34 46 46 51 62ZM220 62C220 42 218 32 214 24C202 34 194 46 189 62Z" fill="#ff9fb4"/>`, '0 0 240 64', cls);
