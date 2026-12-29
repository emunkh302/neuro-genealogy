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
 * Generates a centered, circular-crop-friendly stylized Mongolian portrait SVG data URL.
 * Every face is tightly centered around (64, 64) so it sits dead-center inside every 3D star neuron.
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
      ? '#302057'
      : era === 'PRE_IMPERIAL'
        ? '#2D1E4B'
        : era === 'IMPERIAL'
          ? '#422E12'
          : era === 'YUAN'
            ? '#402514'
            : era === 'NORTHERN_YUAN'
              ? '#12304D'
              : '#0F382E';
  const bgBot = '#070B14';
  const accent = isHistorical ? '#F0CB72' : '#6EE7B7';
  const hasBeard = gender === 'MALE' && isHistorical && h % 3 !== 0;
  const hasMustache = gender === 'MALE' && isHistorical;
  const isLegendaryWolf = seedKey === 'borte-chino';
  const isLegendaryDoe = seedKey === 'gua-maral';

  let faceContent = '';

  if (isLegendaryWolf) {
    faceContent = `
      <g transform="translate(0, 2)">
        <ellipse cx="64" cy="64" rx="28" ry="26" fill="#475569"/>
        <polygon points="39,48 33,20 55,39" fill="#64748B"/>
        <polygon points="89,48 95,20 73,39" fill="#64748B"/>
        <polygon points="42,45 38,28 52,40" fill="#94A3B8"/>
        <polygon points="86,45 90,28 76,40" fill="#94A3B8"/>
        <ellipse cx="64" cy="73" rx="14" ry="11" fill="#CBD5E1"/>
        <ellipse cx="52" cy="59" rx="4.4" ry="3.2" fill="#FDE68A"/>
        <ellipse cx="76" cy="59" rx="4.4" ry="3.2" fill="#FDE68A"/>
        <circle cx="52" cy="59" r="1.5" fill="#0F172A"/>
        <circle cx="76" cy="59" r="1.5" fill="#0F172A"/>
        <polygon points="60,71 68,71 64,77" fill="#0F172A"/>
        <circle cx="64" cy="34" r="3" fill="#FDE68A" opacity="0.85"/>
      </g>
    `;
  } else if (isLegendaryDoe) {
    faceContent = `
      <g transform="translate(0, 0)">
        <ellipse cx="64" cy="66" rx="23" ry="27" fill="#E5CEB0"/>
        <ellipse cx="37" cy="48" rx="13" ry="6.2" transform="rotate(-26 37 48)" fill="#D6BA96"/>
        <ellipse cx="91" cy="48" rx="13" ry="6.2" transform="rotate(26 91 48)" fill="#D6BA96"/>
        <ellipse cx="64" cy="78" rx="10" ry="8" fill="#F5EFE6"/>
        <ellipse cx="53" cy="62" rx="4" ry="4.6" fill="#1E293B"/>
        <ellipse cx="75" cy="62" rx="4" ry="4.6" fill="#1E293B"/>
        <circle cx="54" cy="60.5" r="1.3" fill="#FFFFFF"/>
        <circle cx="76" cy="60.5" r="1.3" fill="#FFFFFF"/>
        <ellipse cx="64" cy="76" rx="4.2" ry="2.8" fill="#475569"/>
        <path d="M52 39 Q64 29 76 39" stroke="#F8E3A3" stroke-width="2" fill="none" opacity="0.85"/>
      </g>
    `;
  } else {
    // Shift entire portrait group gently so EYES sit near y=60 and FACE CENTER sits dead-center at (64, 64)
    const clothing = `
      <path d="M14 128 C18 98, 40 90, 64 90 C88 90, 110 98, 114 128 Z" fill="${robe}"/>
      ${
        isHistorical
          ? `<path d="M46 92 L64 114 L82 92" stroke="${accent}" stroke-width="3" fill="none" opacity="0.82"/>`
          : `<path d="M50 91 Q64 103 78 91" stroke="rgba(255,255,255,0.22)" stroke-width="2" fill="none"/>`
      }
      <rect x="55" y="81" width="18" height="15" rx="6" fill="${skin}"/>
    `;

    let headwear = '';
    if (isHistorical && gender === 'FEMALE' && isKhanOrRoyal) {
      headwear = `
        <path d="M35 54 Q64 34 93 54 L88 64 L40 64 Z" fill="${hair}"/>
        <path d="M54 41 L58 17 L70 17 L74 41 Z" fill="${robe}" stroke="${accent}" stroke-width="1.8"/>
        <ellipse cx="64" cy="17" rx="7.5" ry="3.2" fill="${accent}"/>
        <circle cx="48" cy="49" r="2.6" fill="${accent}"/>
        <circle cx="80" cy="49" r="2.6" fill="${accent}"/>
      `;
    } else if (isHistorical && gender === 'MALE' && isKhanOrRoyal) {
      headwear = `
        <path d="M34 53 C34 29, 94 29, 94 53 Z" fill="${robe}" stroke="${accent}" stroke-width="1.6"/>
        <rect x="33" y="49" width="62" height="9" rx="4.5" fill="#1C1917"/>
        <path d="M64 30 L64 19" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="64" cy="19" r="3.2" fill="${accent}"/>
      `;
    } else if (gender === 'FEMALE') {
      headwear = `
        <path d="M32 64 C32 28, 96 28, 96 64 L95 92 C89 92, 86 80, 86 65 C86 46, 42 46, 42 65 C42 80, 39 92, 33 92 Z" fill="${hair}"/>
      `;
    } else {
      headwear = `
        <path d="M37 58 C37 30, 91 30, 91 58 L87 51 C76 43, 52 43, 41 51 Z" fill="${hair}"/>
      `;
    }

    const facialHair = `
      ${
        hasMustache
          ? `<path d="M51 75 Q64 71 77 75" stroke="${hair}" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.88"/>`
          : ''
      }
      ${hasBeard ? `<path d="M57 83 Q64 95 71 83" fill="${hair}" opacity="0.82"/>` : ''}
    `;

    faceContent = `
      <g transform="translate(0, 1)">
        ${clothing}
        <ellipse cx="64" cy="63" rx="23" ry="26" fill="${skin}"/>
        <ellipse cx="41" cy="64" rx="3.4" ry="5.5" fill="${skin}"/>
        <ellipse cx="87" cy="64" rx="3.4" ry="5.5" fill="${skin}"/>
        ${headwear}
        <path d="M49 60 Q54 57 59 60" stroke="#1E1B18" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <path d="M69 60 Q74 57 79 60" stroke="#1E1B18" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <circle cx="54" cy="61" r="2.2" fill="#1E1B18"/>
        <circle cx="74" cy="61" r="2.2" fill="#1E1B18"/>
        <path d="M47 54.5 Q54 51.8 60 54.2" stroke="${hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M68 54.2 Q74 51.8 81 54.5" stroke="${hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M64 62 L62.5 70 L66 70.5" stroke="rgba(120,72,44,0.45)" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <path d="M58 76.5 Q64 79 70 76.5" stroke="rgba(125,65,52,0.72)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        ${facialHair}
      </g>
      <title>${name.slice(0, 1)}</title>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBot}"/>
      </linearGradient>
    </defs>
    <rect width="128" height="128" fill="url(#bg)"/>
    <circle cx="64" cy="60" r="50" fill="${accent}" opacity="0.1"/>
    ${faceContent}
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
