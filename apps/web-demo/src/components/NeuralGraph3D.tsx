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

// Authentic physiological double-beat heartbeat ("lub-dub") returning 0..1 intensity
function heartbeatWave(timeSec: number, phaseOffset: number): number {
  const period = 1.4;
  const u = ((timeSec + phaseOffset) % period) / period;
  const lub = Math.exp(-Math.pow((u - 0.11) / 0.045, 2));
  const dub = 0.65 * Math.exp(-Math.pow((u - 0.26) / 0.038, 2));
  return Math.min(1, lub + dub);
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

// Spread neurons far apart in deep 3D space tailored to the active tab
function computePositions(state: GenealogyGraphState, activeTab: MainTab): Map<string, THREE.Vector3> {
  const pos = new Map<string, THREE.Vector3>();
  if (state.persons.length === 0) return pos;

  const gens = state.persons.map((p) => p.generationIndex);
  const minGen = Math.min(...gens);
  const maxGen = Math.max(...gens);
  const midGen = (minGen + maxGen) / 2;

  const genSpacingY =
    activeTab === 'ALTAN_URAG' ? 6.8 : activeTab === 'MANAI_UDAM' ? 24 : 20;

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
    const t = p.generationIndex * 0.2;
    const spineX = activeTab === 'ALTAN_URAG' ? Math.sin(t) * 22 : 0;
    const spineZ = activeTab === 'ALTAN_URAG' ? Math.cos(t) * 18 : 0;

    let offsetX = (p.laneX ?? 0) * (activeTab === 'ALTAN_URAG' ? 12.5 : 15);
    let offsetZ = (p.laneZ ?? 0) * (activeTab === 'ALTAN_URAG' ? 12.5 : 15);

    if (p.laneX === undefined && p.laneZ === undefined) {
      const siblings = autoByGen.get(p.generationIndex) ?? [p];
      const idx = siblings.indexOf(p);
      const count = siblings.length;
      if (count > 1) {
        offsetX = (idx - (count - 1) / 2) * 28;
        offsetZ = ((idx % 2) * 2 - 1) * 10;
      }
    }

    const seed = p.uuid.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const jitterX = Math.sin(seed * 1.37) * 5.0;
    const jitterY = Math.cos(seed * 2.13) * 1.6;
    const jitterZ = Math.sin(seed * 0.91) * 5.0;

    pos.set(
      p.uuid,
      new THREE.Vector3(spineX + offsetX + jitterX, y + jitterY, spineZ + offsetZ + jitterZ)
    );
  }

  return pos;
}

// Pure ethereal starlight bloom texture (soft radial glow + delicate cross-rays)
function createStarGlowTexture(hexColor: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const bloom = ctx.createRadialGradient(c, c, 0, c, c, c * 0.95);
  bloom.addColorStop(0, 'rgba(255,255,255,0.92)');
  bloom.addColorStop(0.14, `${hexColor}AA`);
  bloom.addColorStop(0.36, `${hexColor}33`);
  bloom.addColorStop(0.68, `${hexColor}0B`);
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Organic uneven SUN-RAY corona wave texture for LIVING people ONLY (NOT a perfect round circle!)
function createSunRayWaveTexture(hexColor: string, seedNum: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Draw 28 organic irregular tapered sun rays radiating outward unevenly
  const rayCount = 28;
  for (let i = 0; i < rayCount; i++) {
    const baseAngle = (i / rayCount) * Math.PI * 2;
    const jitter = Math.sin(seedNum + i * 3.17) * 0.06;
    const angle = baseAngle + jitter;
    const lenFactor =
      0.48 +
      0.34 * Math.abs(Math.sin(seedNum * 0.7 + i * 2.31)) +
      0.16 * (i % 3 === 0 ? 1 : 0);
    const outerR = c * 0.95 * lenFactor;
    const innerR = c * 0.16;
    const spread = 0.022 + 0.028 * Math.abs(Math.cos(seedNum + i * 1.9));

    const grad = ctx.createLinearGradient(
      c + Math.cos(angle) * innerR,
      c + Math.sin(angle) * innerR,
      c + Math.cos(angle) * outerR,
      c + Math.sin(angle) * outerR
    );
    grad.addColorStop(0, `${hexColor}EE`);
    grad.addColorStop(0.28, `${hexColor}88`);
    grad.addColorStop(0.7, `${hexColor}22`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.beginPath();
    ctx.moveTo(c + Math.cos(angle - spread) * innerR, c + Math.sin(angle - spread) * innerR);
    ctx.lineTo(c + Math.cos(angle) * outerR, c + Math.sin(angle) * outerR);
    ctx.lineTo(c + Math.cos(angle + spread) * innerR, c + Math.sin(angle + spread) * innerR);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Subtle wavy irregular inner solar crown
  ctx.beginPath();
  const pts = 64;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const r =
      c * (0.28 + 0.055 * Math.sin(a * 7 + seedNum) + 0.035 * Math.cos(a * 13 - seedNum));
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const coreGlow = ctx.createRadialGradient(c, c, c * 0.08, c, c, c * 0.42);
  coreGlow.addColorStop(0, 'rgba(255,255,255,0.65)');
  coreGlow.addColorStop(0.4, `${hexColor}66`);
  coreGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coreGlow;
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Loads person's face portrait circularly clipped INSIDE the luminous star neuron
function createNeuronFaceTexture(avatarUrl: string | undefined, hexColor: string, initials: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const r = size * 0.44;

  const drawFallback = () => {
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.clip();
    const g = ctx.createRadialGradient(c, c * 0.8, 10, c, c, r);
    g.addColorStop(0, `${hexColor}BB`);
    g.addColorStop(1, '#0B1222');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 84px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, c, c + 4);
    ctx.restore();
  };

  drawFallback();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (avatarUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, size, size);
      // Soft ambient feathered edge glow (NO hard border ring!)
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.clip();
      const aspect = img.width / (img.height || 1);
      let sw = img.width;
      let sh = img.height;
      let sx = 0;
      let sy = 0;
      if (aspect > 1) {
        sw = img.height;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, c - r, c - r, r * 2, r * 2);

      // Gentle radial light vignette so face melts naturally into starlight
      const vig = ctx.createRadialGradient(c, c, r * 0.62, c, c, r);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `${hexColor}55`);
      ctx.fillStyle = vig;
      ctx.fillRect(c - r, c - r, r * 2, r * 2);
      ctx.restore();

      tex.needsUpdate = true;
    };
    img.src = avatarUrl;
  }

  return tex;
}

// Tier 1: Frameless pointer name ONLY (public view shows Name + Family/Clan name!)
function createNameOnlyTexture(
  person: MasterPerson,
  isSelected: boolean,
  isHighlighted: boolean,
  isPublicTab: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 104;
  const ctx = canvas.getContext('2d')!;
  const name = getDisplayName(person);
  const clan = getPrimaryClaim(person)?.clanName ?? '';
  const display = isPublicTab && clan ? `${name} (${clan})` : name;
  const label = display.length > 30 ? `${display.slice(0, 29)}…` : display;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 31px Inter, system-ui, sans-serif';
  ctx.shadowColor = isHighlighted
    ? 'rgba(56, 189, 248, 0.9)'
    : isSelected
      ? 'rgba(248, 227, 163, 0.95)'
      : 'rgba(2, 6, 16, 0.96)';
  ctx.shadowBlur = isSelected || isHighlighted ? 18 : 10;
  ctx.fillStyle = isHighlighted ? '#BAE6FD' : isSelected ? '#FDE68A' : 'rgba(241, 245, 249, 0.94)';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Tier 2: Frameless detailed text (zero box, zero border!)
function createDetailTextTexture(
  person: MasterPerson,
  isSelected: boolean,
  isHighlighted: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 580;
  canvas.height = 152;
  const ctx = canvas.getContext('2d')!;
  const eraColor = ERA_META[person.era]?.color ?? '#E2B24A';
  const name = getDisplayName(person);
  const claim = getPrimaryClaim(person);
  const years = formatPersonYears(person);
  const publicLoc = person.publicProfile?.isPublic
    ? `  •  ${person.publicProfile.province}`
    : '';

  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = 14;

  ctx.font = '700 31px Inter, system-ui, sans-serif';
  ctx.fillStyle = isHighlighted ? '#BAE6FD' : isSelected ? '#FDE68A' : '#F8FAFC';
  ctx.fillText(name.length > 26 ? `${name.slice(0, 25)}…` : name, canvas.width / 2, 46);

  ctx.font = '500 21px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
  ctx.fillText(`${person.generationIndex}-р үе  •  ${years}`, canvas.width / 2, 92);

  ctx.font = '500 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = person.status === 'ALIVE' ? 'rgba(110, 231, 183, 0.94)' : `${eraColor}EE`;
  ctx.fillText(`${claim?.clanName ?? 'Боржигон'}${publicLoc}`, canvas.width / 2, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Selected ONLY: Ultra-clear borderless floating 3D card (ZERO border lines / ZERO colored frame!)
function createBorderlessCardTexture(person: MasterPerson): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 620;
  canvas.height = 196;
  const ctx = canvas.getContext('2d')!;
  const eraColor = ERA_META[person.era]?.color ?? '#E2B24A';
  const name = getDisplayName(person);
  const claim = getPrimaryClaim(person);
  const years = formatPersonYears(person);
  const isLiving = person.status === 'ALIVE';

  // Soft translucent mist fade — NO stroke, NO border line whatsoever!
  const bg = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    24,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.56
  );
  bg.addColorStop(0, 'rgba(6, 10, 20, 0.42)');
  bg.addColorStop(0.7, 'rgba(6, 10, 20, 0.16)');
  bg.addColorStop(1, 'rgba(6, 10, 20, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = 16;

  // Name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 35px Inter, system-ui, sans-serif';
  ctx.fillText(name.length > 26 ? `${name.slice(0, 25)}…` : name, canvas.width / 2, 54);

  // Title
  if (claim?.title) {
    ctx.fillStyle = isLiving ? '#A7F3D0' : '#FDE68A';
    ctx.font = '500 20px Inter, system-ui, sans-serif';
    ctx.fillText(
      claim.title.length > 44 ? `${claim.title.slice(0, 43)}…` : claim.title,
      canvas.width / 2,
      90
    );
  }

  // Years + clan
  ctx.fillStyle = 'rgba(226, 232, 240, 0.94)';
  ctx.font = '500 21px Inter, system-ui, sans-serif';
  ctx.fillText(
    `${person.generationIndex}-р үе  •  ${years}  •  ${claim?.clanName ?? 'Боржигон'}`,
    canvas.width / 2,
    126
  );

  // Public location/school or living status
  ctx.font = '500 17px Inter, system-ui, sans-serif';
  if (person.publicProfile?.isPublic) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.95)';
    ctx.fillText(
      `${person.publicProfile.province}  •  ${person.publicProfile.school}`,
      canvas.width / 2,
      160
    );
  } else {
    ctx.fillStyle = isLiving ? 'rgba(110, 231, 183, 0.95)' : `${eraColor}CC`;
    ctx.fillText(
      isLiving ? '● Амьд • Нарны цацраг лугшилттай' : '✦ Түүхэн өв • Мөнхийн тайван од',
      canvas.width / 2,
      160
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Custom GLSL Shader for ultra-thin, living, pulsing electric filaments (NO moving balls!)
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
    float alpha = uBaseOpacity * breathe + intensity * (uBaseOpacity * 2.2 + 0.12);

    float edgeFade = smoothstep(0.0, 0.06, vProgress) * smoothstep(1.0, 0.94, vProgress);
    gl_FragColor = vec4(finalColor, clamp(alpha * edgeFade, 0.0, 0.9));
  }
`;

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
  const flyTargetRef = useRef<{ pos: THREE.Vector3; lookAt: THREE.Vector3 } | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const mobileMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const positions = useMemo(() => computePositions(state, activeTab), [state, activeTab]);
  const positionsRef = useRef(positions);
  positionsRef.current = positions;

  const onSelectRef = useRef(onSelectPerson);
  onSelectRef.current = onSelectPerson;
  const onLodRef = useRef(onLodChange);
  onLodRef.current = onLodChange;

  const highlightPersonSet = useMemo(() => new Set(highlightPersonIds), [highlightPersonIds]);
  const highlightFactSet = useMemo(() => new Set(highlightFactIds), [highlightFactIds]);

  const flyToNode = (id: string, distance = 46) => {
    const p = positionsRef.current.get(id);
    if (!p) return;
    flyTargetRef.current = {
      lookAt: p.clone(),
      pos: new THREE.Vector3(p.x + distance * 0.12, p.y + distance * 0.08, p.z + distance),
    };
  };

  const resetCamera = () => {
    if (positionsRef.current.size === 0) return;
    const box = new THREE.Box3();
    positionsRef.current.forEach((v) => box.expandByPoint(v));
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 90);
    const dist = Math.min(440, Math.max(150, maxDim * 1.15));
    flyTargetRef.current = {
      lookAt: center,
      pos: new THREE.Vector3(center.x + dist * 0.18, center.y + dist * 0.1, center.z + dist),
    };
  };

  const zoomBy = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = cam.position.clone().sub(ctrl.target);
    dir.multiplyScalar(factor);
    const len = Math.max(20, Math.min(720, dir.length()));
    dir.setLength(len);
    flyTargetRef.current = {
      lookAt: ctrl.target.clone(),
      pos: ctrl.target.clone().add(dir),
    };
  };

  // Focus & zoom in big view whenever focusRequest changes (clicking ANY neuron or preset!)
  useEffect(() => {
    if (focusRequest) {
      flyToNode(focusRequest.id, focusRequest.distance ?? 44);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.nonce, focusRequest?.id, focusRequest?.distance]);

  // Reframe nicely when switching tabs
  useEffect(() => {
    if (!selectedId) {
      resetCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Keyboard Navigation: WASD / Arrow Keys / Q-E
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        flyTargetRef.current = null;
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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x03060f, 0.00125);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 2000);

    // Frame initial view around active tab graph
    const box = new THREE.Box3();
    positions.forEach((v) => box.expandByPoint(v));
    const initCenter = positions.size > 0 ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3();
    const initSize = positions.size > 0 ? box.getSize(new THREE.Vector3()) : new THREE.Vector3(100, 100, 100);
    const initDist = Math.min(440, Math.max(150, Math.max(initSize.x, initSize.y, initSize.z, 90) * 1.15));
    camera.position.set(initCenter.x + initDist * 0.18, initCenter.y + initDist * 0.1, initCenter.z + initDist);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x03060f, 1);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.minDistance = 18;
    controls.maxDistance = 740;
    // Two-finger pan & pinch zoom on mobile!
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.copy(initCenter);
    controlsRef.current = controls;

    const cancelFly = () => {
      flyTargetRef.current = null;
    };
    controls.addEventListener('start', cancelFly);

    // ---- Deep Background Cosmic Starfield ----
    const starCount = 2600;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color('#F8E3A3'),
      new THREE.Color('#93C5FD'),
      new THREE.Color('#E2E8F0'),
      new THREE.Color('#C4B5FD'),
      new THREE.Color('#67E8F9'),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 260 + Math.random() * 780;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const col = palette[i % palette.length];
      const dim = 0.35 + Math.random() * 0.65;
      starColors[i * 3] = col.r * dim;
      starColors[i * 3 + 1] = col.g * dim;
      starColors[i * 3 + 2] = col.b * dim;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.35,
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    const bgStars = new THREE.Points(starGeo, starMat);
    scene.add(bgStars);

    const disposables: { dispose: () => void }[] = [];
    const glowTexCache = new Map<string, THREE.CanvasTexture>();
    const getGlowTex = (hex: string) => {
      if (!glowTexCache.has(hex)) glowTexCache.set(hex, createStarGlowTexture(hex));
      return glowTexCache.get(hex)!;
    };

    // ---- Neurons: Face Profile INSIDE luminous star + Sun-ray Heartbeat Aura for LIVING only ----
    const hitMeshes: THREE.Mesh[] = [];
    const hitGeo = new THREE.SphereGeometry(4.4, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(hitGeo, hitMat);

    interface NeuronVisual {
      halo: THREE.Sprite;
      face: THREE.Sprite;
      sunRay?: THREE.Sprite;
      baseHaloScale: number;
      baseFaceScale: number;
      baseHaloOpacity: number;
      isLiving: boolean;
      phase: number;
    }
    const visuals: NeuronVisual[] = [];

    interface LabelGroup {
      nameSprite: THREE.Sprite;
      detailSprite: THREE.Sprite;
      selectedCard?: THREE.Sprite;
      isImportant: boolean;
      isSelected: boolean;
    }
    const labelGroups: LabelGroup[] = [];

    for (const p of state.persons) {
      const pos = positions.get(p.uuid);
      if (!pos) continue;

      const isSelected = p.uuid === selectedId;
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
      const hasDispute = p.claims.length > 1;

      const starHex = isHighlight
        ? '#38BDF8'
        : hasDispute
          ? '#FB7185'
          : isLiving
            ? '#34D399'
            : ERA_META[p.era]?.color ?? '#E2B24A';

      // Invisible click/hover picker
      const picker = new THREE.Mesh(hitGeo, hitMat);
      picker.position.copy(pos);
      picker.userData = { person: p };
      scene.add(picker);
      hitMeshes.push(picker);

      // Soft starlight bloom halo BEHIND the face portrait
      const haloMat = new THREE.SpriteMaterial({
        map: getGlowTex(starHex),
        transparent: true,
        opacity: isSelected || isHighlight ? 0.92 : isIconic ? 0.78 : 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(haloMat);
      const halo = new THREE.Sprite(haloMat);
      halo.position.copy(pos);
      const baseHaloScale = isSelected ? 22 : isHighlight ? 18 : isIconic ? 16 : isLiving ? 14 : 11.5;
      halo.scale.set(baseHaloScale, baseHaloScale, 1);
      halo.renderOrder = 1;
      scene.add(halo);

      // Face portrait INSIDE the neuron star!
      const initials = getDisplayName(p).slice(0, 1);
      const faceTex = createNeuronFaceTexture(p.avatarUrl, starHex, initials);
      disposables.push(faceTex);
      const faceMat = new THREE.SpriteMaterial({
        map: faceTex,
        transparent: true,
        opacity: isSelected ? 1.0 : 0.95,
        depthWrite: false,
      });
      disposables.push(faceMat);
      const face = new THREE.Sprite(faceMat);
      face.position.copy(pos);
      const baseFaceScale = isSelected ? 8.2 : isIconic ? 6.6 : isLiving ? 6.2 : 4.9;
      face.scale.set(baseFaceScale, baseFaceScale, 1);
      face.renderOrder = 4;
      scene.add(face);

      // Living person irregular SUN-RAY heartbeat wave aura (ONLY for status === 'ALIVE'!)
      const phaseSeed = (p.uuid.charCodeAt(p.uuid.length - 1) % 13) * 0.31;
      let sunRay: THREE.Sprite | undefined;
      if (isLiving) {
        const rayTex = createSunRayWaveTexture('#6EE7B7', phaseSeed * 10);
        disposables.push(rayTex);
        const rayMat = new THREE.SpriteMaterial({
          map: rayTex,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        disposables.push(rayMat);
        sunRay = new THREE.Sprite(rayMat);
        sunRay.position.copy(pos);
        sunRay.scale.set(baseHaloScale * 1.15, baseHaloScale * 1.15, 1);
        sunRay.renderOrder = 2;
        scene.add(sunRay);
      }

      visuals.push({
        halo,
        face,
        sunRay,
        baseHaloScale,
        baseFaceScale,
        baseHaloOpacity: haloMat.opacity,
        isLiving,
        phase: phaseSeed,
      });

      // Progressive frameless labels (NO card box unless clicked/selected!)
      const nameTex = createNameOnlyTexture(p, isSelected, isHighlight, activeTab === 'MONGOL');
      const detailTex = createDetailTextTexture(p, isSelected, isHighlight);
      disposables.push(nameTex, detailTex);

      const nameMat = new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthWrite: false, depthTest: false });
      const detailMat = new THREE.SpriteMaterial({ map: detailTex, transparent: true, depthWrite: false, depthTest: false });
      disposables.push(nameMat, detailMat);

      const nameSprite = new THREE.Sprite(nameMat);
      nameSprite.position.set(pos.x, pos.y - baseFaceScale * 0.78 - 2.0, pos.z);
      nameSprite.scale.set(22, 4.1, 1);
      nameSprite.renderOrder = 10;
      nameSprite.visible = false;
      scene.add(nameSprite);

      const detailSprite = new THREE.Sprite(detailMat);
      detailSprite.position.set(pos.x, pos.y - baseFaceScale * 0.85 - 3.1, pos.z);
      detailSprite.scale.set(24, 6.3, 1);
      detailSprite.renderOrder = 11;
      detailSprite.visible = false;
      scene.add(detailSprite);

      // Borderless detail card ONLY created and shown for the clicked/selected person!
      let selectedCard: THREE.Sprite | undefined;
      if (isSelected) {
        const cardTex = createBorderlessCardTexture(p);
        disposables.push(cardTex);
        const cardMat = new THREE.SpriteMaterial({
          map: cardTex,
          transparent: true,
          depthWrite: false,
          depthTest: false,
        });
        disposables.push(cardMat);
        selectedCard = new THREE.Sprite(cardMat);
        selectedCard.position.set(pos.x, pos.y - baseFaceScale * 0.9 - 5.8, pos.z);
        selectedCard.scale.set(28, 8.8, 1);
        selectedCard.renderOrder = 25;
        scene.add(selectedCard);
      }

      labelGroups.push({
        nameSprite,
        detailSprite,
        selectedCard,
        isImportant: isSelected || isHighlight || isIconic || hasDispute || isLiving || Boolean(p.publicProfile?.isPublic),
        isSelected,
      });
    }

    // ---- Ultra-Thin Living Electric Synapse Wires (NO moving balls!) ----
    const electricUniformsList: { uTime: { value: number } }[] = [];

    for (let i = 0; i < state.facts.length; i++) {
      const f = state.facts[i];
      if (f.status === 'ARCHIVED') continue;
      const a = positions.get(f.parentId);
      const b = positions.get(f.childId);
      if (!a || !b) continue;

      const isHighlight = highlightFactSet.has(f.factId);
      const isDisputed = f.status === 'DISPUTED';
      const isPending = f.status === 'CONSENSUS_PENDING' || f.status === 'PROPOSED';

      const mid = a.clone().lerp(b, 0.5);
      const side = (i % 2 === 0 ? 1 : -1) * (3.0 + (i % 3) * 1.4);
      mid.x += side;
      mid.z += (i % 2 === 0 ? -1 : 1) * 2.8;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);

      const segments = 36;
      const pts = curve.getPoints(segments);
      const progress = new Float32Array(pts.length);
      for (let k = 0; k < pts.length; k++) progress[k] = k / segments;

      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      lineGeo.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));
      disposables.push(lineGeo);

      const baseHex = isHighlight
        ? '#38BDF8'
        : isDisputed
          ? '#FB7185'
          : isPending
            ? '#F59E0B'
            : '#D9AE55';
      const pulseHex = isHighlight
        ? '#E0F2FE'
        : isDisputed
          ? '#FFE4E6'
          : '#FFFBEB';

      const uniforms = {
        uTime: { value: 0 },
        uSpeed: { value: isHighlight ? 0.5 : isDisputed ? 0.34 : 0.2 + (i % 5) * 0.032 },
        uPhase: { value: (i * 0.173) % 1 },
        uBaseOpacity: { value: isHighlight ? 0.32 : isDisputed ? 0.2 : 0.095 },
        uColor: { value: new THREE.Color(baseHex) },
        uPulseColor: { value: new THREE.Color(pulseHex) },
      };
      electricUniformsList.push(uniforms);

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
    }

    // ---- Spouse links (delicate dashed whisper filaments) ----
    for (const sp of state.spouses) {
      const a = positions.get(sp.personAId);
      const b = positions.get(sp.personBId);
      if (!a || !b) continue;
      const sGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
      const sMat = new THREE.LineDashedMaterial({
        color: 0xf472b6,
        dashSize: 1.4,
        gapSize: 1.6,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(sGeo, sMat);
      const line = new THREE.Line(sGeo, sMat);
      line.computeLineDistances();
      scene.add(line);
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
        // Clicking ANY neuron centers it & zooms smoothly in big view + opens borderless card!
        onSelectRef.current(hit.uuid);
        flyToNode(hit.uuid, 44);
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

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // WASD / Arrow Keys / Q-E & Mobile D-pad continuous smooth panning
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
        const distNow = camera.position.distanceTo(controls.target);
        const speed = Math.max(45, distNow * 0.9) * dt;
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

      if (flyTargetRef.current) {
        camera.position.lerp(flyTargetRef.current.pos, 0.068);
        controls.target.lerp(flyTargetRef.current.lookAt, 0.078);
        if (camera.position.distanceTo(flyTargetRef.current.pos) < 1.0) {
          flyTargetRef.current = null;
        }
      }

      controls.update();

      // LOD: pure starfield -> frameless pointer names -> frameless detail text
      // (Borderless detail CARD appears ONLY for the clicked/selected person!)
      const dist = camera.position.distanceTo(controls.target);
      const nextLod: LodMode = dist > 330 ? 'STARS' : dist > 140 ? 'NAMES' : 'DETAILS';
      if (nextLod !== currentLod) {
        currentLod = nextLod;
        setLod(nextLod);
        onLodRef.current?.(nextLod);
      }

      for (const grp of labelGroups) {
        if (grp.isSelected && grp.selectedCard) {
          // Only clicked neuron displays the borderless detail card!
          grp.nameSprite.visible = false;
          grp.detailSprite.visible = false;
          grp.selectedCard.visible = true;
        } else if (nextLod === 'STARS') {
          grp.nameSprite.visible = false;
          grp.detailSprite.visible = false;
        } else if (nextLod === 'NAMES') {
          grp.nameSprite.visible = grp.isImportant || dist < 260;
          grp.detailSprite.visible = false;
        } else {
          grp.nameSprite.visible = false;
          grp.detailSprite.visible = true;
        }
      }

      // Living heartbeat sun-ray aura pulse ONLY on ALIVE people; deceased stay completely still!
      for (const v of visuals) {
        if (v.isLiving) {
          const beat = heartbeatWave(elapsed, v.phase);
          const haloMult = 1 + beat * 0.42;
          v.halo.scale.set(v.baseHaloScale * haloMult, v.baseHaloScale * haloMult, 1);
          v.halo.material.opacity = Math.min(1, v.baseHaloOpacity * (0.76 + beat * 0.42));

          const faceMult = 1 + beat * 0.1;
          v.face.scale.set(v.baseFaceScale * faceMult, v.baseFaceScale * faceMult, 1);

          if (v.sunRay) {
            const period = 1.4;
            const u = ((elapsed + v.phase) % period) / period;
            const rayScale = v.baseHaloScale * (0.72 + u * 1.65);
            v.sunRay.scale.set(rayScale, rayScale, 1);
            v.sunRay.material.rotation = elapsed * 0.14 + v.phase;
            v.sunRay.material.opacity = Math.max(0, (1 - u) * (0.58 * beat + 0.18));
          }
        }
      }

      // Electric plasma flowing silently along the ultra-thin wires
      for (const u of electricUniformsList) {
        u.uTime.value = elapsed;
      }

      bgStars.rotation.y = elapsed * 0.003;
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', cancelFly);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      glowTexCache.forEach((t) => t.dispose());
      disposables.forEach((d) => d.dispose());
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [state, activeTab, selectedId, positions, highlightPersonSet, highlightFactSet]);

  const lodMeta = LOD_LABEL[lod];

  const tabPresets =
    activeTab === 'ALTAN_URAG'
      ? [
          { id: 'borte-chino', label: 'Бөртэ Чоно' },
          { id: 'chinggis', label: 'Чингис хаан' },
          { id: 'mongke', label: 'Мөнх хаан' },
          { id: 'kublai', label: 'Хубилай' },
          { id: 'dayan-khan', label: 'Даян хаан' },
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
            { id: 'pub-tuguldur', label: 'Төгөлдөр (МУИС)' },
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
          className="pointer-events-none fixed z-30 flex max-w-xs items-center gap-2.5 rounded-2xl bg-[#050914]/78 px-3 py-2 shadow-2xl backdrop-blur-md"
          style={{ left: hoverInfo.x + 16, top: hoverInfo.y + 16 }}
        >
          <img
            src={hoverInfo.person.avatarUrl}
            alt=""
            className="h-8 w-8 rounded-full object-cover"
          />
          <div>
            <p className="text-xs font-semibold text-white">{getDisplayName(hoverInfo.person)}</p>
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
                flyToNode(preset.id, 44);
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

      {/* Mobile Floating D-Pad Navigation Buttons (for touch screens) */}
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
            onClick={() => zoomBy(0.66)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            title="Холдуулах"
            onClick={() => zoomBy(1.48)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            title="Сонгосон хүн рүү төвлөрүүлэх"
            onClick={() => (selectedId ? flyToNode(selectedId, 44) : resetCamera())}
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
        WASD / Сум товчоор шилжих • Од дээр дарж төвлөрүүлэн дэлгэрэнгүй харах
      </div>
    </div>
  );
}
