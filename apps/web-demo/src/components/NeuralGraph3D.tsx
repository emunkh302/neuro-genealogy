import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ERA_META, type GenealogyGraphState, type MainTab, type MasterPerson } from '../types/genealogy';
import { getDisplayName, getPrimaryClaim } from '../lib/graphEngine';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Focus,
  Layers,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';

export type LodMode = 'STARS' | 'NAMES' | 'DETAILS';

interface NeuralGraph3DProps {
  state: GenealogyGraphState;
  activeTab: MainTab;
  selectedId: string | null;
  highlightPersonIds: string[];
  highlightFactIds: string[];
  focusRequest: { id: string; nonce: number; distance?: number } | null;
  tourActive?: boolean;
  onSelectPerson: (id: string) => void;
  onLodChange?: (lod: LodMode) => void;
}

const LOD_LABEL: Record<LodMode, { title: string; subtitle: string; color: string }> = {
  STARS: {
    title: 'ОДОН ОРОН',
    subtitle: 'Алсын оддын сүлжээ',
    color: 'text-indigo-200 border-indigo-400/20 bg-indigo-500/10',
  },
  NAMES: {
    title: 'НЭР',
    subtitle: 'Хүрээгүй одны нэрс',
    color: 'text-sky-200 border-sky-400/20 bg-sky-500/10',
  },
  DETAILS: {
    title: 'ДЭЛГЭРЭНГҮЙ',
    subtitle: 'Он цаг ба овог',
    color: 'text-altan-200 border-altan-400/25 bg-altan-500/10',
  },
};

function getStarColor(p: MasterPerson, isHighlighted: boolean): string {
  if (isHighlighted) return '#38BDF8';
  if (p.customColor) return p.customColor;
  if (p.claims.length > 1) return '#FB7185';
  if (p.status === 'ALIVE') return '#34D399';
  return ERA_META[p.era]?.color ?? '#F5C451';
}

function hexToRgba(hex: string, alpha: number): string {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${alpha})`;
}

// Slightly brighten star color for crisp legible text matching the star's hue
function starTextColor(hex: string, mixWhite = 0.28): string {
  const c = new THREE.Color(hex).lerp(new THREE.Color('#FFFFFF'), mixWhite);
  return `#${c.getHexString()}`;
}

function heartbeatWave(timeSec: number, phaseOffset: number): number {
  const period = 1.45;
  const u = ((timeSec + phaseOffset) % period) / period;
  const lub = Math.exp(-Math.pow((u - 0.11) / 0.048, 2));
  const dub = 0.62 * Math.exp(-Math.pow((u - 0.26) / 0.038, 2));
  return Math.min(1, lub + dub);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function formatPersonYears(person: MasterPerson): string {
  if (person.reignYears) return person.reignYears;
  if (person.birthYearApprox) {
    if (person.deathYearApprox) return `${person.birthYearApprox}–${person.deathYearApprox}`;
    if (person.status === 'ALIVE') return `${person.birthYearApprox}–одоо`;
    return `~${person.birthYearApprox} он`;
  }
  return `${person.generationIndex}-р үе`;
}

// Generous deep-space constellation base positions
function computeBasePositions(state: GenealogyGraphState, activeTab: MainTab): Map<string, THREE.Vector3> {
  const pos = new Map<string, THREE.Vector3>();
  if (state.persons.length === 0) return pos;

  const gens = state.persons.map((p) => p.generationIndex);
  const minGen = Math.min(...gens);
  const maxGen = Math.max(...gens);
  const midGen = (minGen + maxGen) / 2;

  const genSpacingY = activeTab === 'ALTAN_URAG' ? 8.2 : activeTab === 'MANAI_UDAM' ? 28 : 22;

  const autoByGen = new Map<number, MasterPerson[]>();
  for (const p of state.persons) {
    if (p.laneX === undefined && p.laneZ === undefined) {
      const list = autoByGen.get(p.generationIndex) ?? [];
      list.push(p);
      autoByGen.set(p.generationIndex, list);
    }
  }

  for (const p of state.persons) {
    const y = (midGen - p.generationIndex) * genSpacingY;
    const t = p.generationIndex * 0.21;
    const spineX = activeTab === 'ALTAN_URAG' ? Math.sin(t) * 24 : 0;
    const spineZ = activeTab === 'ALTAN_URAG' ? Math.cos(t) * 20 : 0;

    let offsetX = (p.laneX ?? 0) * (activeTab === 'ALTAN_URAG' ? 14 : 17);
    let offsetZ = (p.laneZ ?? 0) * (activeTab === 'ALTAN_URAG' ? 14 : 17);

    if (p.laneX === undefined && p.laneZ === undefined) {
      const siblings = autoByGen.get(p.generationIndex) ?? [p];
      const idx = siblings.indexOf(p);
      const count = siblings.length;
      if (count > 1) {
        offsetX = (idx - (count - 1) / 2) * 32;
        offsetZ = ((idx % 2) * 2 - 1) * 12;
      }
    }

    const seed = p.uuid.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const jitterX = Math.sin(seed * 1.37) * 5.2;
    const jitterY = Math.cos(seed * 2.13) * 1.8;
    const jitterZ = Math.sin(seed * 0.91) * 5.2;

    pos.set(
      p.uuid,
      new THREE.Vector3(spineX + offsetX + jitterX, y + jitterY, spineZ + offsetZ + jitterZ)
    );
  }

  return pos;
}

// Futuristic Galaxy-Neuron Soma texture with recursive biological dendrites & volumetric plasma core
// (Replaces flat circular bubbles & rigid anime crosses — pure sci-fi neural cosmos!)
function createGalaxyNeuronTexture(hexColor: string, seedNum: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Deterministic pseudo-random helper per neuron
  let s = (Math.abs(Math.floor(seedNum * 9973)) + 1337) >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // 1. Deep silky volumetric nebula haze (ultra-smooth exponential falloff, ZERO bubble ring!)
  const haze = ctx.createRadialGradient(c, c, 0, c, c, c * 0.96);
  haze.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  haze.addColorStop(0.045, hexToRgba(hexColor, 0.92));
  haze.addColorStop(0.11, hexToRgba(hexColor, 0.56));
  haze.addColorStop(0.24, hexToRgba(hexColor, 0.20));
  haze.addColorStop(0.45, hexToRgba(hexColor, 0.065));
  haze.addColorStop(0.75, hexToRgba(hexColor, 0.018));
  haze.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, size, size);

  // 2. Recursive organic branching biological dendrites radiating from the soma
  const drawBranch = (
    x0: number,
    y0: number,
    angle: number,
    length: number,
    width: number,
    depth: number
  ) => {
    if (depth <= 0 || length < 10) return;

    const bend = (rand() - 0.5) * 0.65;
    const midLen = length * 0.52;
    const cx = x0 + Math.cos(angle + bend * 0.5) * midLen;
    const cy = y0 + Math.sin(angle + bend * 0.5) * midLen;
    const x1 = x0 + Math.cos(angle + bend) * length;
    const y1 = y0 + Math.sin(angle + bend) * length;

    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, hexToRgba(depth >= 3 ? '#FFFFFF' : hexColor, 0.42 + depth * 0.14));
    grad.addColorStop(0.5, hexToRgba(hexColor, 0.26 + depth * 0.08));
    grad.addColorStop(1, hexToRgba(hexColor, 0.02));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.shadowColor = hexColor;
    ctx.shadowBlur = width * 3.8 + 4;
    ctx.stroke();

    // Faint synaptic micro-node spark at branch fork
    if (depth >= 2 && rand() > 0.35) {
      const sg = ctx.createRadialGradient(x1, y1, 0, x1, y1, 4.5);
      sg.addColorStop(0, 'rgba(255,255,255,0.75)');
      sg.addColorStop(0.4, hexToRgba(hexColor, 0.4));
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x1, y1, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const subCount = depth === 3 ? 2 : rand() > 0.45 ? 2 : 1;
    for (let k = 0; k < subCount; k++) {
      const spread = (k === 0 ? -1 : 1) * (0.28 + rand() * 0.44);
      drawBranch(
        x1,
        y1,
        angle + bend + spread,
        length * (0.58 + rand() * 0.22),
        Math.max(0.5, width * 0.56),
        depth - 1
      );
    }
  };

  const mainDendrites = 8 + Math.floor(rand() * 4);
  for (let i = 0; i < mainDendrites; i++) {
    const baseAngle = (i / mainDendrites) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const baseLen = 58 + rand() * 46;
    const startR = 14 + rand() * 6;
    drawBranch(
      c + Math.cos(baseAngle) * startR,
      c + Math.sin(baseAngle) * startR,
      baseAngle,
      baseLen,
      2.2 + rand() * 1.1,
      3
    );
  }

  // 3. Scattered cosmic synapse stardust specks floating around the neuron cloud
  for (let i = 0; i < 42; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 26 + Math.pow(rand(), 0.75) * 195;
    const px = c + Math.cos(ang) * dist;
    const py = c + Math.sin(ang) * dist;
    const pr = 0.8 + rand() * 2.1;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${0.25 + rand() * 0.5})` : hexToRgba(hexColor, 0.22 + rand() * 0.45);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Tiny blazing singularity core in the dead center (gives real galaxy-star radiance!)
  const core = ctx.createRadialGradient(c, c, 0, c, c, 28);
  core.addColorStop(0.0, 'rgba(255,255,255,1)');
  core.addColorStop(0.28, hexToRgba(hexColor, 0.85));
  core.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(c, c, 28, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Organic wispy electric dendrite firing wave for LIVING people ONLY (zero straight spokes or flat circles!)
function createDendritePulseTexture(hexColor: string, seedNum: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  let s = (Math.abs(Math.floor(seedNum * 7919)) + 4099) >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Faint irregular wavy bio-electric corona wisps
  const wispCount = 16;
  for (let i = 0; i < wispCount; i++) {
    const a = (i / wispCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const r0 = 32 + rand() * 14;
    const r1 = 120 + rand() * 115;
    const bend = (rand() - 0.5) * 0.55;
    const mx = c + Math.cos(a + bend) * ((r0 + r1) * 0.52);
    const my = c + Math.sin(a + bend) * ((r0 + r1) * 0.52);
    const x0 = c + Math.cos(a) * r0;
    const y0 = c + Math.sin(a) * r0;
    const x1 = c + Math.cos(a + bend * 0.8) * r1;
    const y1 = c + Math.sin(a + bend * 0.8) * r1;

    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, hexToRgba(hexColor, 0.72));
    grad.addColorStop(0.45, hexToRgba(hexColor, 0.3));
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.6 + rand() * 1.4;
    ctx.lineCap = 'round';
    ctx.shadowColor = hexColor;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();
  }

  // Soft nebula breath around the dendrite burst
  const breath = ctx.createRadialGradient(c, c, 24, c, c, c * 0.78);
  breath.addColorStop(0, hexToRgba(hexColor, 0.35));
  breath.addColorStop(0.45, hexToRgba(hexColor, 0.14));
  breath.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = breath;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Dead-center face portrait seamlessly melted into starlight (no hard circle cut!)
function createCenteredFaceTexture(
  avatarUrl: string | undefined,
  hexColor: string,
  initials: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const r = size * 0.44;

  const paintFallback = () => {
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.clip();
    const g = ctx.createRadialGradient(c, c, 8, c, c, r);
    g.addColorStop(0, hexToRgba(hexColor, 0.9));
    g.addColorStop(1, 'rgba(5,9,18,0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 84px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, c, c + 4);
    ctx.restore();
  };

  paintFallback();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (avatarUrl) {
    // Patch legacy saved SVG data URLs lacking explicit width/height so browsers never rasterize them as 300x150
    let normalizedUrl = avatarUrl;
    if (avatarUrl.startsWith('data:image/svg+xml') && !decodeURIComponent(avatarUrl).includes('width="128"')) {
      const decoded = decodeURIComponent(avatarUrl.replace(/^data:image\/svg\+xml;charset=utf-8,/, ''));
      const patched = decoded.replace('<svg ', '<svg width="128" height="128" ');
      normalizedUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(patched)}`;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.clip();

      const iw = img.naturalWidth || img.width || size;
      const ih = img.naturalHeight || img.height || size;
      const minSide = Math.min(iw, ih);
      const sx = (iw - minSide) / 2;
      const sy = (ih - minSide) / 2;
      // Draw cleanly centered square right into the circular star core
      ctx.drawImage(img, sx, sy, minSide, minSide, c - r, c - r, r * 2, r * 2);

      // Ultra-soft starlight feather so portrait melts seamlessly like a hologram inside the dendrite soma
      ctx.globalCompositeOperation = 'destination-in';
      const feather = ctx.createRadialGradient(c, c, r * 0.38, c, c, r * 0.96);
      feather.addColorStop(0, 'rgba(255,255,255,1)');
      feather.addColorStop(0.62, 'rgba(255,255,255,0.78)');
      feather.addColorStop(0.88, 'rgba(255,255,255,0.22)');
      feather.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = feather;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();

      tex.needsUpdate = true;
    };
    img.src = normalizedUrl;
  }

  return tex;
}

// Frameless pointer name tinted in its EXACT star/sun color!
function createNameTexture(
  person: MasterPerson,
  starHex: string,
  isPublicTab: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 580;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const name = getDisplayName(person);
  const clan = getPrimaryClaim(person)?.clanName ?? '';
  const display = isPublicTab && clan ? `${name} (${clan})` : name;
  const label = display.length > 30 ? `${display.slice(0, 29)}…` : display;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 32px Inter, system-ui, sans-serif';
  ctx.shadowColor = hexToRgba(starHex, 0.9);
  ctx.shadowBlur = 16;
  ctx.fillStyle = starTextColor(starHex, 0.25);
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Frameless detailed typography matching its star/sun color!
function createDetailTexture(person: MasterPerson, starHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;
  const name = getDisplayName(person);
  const claim = getPrimaryClaim(person);
  const years = formatPersonYears(person);
  const publicLoc = person.publicProfile?.isPublic ? `  •  ${person.publicProfile.province}` : '';

  ctx.textAlign = 'center';
  ctx.shadowColor = hexToRgba(starHex, 0.85);
  ctx.shadowBlur = 14;

  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillStyle = starTextColor(starHex, 0.34);
  ctx.fillText(name.length > 26 ? `${name.slice(0, 25)}…` : name, canvas.width / 2, 44);

  ctx.font = '500 21px Inter, system-ui, sans-serif';
  ctx.fillStyle = starTextColor(starHex, 0.14);
  ctx.fillText(`${person.generationIndex}-р үе  •  ${years}`, canvas.width / 2, 88);

  ctx.font = '500 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = hexToRgba(starHex, 0.9);
  ctx.fillText(`${claim?.clanName ?? 'Боржигон'}${publicLoc}`, canvas.width / 2, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Borderless ultra-clear detail card shown ONLY when a person is clicked/selected (matching star hue!)
function createBorderlessCardTexture(person: MasterPerson, starHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;
  const name = getDisplayName(person);
  const claim = getPrimaryClaim(person);
  const years = formatPersonYears(person);
  const isLiving = person.status === 'ALIVE';

  // Pure elliptical mist fade that reaches alpha 0 BEFORE every canvas edge (zero rectangular box edge!)
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(1.0, canvas.height / canvas.width);
  const bg = ctx.createRadialGradient(0, 0, 20, 0, 0, canvas.width * 0.46);
  bg.addColorStop(0, 'rgba(3, 6, 14, 0.44)');
  bg.addColorStop(0.55, 'rgba(3, 6, 14, 0.16)');
  bg.addColorStop(1, 'rgba(3, 6, 14, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, canvas.width * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.shadowColor = hexToRgba(starHex, 0.92);
  ctx.shadowBlur = 18;

  ctx.fillStyle = starTextColor(starHex, 0.42);
  ctx.font = '700 37px Inter, system-ui, sans-serif';
  ctx.fillText(name.length > 26 ? `${name.slice(0, 25)}…` : name, canvas.width / 2, 54);

  if (claim?.title) {
    ctx.fillStyle = starTextColor(starHex, 0.18);
    ctx.font = '500 20px Inter, system-ui, sans-serif';
    ctx.fillText(
      claim.title.length > 44 ? `${claim.title.slice(0, 43)}…` : claim.title,
      canvas.width / 2,
      90
    );
  }

  ctx.fillStyle = starTextColor(starHex, 0.25);
  ctx.font = '500 21px Inter, system-ui, sans-serif';
  ctx.fillText(
    `${person.generationIndex}-р үе  •  ${years}  •  ${claim?.clanName ?? 'Боржигон'}`,
    canvas.width / 2,
    126
  );

  ctx.font = '500 17px Inter, system-ui, sans-serif';
  ctx.fillStyle = hexToRgba(starHex, 0.92);
  if (person.publicProfile?.isPublic) {
    ctx.fillText(
      `${person.publicProfile.province}  •  ${person.publicProfile.school}`,
      canvas.width / 2,
      160
    );
  } else {
    ctx.fillText(
      isLiving ? '● Амьд • Цацраг лугшилттай' : '✦ Мөнхийн од • Тайван гэрэл',
      canvas.width / 2,
      160
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const ELECTRIC_VERTEX_SHADER = `
  attribute float aProgress;
  varying float vProgress;
  void main() {
    vProgress = aProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ELECTRIC_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPhase;
  uniform float uBaseOpacity;
  uniform float uDim;
  uniform vec3 uColor;
  uniform vec3 uPulseColor;
  varying float vProgress;

  void main() {
    float wave1 = fract(vProgress * 1.0 - uTime * uSpeed + uPhase);
    float pulse1 = exp(-pow((wave1 - 0.5) / 0.08, 2.0));

    float wave2 = fract(vProgress * 2.0 - uTime * (uSpeed * 1.35) + uPhase * 2.1);
    float pulse2 = 0.5 * exp(-pow((wave2 - 0.5) / 0.055, 2.0));

    float breathe = 0.7 + 0.3 * sin(uTime * 1.8 + uPhase * 6.2831 + vProgress * 5.0);
    float intensity = clamp(pulse1 + pulse2, 0.0, 1.0);

    vec3 finalColor = mix(uColor, uPulseColor, intensity * 0.9);
    float alpha = (uBaseOpacity * breathe + intensity * (uBaseOpacity * 2.1 + 0.11)) * uDim;

    float edgeFade = smoothstep(0.0, 0.06, vProgress) * smoothstep(1.0, 0.94, vProgress);
    gl_FragColor = vec4(finalColor, clamp(alpha * edgeFade, 0.0, 0.9));
  }
`;

interface FlightState {
  startPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  targetNodeId: string | null;
  endPosFallback?: THREE.Vector3;
  endTargetFallback?: THREE.Vector3;
  distance: number;
  arcLift: number;
  elapsed: number;
  duration: number;
}

export default function NeuralGraph3D({
  state,
  activeTab,
  selectedId,
  highlightPersonIds,
  highlightFactIds,
  focusRequest,
  tourActive = false,
  onSelectPerson,
  onLodChange,
}: NeuralGraph3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [lod, setLod] = useState<LodMode>('NAMES');
  const [hoverInfo, setHoverInfo] = useState<{ person: MasterPerson; x: number; y: number } | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const flightRef = useRef<FlightState | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const mobileMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const currentSpreadRef = useRef<number>(1.0);
  const basePositions = useMemo(() => computeBasePositions(state, activeTab), [state, activeTab]);
  const centerOfGraph = useMemo(() => {
    const b = new THREE.Box3();
    basePositions.forEach((v) => b.expandByPoint(v));
    return basePositions.size > 0 ? b.getCenter(new THREE.Vector3()) : new THREE.Vector3();
  }, [basePositions]);

  // Direct neighbor lookup for smooth contextual dimming when one star is selected
  const neighborsMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const add = (a: string, b: string) => {
      if (!map.has(a)) map.set(a, new Set());
      map.get(a)!.add(b);
    };
    for (const f of state.facts) {
      if (f.status === 'ARCHIVED') continue;
      add(f.parentId, f.childId);
      add(f.childId, f.parentId);
    }
    for (const sp of state.spouses) {
      add(sp.personAId, sp.personBId);
      add(sp.personBId, sp.personAId);
    }
    return map;
  }, [state.facts, state.spouses]);
  const neighborsRef = useRef(neighborsMap);
  neighborsRef.current = neighborsMap;

  const onSelectRef = useRef(onSelectPerson);
  onSelectRef.current = onSelectPerson;
  const onLodRef = useRef(onLodChange);
  onLodRef.current = onLodChange;

  const highlightPersonSet = useMemo(() => new Set(highlightPersonIds), [highlightPersonIds]);
  const highlightFactSet = useMemo(() => new Set(highlightFactIds), [highlightFactIds]);

  // Trigger a butter-smooth curved cinematic camera travel to ANY node!
  const startFlightToNode = (id: string, distance = 42) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const baseTarget = basePositions.get(id);
    if (!baseTarget) return;

    const travelDist = ctrl.target.distanceTo(baseTarget);
    const duration = THREE.MathUtils.clamp(0.85 + travelDist * 0.0055, 0.9, 1.9);
    const arcLift = THREE.MathUtils.clamp(travelDist * 0.14, 0, 34);

    flightRef.current = {
      startPos: cam.position.clone(),
      startTarget: ctrl.target.clone(),
      targetNodeId: id,
      distance,
      arcLift,
      elapsed: 0,
      duration,
    };
  };

  const resetCamera = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl || basePositions.size === 0) return;

    const b = new THREE.Box3();
    basePositions.forEach((v) => b.expandByPoint(v));
    const size = b.getSize(new THREE.Vector3());
    const dist = Math.min(480, Math.max(165, Math.max(size.x, size.y, size.z, 95) * 1.18));

    flightRef.current = {
      startPos: cam.position.clone(),
      startTarget: ctrl.target.clone(),
      targetNodeId: null,
      endTargetFallback: centerOfGraph.clone(),
      endPosFallback: new THREE.Vector3(
        centerOfGraph.x + dist * 0.18,
        centerOfGraph.y + dist * 0.1,
        centerOfGraph.z + dist
      ),
      distance: dist,
      arcLift: 18,
      elapsed: 0,
      duration: 1.15,
    };
  };

  const zoomBy = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = cam.position.clone().sub(ctrl.target);
    dir.multiplyScalar(factor);
    const len = Math.max(22, Math.min(760, dir.length()));
    dir.setLength(len);
    flightRef.current = {
      startPos: cam.position.clone(),
      startTarget: ctrl.target.clone(),
      targetNodeId: null,
      endTargetFallback: ctrl.target.clone(),
      endPosFallback: ctrl.target.clone().add(dir),
      distance: len,
      arcLift: 0,
      elapsed: 0,
      duration: 0.45,
    };
  };

  useEffect(() => {
    if (focusRequest) {
      startFlightToNode(focusRequest.id, focusRequest.distance ?? 42);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.nonce, focusRequest?.id, focusRequest?.distance]);

  // Keyboard navigation: WASD / Arrow Keys / Q-E
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        flightRef.current = null;
        keysPressedRef.current.add(k);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Build scene per [state, activeTab, highlight...] — NOT selectedId!
  // This guarantees clicking any star smoothly travels without EVER rebuilding/jumping!
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x02040a, 0.00095);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 2400);

    const initBox = new THREE.Box3();
    basePositions.forEach((v) => initBox.expandByPoint(v));
    const initSize = basePositions.size > 0 ? initBox.getSize(new THREE.Vector3()) : new THREE.Vector3(100, 100, 100);
    const initDist = Math.min(480, Math.max(165, Math.max(initSize.x, initSize.y, initSize.z, 95) * 1.18));
    camera.position.set(
      centerOfGraph.x + initDist * 0.18,
      centerOfGraph.y + initDist * 0.1,
      centerOfGraph.z + initDist
    );
    cameraRef.current = camera;
    currentSpreadRef.current = 1.0;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x02040a, 1);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.minDistance = 20;
    controls.maxDistance = 780;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.copy(centerOfGraph);
    controlsRef.current = controls;

    const cancelFlight = () => {
      flightRef.current = null;
    };
    controls.addEventListener('start', cancelFlight);

    // ---- Deep Cosmic Starfield ----
    const starCount = 2800;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const bgPalette = [
      new THREE.Color('#FEF3C7'),
      new THREE.Color('#BAE6FD'),
      new THREE.Color('#E2E8F0'),
      new THREE.Color('#DDD6FE'),
      new THREE.Color('#A7F3D0'),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 320 + Math.random() * 980;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const col = bgPalette[i % bgPalette.length];
      const dim = 0.28 + Math.random() * 0.72;
      starColors[i * 3] = col.r * dim;
      starColors[i * 3 + 1] = col.g * dim;
      starColors[i * 3 + 2] = col.b * dim;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.4,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const bgStars = new THREE.Points(starGeo, starMat);
    scene.add(bgStars);

    const disposables: { dispose: () => void }[] = [];
    const starTexCache = new Map<string, THREE.CanvasTexture>();
    const getNeuronTex = (hex: string, variantSeed: number) => {
      // Cache 6 distinct organic dendrite silhouettes per star color so neighbors look organically unique!
      const variant = Math.abs(Math.floor(variantSeed * 10)) % 6;
      const key = `${hex}-v${variant}`;
      if (!starTexCache.has(key)) starTexCache.set(key, createGalaxyNeuronTexture(hex, variant * 1.7 + 1.1));
      return starTexCache.get(key)!;
    };

    const hitMeshes: THREE.Mesh[] = [];
    const hitGeo = new THREE.SphereGeometry(5.0, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(hitGeo, hitMat);

    interface NeuronRuntime {
      uuid: string;
      basePos: THREE.Vector3;
      currPos: THREE.Vector3;
      picker: THREE.Mesh;
      starHalo: THREE.Sprite;
      face: THREE.Sprite;
      sunRay?: THREE.Sprite;
      nameSprite: THREE.Sprite;
      detailSprite: THREE.Sprite;
      cardSprite: THREE.Sprite;
      baseHaloScale: number;
      baseFaceScale: number;
      isLiving: boolean;
      isImportant: boolean;
      phase: number;
      currDim: number;
    }

    const neurons: NeuronRuntime[] = [];
    const neuronById = new Map<string, NeuronRuntime>();

    for (const p of state.persons) {
      const basePos = basePositions.get(p.uuid);
      if (!basePos) continue;

      const isHighlight = highlightPersonSet.has(p.uuid);
      const isLiving = p.status === 'ALIVE';
      const isIconic = [
        'borte-chino',
        'gua-maral',
        'chinggis',
        'kublai',
        'dayan-khan',
        'ligden-khan',
        'demo-dorj-1890',
        'demo-temuulen-1988',
        'pub-batbold',
        'pub-enkhjin',
      ].includes(p.uuid);

      const starHex = getStarColor(p, isHighlight);

      // Invisible click/hover picker
      const picker = new THREE.Mesh(hitGeo, hitMat);
      picker.position.copy(basePos);
      picker.userData = { person: p };
      scene.add(picker);
      hitMeshes.push(picker);

      // Futuristic Galaxy-Neuron Soma with organic branching dendrites
      const phaseSeed = (p.uuid.charCodeAt(p.uuid.length - 1) % 13) * 0.31;
      const haloMat = new THREE.SpriteMaterial({
        map: getNeuronTex(starHex, phaseSeed),
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(haloMat);
      const starHalo = new THREE.Sprite(haloMat);
      starHalo.position.copy(basePos);
      const baseHaloScale = isHighlight ? 34 : isIconic ? 30 : isLiving ? 27 : 22;
      starHalo.scale.set(baseHaloScale, baseHaloScale, 1);
      starHalo.renderOrder = 1;
      scene.add(starHalo);

      // Holographic face portrait softly woven INSIDE the galaxy-neuron soma (subtle when far, crisp when close/selected!)
      const faceTex = createCenteredFaceTexture(p.avatarUrl, starHex, getDisplayName(p).slice(0, 1));
      disposables.push(faceTex);
      const faceMat = new THREE.SpriteMaterial({
        map: faceTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      disposables.push(faceMat);
      const face = new THREE.Sprite(faceMat);
      face.position.copy(basePos);
      const baseFaceScale = isIconic ? 5.8 : isLiving ? 5.4 : 4.5;
      face.scale.set(baseFaceScale, baseFaceScale, 1);
      face.renderOrder = 4;
      scene.add(face);

      // Organic bio-electric dendrite heartbeat wave ONLY on living people (neuron & face stay steady!)
      let sunRay: THREE.Sprite | undefined;
      if (isLiving) {
        const rayTex = createDendritePulseTexture(starHex, phaseSeed * 10);
        disposables.push(rayTex);
        const rayMat = new THREE.SpriteMaterial({
          map: rayTex,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        disposables.push(rayMat);
        sunRay = new THREE.Sprite(rayMat);
        sunRay.position.copy(basePos);
        sunRay.scale.set(baseHaloScale * 1.12, baseHaloScale * 1.12, 1);
        sunRay.renderOrder = 2;
        scene.add(sunRay);
      }

      // Labels colored to MATCH the star/sun's color!
      const nameTex = createNameTexture(p, starHex, activeTab === 'MONGOL');
      const detailTex = createDetailTexture(p, starHex);
      const cardTex = createBorderlessCardTexture(p, starHex);
      disposables.push(nameTex, detailTex, cardTex);

      const nameMat = new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthWrite: false, depthTest: false });
      const detailMat = new THREE.SpriteMaterial({ map: detailTex, transparent: true, depthWrite: false, depthTest: false });
      const cardMat = new THREE.SpriteMaterial({ map: cardTex, transparent: true, depthWrite: false, depthTest: false });
      disposables.push(nameMat, detailMat, cardMat);

      const nameSprite = new THREE.Sprite(nameMat);
      nameSprite.scale.set(23, 3.8, 1);
      nameSprite.renderOrder = 10;
      nameSprite.visible = false;
      scene.add(nameSprite);

      const detailSprite = new THREE.Sprite(detailMat);
      detailSprite.scale.set(25, 6.2, 1);
      detailSprite.renderOrder = 11;
      detailSprite.visible = false;
      scene.add(detailSprite);

      const cardSprite = new THREE.Sprite(cardMat);
      cardSprite.scale.set(28, 8.8, 1);
      cardSprite.renderOrder = 25;
      cardSprite.visible = false;
      scene.add(cardSprite);

      const runtime: NeuronRuntime = {
        uuid: p.uuid,
        basePos: basePos.clone(),
        currPos: basePos.clone(),
        picker,
        starHalo,
        face,
        sunRay,
        nameSprite,
        detailSprite,
        cardSprite,
        baseHaloScale,
        baseFaceScale,
        isLiving,
        isImportant: isHighlight || isIconic || p.claims.length > 1 || isLiving || Boolean(p.publicProfile?.isPublic),
        phase: phaseSeed,
        currDim: 1.0,
      };
      neurons.push(runtime);
      neuronById.set(p.uuid, runtime);
    }

    // ---- Ultra-Thin Living Electric Synapse Wires (dynamically follow semantic zoom spread!) ----
    interface FilamentRuntime {
      parent: NeuronRuntime;
      child: NeuronRuntime;
      curveSide: number;
      curveZ: number;
      geometry: THREE.BufferGeometry;
      uniforms: {
        uTime: { value: number };
        uSpeed: { value: number };
        uPhase: { value: number };
        uBaseOpacity: { value: number };
        uDim: { value: number };
        uColor: { value: THREE.Color };
        uPulseColor: { value: THREE.Color };
      };
    }
    const filaments: FilamentRuntime[] = [];
    const SEGMENTS = 28;
    const progressArr = new Float32Array(SEGMENTS + 1);
    for (let k = 0; k <= SEGMENTS; k++) progressArr[k] = k / SEGMENTS;

    for (let i = 0; i < state.facts.length; i++) {
      const f = state.facts[i];
      if (f.status === 'ARCHIVED') continue;
      const pN = neuronById.get(f.parentId);
      const cN = neuronById.get(f.childId);
      if (!pN || !cN) continue;

      const isHighlight = highlightFactSet.has(f.factId);
      const isDisputed = f.status === 'DISPUTED';
      const parentObj = state.persons.find((x) => x.uuid === f.parentId);
      const baseHex = isHighlight
        ? '#38BDF8'
        : isDisputed
          ? '#FB7185'
          : parentObj
            ? getStarColor(parentObj, false)
            : '#F5C451';

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 3), 3));
      lineGeo.setAttribute('aProgress', new THREE.BufferAttribute(progressArr, 1));
      disposables.push(lineGeo);

      const uniforms = {
        uTime: { value: 0 },
        uSpeed: { value: isHighlight ? 0.52 : isDisputed ? 0.34 : 0.2 + (i % 5) * 0.032 },
        uPhase: { value: (i * 0.173) % 1 },
        uBaseOpacity: { value: isHighlight ? 0.3 : isDisputed ? 0.18 : 0.09 },
        uDim: { value: 1.0 },
        uColor: { value: new THREE.Color(baseHex) },
        uPulseColor: { value: new THREE.Color(starTextColor(baseHex, 0.72)) },
      };

      const lineMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: ELECTRIC_VERTEX_SHADER,
        fragmentShader: ELECTRIC_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(lineMat);
      scene.add(new THREE.Line(lineGeo, lineMat));

      filaments.push({
        parent: pN,
        child: cN,
        curveSide: (i % 2 === 0 ? 1 : -1) * (3.2 + (i % 3) * 1.4),
        curveZ: (i % 2 === 0 ? -1 : 1) * 2.8,
        geometry: lineGeo,
        uniforms,
      });
    }

    // ---- Spouse whisper lines ----
    interface SpouseLineRuntime {
      a: NeuronRuntime;
      b: NeuronRuntime;
      line: THREE.Line;
      mat: THREE.LineDashedMaterial;
      geo: THREE.BufferGeometry;
    }
    const spouseLines: SpouseLineRuntime[] = [];
    for (const sp of state.spouses) {
      const a = neuronById.get(sp.personAId);
      const b = neuronById.get(sp.personBId);
      if (!a || !b) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineDashedMaterial({
        color: 0xf472b6,
        dashSize: 1.5,
        gapSize: 1.8,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(geo, mat);
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      spouseLines.push({ a, b, line, mat, geo });
    }

    // ---- Raycasting ----
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitPerson = (clientX: number, clientY: number): MasterPerson | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      return hits.length > 0 ? (hits[0].object.userData.person as MasterPerson) : null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = getHitPerson(e.clientX, e.clientY);
      if (hit) {
        renderer.domElement.style.cursor = 'pointer';
        setHoverInfo({ person: hit, x: e.clientX, y: e.clientY });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo(null);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5) return;
      const hit = getHitPerson(e.clientX, e.clientY);
      if (hit) {
        onSelectRef.current(hit.uuid);
        startFlightToNode(hit.uuid, 42);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // ---- Animation Loop ----
    let rafId = 0;
    let currentLod: LodMode = 'NAMES';
    const clock = new THREE.Clock();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const upVec = new THREE.Vector3();
    const panDelta = new THREE.Vector3();
    const tempEndTarget = new THREE.Vector3();
    const tempEndPos = new THREE.Vector3();
    const tempMid = new THREE.Vector3();
    const tempCurvePt = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // 1. Smooth semantic zoom expansion (zooming in spreads people gracefully farther apart!)
      const distNow = camera.position.distanceTo(controls.target);
      const targetSpread = THREE.MathUtils.clamp(
        THREE.MathUtils.mapLinear(distNow, 260, 42, 1.0, 2.05),
        1.0,
        2.05
      );
      currentSpreadRef.current = THREE.MathUtils.lerp(currentSpreadRef.current, targetSpread, 0.07);
      const spread = currentSpreadRef.current;

      // Update every neuron's expanded position
      for (const n of neurons) {
        n.currPos.x = centerOfGraph.x + (n.basePos.x - centerOfGraph.x) * spread;
        n.currPos.y = centerOfGraph.y + (n.basePos.y - centerOfGraph.y) * spread;
        n.currPos.z = centerOfGraph.z + (n.basePos.z - centerOfGraph.z) * spread;

        n.picker.position.copy(n.currPos);
        n.starHalo.position.copy(n.currPos);
        n.face.position.copy(n.currPos);
        if (n.sunRay) n.sunRay.position.copy(n.currPos);

        n.nameSprite.position.set(n.currPos.x, n.currPos.y - n.baseFaceScale * 0.72 - 2.1, n.currPos.z);
        n.detailSprite.position.set(n.currPos.x, n.currPos.y - n.baseFaceScale * 0.8 - 3.2, n.currPos.z);
        n.cardSprite.position.set(n.currPos.x, n.currPos.y - n.baseFaceScale * 0.9 - 6.0, n.currPos.z);
      }

      // 2. Smooth curved cinematic camera travel flight (never snaps!)
      const fl = flightRef.current;
      if (fl) {
        fl.elapsed += dt;
        const rawT = Math.min(1, fl.elapsed / fl.duration);
        const k = easeInOutCubic(rawT);

        if (fl.targetNodeId && neuronById.has(fl.targetNodeId)) {
          tempEndTarget.copy(neuronById.get(fl.targetNodeId)!.currPos);
          tempEndPos.set(
            tempEndTarget.x + fl.distance * 0.12,
            tempEndTarget.y + fl.distance * 0.06,
            tempEndTarget.z + fl.distance
          );
        } else {
          tempEndTarget.copy(fl.endTargetFallback ?? controls.target);
          tempEndPos.copy(fl.endPosFallback ?? camera.position);
        }

        const arc = Math.sin(rawT * Math.PI) * fl.arcLift;
        controls.target.lerpVectors(fl.startTarget, tempEndTarget, k);
        camera.position.lerpVectors(fl.startPos, tempEndPos, k);
        camera.position.y += arc * 0.25;
        camera.position.z += arc;

        if (rawT >= 1) flightRef.current = null;
      }

      // 3. WASD / Arrow Keys / Q-E & Mobile D-pad continuous smooth panning
      const keys = keysPressedRef.current;
      const mob = mobileMoveRef.current;
      let moveX = mob.x;
      let moveY = mob.y;
      let moveZ = 0;
      if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
      if (keys.has('d') || keys.has('arrowright')) moveX += 1;
      if (keys.has('w') || keys.has('arrowup')) moveY += 1;
      if (keys.has('s') || keys.has('arrowdown')) moveY -= 1;
      if (keys.has('e')) moveZ -= 1;
      if (keys.has('q')) moveZ += 1;

      if (moveX !== 0 || moveY !== 0 || moveZ !== 0) {
        const speed = Math.max(48, distNow * 0.92) * dt;
        camera.getWorldDirection(forwardVec);
        rightVec.crossVectors(forwardVec, camera.up).normalize();
        upVec.copy(camera.up).normalize();
        panDelta.set(0, 0, 0);
        panDelta.addScaledVector(rightVec, moveX * speed);
        panDelta.addScaledVector(upVec, moveY * speed);
        panDelta.addScaledVector(forwardVec, -moveZ * speed);
        camera.position.add(panDelta);
        controls.target.add(panDelta);
      }

      controls.update();

      // 4. LOD calculation
      const nextLod: LodMode = distNow > 340 ? 'STARS' : distNow > 130 ? 'NAMES' : 'DETAILS';
      if (nextLod !== currentLod) {
        currentLod = nextLod;
        setLod(nextLod);
        onLodRef.current?.(nextLod);
      }

      // 5. Dynamic smooth focus dimming when a person is selected!
      const selId = selectedIdRef.current;
      const activeNeighbors = selId ? neighborsRef.current.get(selId) : undefined;

      for (const n of neurons) {
        const isSel = selId === n.uuid;
        const isNeighbor = Boolean(activeNeighbors?.has(n.uuid));
        const dimTarget = !selId ? 1.0 : isSel ? 1.0 : isNeighbor ? 0.56 : 0.14;
        n.currDim = THREE.MathUtils.lerp(n.currDim, dimTarget, 0.085);

        // Star halo stays steady in scale (NO core pumping!); only living dendrite glow waves beat!
        const selHaloBoost = isSel ? 1.38 : 1.0;
        const selFaceBoost = isSel ? 1.48 : 1.0;
        n.starHalo.scale.set(n.baseHaloScale * selHaloBoost, n.baseHaloScale * selHaloBoost, 1);
        n.starHalo.material.opacity = (isSel ? 1.0 : 0.94) * n.currDim;

        // Holographic face gently emerges as you zoom closer or click/select the neuron!
        const zoomFacePresence = THREE.MathUtils.clamp(
          THREE.MathUtils.mapLinear(distNow, 210, 58, 0.24, 0.88),
          0.24,
          0.88
        );
        const faceTargetOpacity = (isSel ? 0.94 : zoomFacePresence) * n.currDim;
        n.face.scale.set(n.baseFaceScale * selFaceBoost, n.baseFaceScale * selFaceBoost, 1);
        n.face.material.opacity = THREE.MathUtils.lerp(n.face.material.opacity, faceTargetOpacity, 0.1);

        // Heartbeat animates ONLY the sun-ray glow aura!
        if (n.sunRay) {
          const beat = heartbeatWave(elapsed, n.phase);
          const period = 1.45;
          const u = ((elapsed + n.phase) % period) / period;
          const rayScale = n.baseHaloScale * (0.72 + u * 1.55) * selHaloBoost;
          n.sunRay.scale.set(rayScale, rayScale, 1);
          n.sunRay.material.rotation = elapsed * 0.1 + n.phase;
          n.sunRay.material.opacity = Math.max(0, (1 - u) * (0.62 * beat + 0.16)) * n.currDim;
        }

        // Progressive frameless labels vs selected-only borderless card
        if (isSel) {
          n.nameSprite.visible = false;
          n.detailSprite.visible = false;
          n.cardSprite.visible = true;
          n.cardSprite.material.opacity = THREE.MathUtils.lerp(n.cardSprite.material.opacity, 1.0, 0.12);
        } else {
          n.cardSprite.visible = false;
          if (nextLod === 'STARS') {
            n.nameSprite.visible = false;
            n.detailSprite.visible = false;
          } else if (nextLod === 'NAMES') {
            n.nameSprite.visible = n.isImportant || distNow < 270;
            n.nameSprite.material.opacity = n.currDim * 0.95;
            n.detailSprite.visible = false;
          } else {
            n.nameSprite.visible = false;
            n.detailSprite.visible = true;
            n.detailSprite.material.opacity = n.currDim * 0.95;
          }
        }
      }

      // 6. Update ultra-thin electric filament curves to follow expanded neuron positions + focus dimming
      for (const flm of filaments) {
        flm.uniforms.uTime.value = elapsed;
        const connectedToSel = selId && (flm.parent.uuid === selId || flm.child.uuid === selId);
        const dimTarget = !selId ? 1.0 : connectedToSel ? 1.45 : 0.12;
        flm.uniforms.uDim.value = THREE.MathUtils.lerp(flm.uniforms.uDim.value, dimTarget, 0.085);

        const a = flm.parent.currPos;
        const b = flm.child.currPos;
        tempMid.lerpVectors(a, b, 0.5);
        tempMid.x += flm.curveSide * spread * 0.7;
        tempMid.z += flm.curveZ * spread * 0.7;

        const attr = flm.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let k = 0; k <= SEGMENTS; k++) {
          const t = k / SEGMENTS;
          const inv = 1 - t;
          tempCurvePt.set(
            inv * inv * a.x + 2 * inv * t * tempMid.x + t * t * b.x,
            inv * inv * a.y + 2 * inv * t * tempMid.y + t * t * b.y,
            inv * inv * a.z + 2 * inv * t * tempMid.z + t * t * b.z
          );
          attr.setXYZ(k, tempCurvePt.x, tempCurvePt.y, tempCurvePt.z);
        }
        attr.needsUpdate = true;
      }

      // 7. Update spouse whisper lines
      for (const sp of spouseLines) {
        const attr = sp.geo.getAttribute('position') as THREE.BufferAttribute;
        attr.setXYZ(0, sp.a.currPos.x, sp.a.currPos.y, sp.a.currPos.z);
        attr.setXYZ(1, sp.b.currPos.x, sp.b.currPos.y, sp.b.currPos.z);
        attr.needsUpdate = true;
        sp.line.computeLineDistances();
        const linked = selId && (sp.a.uuid === selId || sp.b.uuid === selId);
        sp.mat.opacity = !selId ? 0.24 : linked ? 0.65 : 0.05;
      }

      bgStars.rotation.y = elapsed * 0.0025;
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', cancelFlight);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      starTexCache.forEach((t) => t.dispose());
      disposables.forEach((d) => d.dispose());
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // NOTE: selectedId intentionally NOT in deps so clicking stars flies smoothly with zero scene teardown!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, activeTab, basePositions, centerOfGraph, highlightPersonSet, highlightFactSet]);

  const lodMeta = LOD_LABEL[lod];

  const tabPresets =
    activeTab === 'ALTAN_URAG'
      ? [
          { id: 'borte-chino', label: 'Бөртэ Чоно' },
          { id: 'borte-ujin', label: 'Бөртэ Үжин' },
          { id: 'chinggis', label: 'Чингис хаан' },
          { id: 'chagatai', label: 'Цагадай' },
          { id: 'mongke', label: 'Мөнх хаан' },
          { id: 'kublai', label: 'Хубилай' },
          { id: 'ligden-khan', label: 'Лигдэн хаан' },
        ]
      : activeTab === 'MANAI_UDAM'
        ? [
            { id: 'demo-dorj-1890', label: 'Дорж (1890)' },
            { id: 'demo-bold-1956', label: 'Болд (Амьд)' },
            { id: 'demo-temuulen-1988', label: 'Тэмүүлэн (Би)' },
            { id: 'demo-anujin-1991', label: 'Анужин (Амьд)' },
          ]
        : [
            { id: 'pub-batbold', label: 'Батболд (Найз)' },
            { id: 'pub-enkhjin', label: 'Энхжин (Найз)' },
            { id: 'pub-tuguldur', label: 'Төгөлдөр' },
            { id: 'pub-nomin', label: 'Номин' },
          ];

  const setMobMove = (x: number, y: number) => {
    mobileMoveRef.current = { x, y };
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {/* Borderless Hover Tooltip */}
      {hoverInfo && (
        <div
          className="pointer-events-none fixed z-30 flex max-w-xs items-center gap-2.5 rounded-2xl bg-[#040812]/78 px-3 py-2 shadow-2xl backdrop-blur-md"
          style={{ left: hoverInfo.x + 16, top: hoverInfo.y + 16 }}
        >
          <img src={hoverInfo.person.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
          <div>
            <p
              className="text-xs font-semibold"
              style={{ color: starTextColor(getStarColor(hoverInfo.person, false), 0.3) }}
            >
              {getDisplayName(hoverInfo.person)}
            </p>
            <p className="text-[10px] text-slate-300">
              {getPrimaryClaim(hoverInfo.person)?.clanName} • {formatPersonYears(hoverInfo.person)}
              {hoverInfo.person.status === 'ALIVE' ? ' • Амьд' : ''}
            </p>
          </div>
        </div>
      )}

      {/* Bottom Floating Quick Camera Presets */}
      {!tourActive && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 items-center justify-center gap-1 rounded-2xl glass-panel px-2 py-1.5 sm:flex">
          {tabPresets.map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                onSelectPerson(preset.id);
                startFlightToNode(preset.id, 42);
              }}
              className={`pointer-events-auto rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                selectedId === preset.id
                  ? 'bg-altan-500/25 text-altan-300'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* Mobile Floating D-Pad Navigation Buttons */}
      {!tourActive && (
        <div className="absolute bottom-5 left-4 z-20 grid grid-cols-3 gap-1 rounded-2xl bg-[#070c18]/72 p-1.5 backdrop-blur-lg md:hidden">
          <div />
          <button
            aria-label="Дээш"
            onPointerDown={() => setMobMove(0, 1)}
            onPointerUp={() => setMobMove(0, 0)}
            onPointerLeave={() => setMobMove(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white active:bg-altan-500/35"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />
          <button
            aria-label="Зүүн"
            onPointerDown={() => setMobMove(-1, 0)}
            onPointerUp={() => setMobMove(0, 0)}
            onPointerLeave={() => setMobMove(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white active:bg-altan-500/35"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            aria-label="Төв"
            onClick={resetCamera}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-altan-500/25 text-altan-300 active:bg-altan-500/45"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            aria-label="Баруун"
            onPointerDown={() => setMobMove(1, 0)}
            onPointerUp={() => setMobMove(0, 0)}
            onPointerLeave={() => setMobMove(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white active:bg-altan-500/35"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <div />
          <button
            aria-label="Доош"
            onPointerDown={() => setMobMove(0, -1)}
            onPointerUp={() => setMobMove(0, 0)}
            onPointerLeave={() => setMobMove(0, 0)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white active:bg-altan-500/35"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <div />
        </div>
      )}

      {/* Bottom-Right LOD Badge & Camera Controls */}
      <div className="absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2">
        <div className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-medium backdrop-blur-md ${lodMeta.color}`}>
          <Layers className="h-3.5 w-3.5" />
          <span className="font-mono font-semibold">{lodMeta.title}</span>
          <span className="hidden text-slate-300 sm:inline">• {lodMeta.subtitle}</span>
        </div>

        <div className="flex items-center gap-1 rounded-xl glass-panel p-1">
          <button
            title="Ойртуулах"
            onClick={() => zoomBy(0.64)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            title="Холдуулах"
            onClick={() => zoomBy(1.5)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            title="Сонгосон од руу төвлөрүүлэх"
            onClick={() => (selectedId ? startFlightToNode(selectedId, 42) : resetCamera())}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            title="Бүх сүлжээг харах"
            onClick={resetCamera}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Subtle Bottom-Left Hint */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-20 hidden items-center gap-2 rounded-xl bg-black/30 px-3 py-1.5 text-[11px] text-slate-400 backdrop-blur-md lg:flex">
        <Compass className="h-3.5 w-3.5 text-altan-400" />
        WASD / Сум товчоор шилжих • Од дарж гөлгөр аялах • Ойртох тутам зай тэлнэ
      </div>
    </div>
  );
}
