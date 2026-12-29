import type { EraKey, Gender } from '../types/genealogy';

const SKIN_TONES = ['#E9C4A6', '#DFB08A', '#F0CEB2', '#D49E75', '#E5BC9A'];
const HAIR_DARK = ['#1C1917', '#292524', '#18181B', '#27201C'];
const MODERN_CLOTHES = ['#1E3A5F', '#0F766E', '#3B4252', '#4C1D95', '#1F4E3D', '#7C2D12', '#1E293B'];
const ROYAL_ROBES = ['#7C2D12', '#854D0E', '#1E3A5F', '#4A1D3F', '#5C4012', '#1E293B'];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Generates a unique, dignified stylized Mongolian portrait SVG data URL
 * so EVERY neuron star displays a crisp face profile image inside it (zero external failures).
 */
export function generatePortraitDataUrl(
  seedKey: string,
  name: string,
  gender: Gender,
  era: EraKey,
  isKhanOrRoyal: boolean
): string {
  const h = hashSeed(seedKey);
  const skin = SKIN_TONES[h % SKIN_TONES.length];
  const hair = HAIR_DARK[(h >> 3) % HAIR_DARK.length];
  const isHistorical = era !== 'MODERN_BRANCH';
  const robe = isHistorical
    ? ROYAL_ROBES[(h >> 5) % ROYAL_ROBES.length]
    : MODERN_CLOTHES[(h >> 5) % MODERN_CLOTHES.length];

  const bgTop =
    era === 'LEGENDARY'
      ? '#2E1F4F'
      : era === 'PRE_IMPERIAL'
        ? '#2B1D47'
        : era === 'IMPERIAL'
          ? '#3D2B12'
          : era === 'YUAN'
            ? '#3B2314'
            : era === 'NORTHERN_YUAN'
              ? '#112A44'
              : '#0D2F27';
  const bgBot = '#070B14';
  const accent = isHistorical ? '#E8C468' : '#6EE7B7';
  const hasBeard = gender === 'MALE' && isHistorical && (h % 3 !== 0);
  const hasMustache = gender === 'MALE' && isHistorical;
  const isLegendaryWolf = seedKey === 'borte-chino';
  const isLegendaryDoe = seedKey === 'gua-maral';

  // Unique artistic celestial portraits for the two mythic ancestors
  let faceContent = '';

  if (isLegendaryWolf) {
    faceContent = `
      <ellipse cx="64" cy="70" rx="28" ry="26" fill="#475569"/>
      <polygon points="38,54 32,24 54,44" fill="#64748B"/>
      <polygon points="90,54 96,24 74,44" fill="#64748B"/>
      <polygon points="41,50 37,32 51,44" fill="#94A3B8"/>
      <polygon points="87,50 91,32 77,44" fill="#94A3B8"/>
      <ellipse cx="64" cy="78" rx="14" ry="11" fill="#CBD5E1"/>
      <ellipse cx="52" cy="65" rx="4.2" ry="3" fill="#FDE68A"/>
      <ellipse cx="76" cy="65" rx="4.2" ry="3" fill="#FDE68A"/>
      <circle cx="52" cy="65" r="1.4" fill="#0F172A"/>
      <circle cx="76" cy="65" r="1.4" fill="#0F172A"/>
      <polygon points="60,76 68,76 64,82" fill="#0F172A"/>
      <circle cx="64" cy="36" r="3" fill="#FDE68A" opacity="0.85"/>
    `;
  } else if (isLegendaryDoe) {
    faceContent = `
      <ellipse cx="64" cy="72" rx="22" ry="26" fill="#E5CEB0"/>
      <ellipse cx="38" cy="52" rx="12" ry="6" transform="rotate(-28 38 52)" fill="#D6BA96"/>
      <ellipse cx="90" cy="52" rx="12" ry="6" transform="rotate(28 90 52)" fill="#D6BA96"/>
      <ellipse cx="64" cy="84" rx="10" ry="8" fill="#F5EFE6"/>
      <ellipse cx="53" cy="68" rx="3.8" ry="4.5" fill="#1E293B"/>
      <ellipse cx="75" cy="68" rx="3.8" ry="4.5" fill="#1E293B"/>
      <circle cx="54" cy="66.5" r="1.2" fill="#FFFFFF"/>
      <circle cx="76" cy="66.5" r="1.2" fill="#FFFFFF"/>
      <ellipse cx="64" cy="82" rx="4" ry="2.8" fill="#475569"/>
      <path d="M52 44 Q64 34 76 44" stroke="#F8E3A3" stroke-width="2" fill="none" opacity="0.85"/>
    `;
  } else {
    // Shoulders & deel / modern collar
    const clothing = `
      <path d="M18 128 C20 96, 40 88, 64 88 C88 88, 108 96, 110 128 Z" fill="${robe}"/>
      ${
        isHistorical
          ? `<path d="M46 90 L64 114 L82 90" stroke="${accent}" stroke-width="3" fill="none" opacity="0.82"/>
             <path d="M52 90 L64 128" stroke="${accent}" stroke-width="1.6" opacity="0.5"/>`
          : `<path d="M50 89 Q64 102 78 89" stroke="rgba(255,255,255,0.22)" stroke-width="2" fill="none"/>`
      }
      <rect x="56" y="79" width="16" height="15" rx="6" fill="${skin}"/>
    `;

    // Hair / Traditional Mongolian headwear
    let headwear = '';
    if (isHistorical && gender === 'FEMALE' && isKhanOrRoyal) {
      // Stylized Boghtag royal khatun headdress
      headwear = `
        <path d="M36 52 Q64 34 92 52 L88 64 L40 64 Z" fill="${hair}"/>
        <path d="M53 40 L57 12 L71 12 L75 40 Z" fill="${robe}" stroke="${accent}" stroke-width="1.8"/>
        <ellipse cx="64" cy="12" rx="8" ry="3.5" fill="${accent}"/>
        <circle cx="48" cy="48" r="2.6" fill="${accent}"/>
        <circle cx="80" cy="48" r="2.6" fill="${accent}"/>
      `;
    } else if (isHistorical && gender === 'MALE' && isKhanOrRoyal) {
      // Stylized Imperial Mongol Khan helmet/hat
      headwear = `
        <path d="M34 52 C34 28, 94 28, 94 52 Z" fill="${robe}" stroke="${accent}" stroke-width="1.6"/>
        <rect x="33" y="48" width="62" height="9" rx="4.5" fill="#1C1917"/>
        <path d="M64 29 L64 15" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="64" cy="15" r="3.5" fill="${accent}"/>
      `;
    } else if (gender === 'FEMALE') {
      headwear = `
        <path d="M33 62 C33 26, 95 26, 95 62 L95 88 C90 88, 86 78, 86 64 C86 44, 42 44, 42 64 C42 78, 38 88, 33 88 Z" fill="${hair}"/>
      `;
    } else {
      headwear = `
        <path d="M37 56 C37 28, 91 28, 91 56 L87 50 C76 42, 52 42, 41 50 Z" fill="${hair}"/>
      `;
    }

    const facialHair = `
      ${
        hasMustache
          ? `<path d="M51 74 Q64 70 77 74" stroke="${hair}" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.88"/>`
          : ''
      }
      ${
        hasBeard
          ? `<path d="M57 82 Q64 95 71 82" fill="${hair}" opacity="0.82"/>`
          : ''
      }
    `;

    const initials = name.slice(0, 1);

    faceContent = `
      ${clothing}
      <ellipse cx="64" cy="61" rx="22" ry="25" fill="${skin}"/>
      <ellipse cx="42" cy="62" rx="3.4" ry="5.5" fill="${skin}"/>
      <ellipse cx="86" cy="62" rx="3.4" ry="5.5" fill="${skin}"/>
      ${headwear}
      <!-- Eyes -->
      <path d="M50 58 Q54.5 55.5 59 58" stroke="#1E1B18" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M69 58 Q73.5 55.5 78 58" stroke="#1E1B18" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <circle cx="54.5" cy="59.2" r="2.1" fill="#1E1B18"/>
      <circle cx="73.5" cy="59.2" r="2.1" fill="#1E1B18"/>
      <!-- Eyebrows -->
      <path d="M48 53 Q54.5 50.5 60 52.8" stroke="${hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M68 52.8 Q73.5 50.5 80 53" stroke="${hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <!-- Nose -->
      <path d="M64 60 L62.5 68 L66 68.5" stroke="rgba(120,72,44,0.45)" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <!-- Calm mouth -->
      <path d="M58 75 Q64 77.5 70 75" stroke="rgba(125,65,52,0.72)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${facialHair}
      <title>${initials}</title>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBot}"/>
      </linearGradient>
    </defs>
    <rect width="128" height="128" fill="url(#bg)"/>
    <circle cx="64" cy="52" r="48" fill="${accent}" opacity="0.08"/>
    ${faceContent}
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
