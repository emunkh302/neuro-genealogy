import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ERA_META, type GenealogyGraphState, type MasterPerson } from '../types/genealogy';
import { getDisplayName, getPrimaryClaim } from '../lib/graphEngine';
import { Compass, Focus, Layers, Minus, Plus, RotateCcw } from 'lucide-react';

export type LodMode = 'STARS' | 'NAMES' | 'DETAILS' | 'CARDS';

interface NeuralGraph3DProps {
  state: GenealogyGraphState;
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
    color: 'text-indigo-200 border-indigo-400/25 bg-indigo-500/10',
  },
  NAMES: {
    title: 'НЭР',
    subtitle: 'Хүрээгүй одны нэрс',
    color: 'text-sky-200 border-sky-400/25 bg-sky-500/10',
  },
  DETAILS: {
    title: 'ДЭЛГЭРЭНГҮЙ',
    subtitle: 'Хүрээгүй он цаг, овог',
    color: 'text-cyan-200 border-cyan-400/30 bg-cyan-500/10',
  },
  CARDS: {
    title: 'ТУНГАЛАГ КАРТ',
    subtitle: 'Ихэсгэсэн гэрэлт хүрээ',
    color: 'text-altan-200 border-altan-400/35 bg-altan-500/10',
  },
};

// Authentic physiological double-beat heartbeat ("lub-dub") returning 0..1 intensity
function heartbeatWave(timeSec: number, phaseOffset: number): number {
  const period = 1.35; // calm resting pulse (~45-50 slow visual beats feel serene & unmistakable)
  const u = ((timeSec + phaseOffset) % period) / period;
  // First beat ("lub") around u=0.10, second beat ("dub") around u=0.26
  const lub = Math.exp(-Math.pow((u - 0.11) / 0.042, 2));
  const dub = 0.68 * Math.exp(-Math.pow((u - 0.25) / 0.036, 2));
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

// Spread neurons far apart in deep 3D space so they read like distant stars in a vast constellation
function computePositions(state: GenealogyGraphState): Map<string, THREE.Vector3> {
  const pos = new Map<string, THREE.Vector3>();
  const genSpacingY = 6.2; // Generous celestial vertical spacing
  const maxGen = Math.max(52, ...state.persons.map((p) => p.generationIndex));
  const midGen = maxGen / 2;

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
    const t = p.generationIndex * 0.19;
    const spineX = Math.sin(t) * 22;
    const spineZ = Math.cos(t) * 18;

    let offsetX = (p.laneX ?? 0) * 12.5;
    let offsetZ = (p.laneZ ?? 0) * 12.5;

    if (p.laneX === undefined && p.laneZ === undefined) {
      const siblings = autoByGen.get(p.generationIndex) ?? [p];
      const idx = siblings.indexOf(p);
      const count = siblings.length;
      if (count > 1) {
        offsetX = (idx - (count - 1) / 2) * 24;
        offsetZ = ((idx % 2) * 2 - 1) * 9;
      }
    }

    // Subtle organic starfield scatter so lines never feel rigidly robotic
    const seed = p.uuid.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const jitterX = Math.sin(seed * 1.37) * 5.2;
    const jitterY = Math.cos(seed * 2.13) * 1.4;
    const jitterZ = Math.sin(seed * 0.91) * 5.6;

    pos.set(p.uuid, new THREE.Vector3(spineX + offsetX + jitterX, y + jitterY, spineZ + offsetZ + jitterZ));
  }

  return pos;
}

// Pure ethereal starlight sprite texture (zero physical/solid sphere look!)
function createStarSpriteTexture(hexColor: string, isLiving: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Ultra-soft outer starlight bloom
  const bloom = ctx.createRadialGradient(c, c, 0, c, c, c * 0.95);
  bloom.addColorStop(0, 'rgba(255,255,255,1)');
  bloom.addColorStop(0.055, 'rgba(255,255,255,0.95)');
  bloom.addColorStop(0.14, `${hexColor}CC`);
  bloom.addColorStop(0.32, `${hexColor}38`);
  bloom.addColorStop(0.6, `${hexColor}0E`);
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, size, size);

  // Subtle diffraction cross-spikes for true distant-star feeling
  const spikeLen = isLiving ? c * 0.85 : c * 0.72;
  const spikeGradH = ctx.createLinearGradient(c - spikeLen, c, c + spikeLen, c);
  spikeGradH.addColorStop(0, 'rgba(255,255,255,0)');
  spikeGradH.addColorStop(0.42, `${hexColor}22`);
  spikeGradH.addColorStop(0.5, 'rgba(255,255,255,0.75)');
  spikeGradH.addColorStop(0.58, `${hexColor}22`);
  spikeGradH.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spikeGradH;
  ctx.fillRect(c - spikeLen, c - 1.3, spikeLen * 2, 2.6);

  const spikeGradV = ctx.createLinearGradient(c, c - spikeLen, c, c + spikeLen);
  spikeGradV.addColorStop(0, 'rgba(255,255,255,0)');
  spikeGradV.addColorStop(0.42, `${hexColor}22`);
  spikeGradV.addColorStop(0.5, 'rgba(255,255,255,0.75)');
  spikeGradV.addColorStop(0.58, `${hexColor}22`);
  spikeGradV.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spikeGradV;
  ctx.fillRect(c - 1.3, c - spikeLen, 2.6, spikeLen * 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Soft expanding pulse ring texture for living people ONLY
function createPulseRingTexture(hexColor: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.beginPath();
  ctx.arc(c, c, c * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = hexColor;
  ctx.lineWidth = 3;
  ctx.shadowColor = hexColor;
  ctx.shadowBlur = 18;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Tier 1: Frameless floating pointer name ONLY (no card, no border, no background!)
function createNameOnlyTexture(person: MasterPerson, isSelected: boolean, isHighlighted: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const name = getDisplayName(person);
  const label = name.length > 26 ? `${name.slice(0, 25)}…` : name;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 32px Inter, system-ui, sans-serif';
  ctx.shadowColor = isHighlighted ? 'rgba(56, 189, 248, 0.85)' : isSelected ? 'rgba(248, 227, 163, 0.9)' : 'rgba(2, 6, 16, 0.95)';
  ctx.shadowBlur = isSelected || isHighlighted ? 18 : 10;
  ctx.fillStyle = isHighlighted ? '#BAE6FD' : isSelected ? '#FDE68A' : 'rgba(241, 245, 249, 0.92)';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Tier 2: Frameless detailed text (still NO card frame or box — pure suspended starlight typography!)
function createDetailTextTexture(person: MasterPerson, isSelected: boolean, isHighlighted: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 156;
  const ctx = canvas.getContext('2d')!;
  const eraColor = ERA_META[person.era]?.color ?? '#E2B24A';
  const name = getDisplayName(person);
  const claim = getPrimaryClaim(person);
  const years = formatPersonYears(person);
  const livingTag = person.status === 'ALIVE' ? '  •  Амьд (Зүрхний лугшилт)' : '';

  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = 14;

  // Name
  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillStyle = isHighlighted ? '#BAE6FD' : isSelected ? '#FDE68A' : '#F8FAFC';
  ctx.fillText(name.length > 26 ? `${name.slice(0, 25)}…` : name, canvas.width / 2, 46);

  // Subtle glowing hairline divider (not a card box!)
  const divGrad = ctx.createLinearGradient(150, 72, canvas.width - 150, 72);
  divGrad.addColorStop(0, 'rgba(255,255,255,0)');
  divGrad.addColorStop(0.5, isHighlighted ? 'rgba(56,189,248,0.55)' : `${eraColor}88`);
  divGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(150, 70, canvas.width - 300, 1.5);

  // Generation & years
  ctx.font = '500 21px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.fillText(`${person.generationIndex}-р үе  •  ${years}`, canvas.width / 2, 102);

  // Clan & status
  ctx.font = '500 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = person.status === 'ALIVE' ? 'rgba(110, 231, 183, 0.92)' : `${eraColor}DD`;
  const extra = person.claims.length > 1 ? ` • ${person.claims.length} хувилбар` : '';
  ctx.fillText(`${claim?.clanName ?? 'Боржигон'}${extra}${livingTag}`, canvas.width / 2, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Tier 3 (Max Zoom): Ultra-clear transparent card with very faint, barely noticeable glowing edge
function createClearGlassCardTexture(person: MasterPerson, isSelected: boolean, isHighlighted: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 580;
  canvas.height = 178;
  const ctx = canvas.getContext('2d')!;

  const eraColor = ERA_META[person.era]?.color ?? '#E2B24A';
  const name = getDisplayName(person);
  const claim = getPrimaryClaim(person);
  const years = formatPersonYears(person);
  const borderColor = isHighlighted ? '#38BDF8' : isSelected ? '#F8E3A3' : eraColor;

  // Very clear, barely tinted background so deep stars & filaments shine right behind it
  ctx.beginPath();
  ctx.roundRect(18, 18, canvas.width - 36, canvas.height - 36, 20);
  ctx.fillStyle = 'rgba(5, 9, 18, 0.16)';
  ctx.fill();

  // Soft, barely noticeable outer edge glow
  ctx.save();
  ctx.strokeStyle = isSelected || isHighlighted ? `${borderColor}66` : `${borderColor}2C`;
  ctx.lineWidth = isSelected || isHighlighted ? 1.8 : 1.1;
  ctx.shadowColor = borderColor;
  ctx.shadowBlur = isSelected || isHighlighted ? 14 : 9;
  ctx.stroke();
  ctx.restore();

  // Crisp subtle inner edge line
  ctx.beginPath();
  ctx.roundRect(18, 18, canvas.width - 36, canvas.height - 36, 20);
  ctx.strokeStyle = isSelected || isHighlighted ? `${borderColor}55` : 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Text content with delicate legibility shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 10;

  // Name
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 31px Inter, system-ui, sans-serif';
  ctx.fillText(name.length > 24 ? `${name.slice(0, 23)}…` : name, 42, 66);

  // Title if present
  if (claim?.title) {
    ctx.fillStyle = `${borderColor}CC`;
    ctx.font = '500 18px Inter, system-ui, sans-serif';
    const t = claim.title.length > 42 ? `${claim.title.slice(0, 41)}…` : claim.title;
    ctx.fillText(t, 42, 96);
  }

  // Era / Years line
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.font = '500 19px Inter, system-ui, sans-serif';
  ctx.fillText(`${person.generationIndex}-р үе  •  ${years}  •  ${claim?.clanName ?? 'Боржигон'}`, 42, 128);

  // Status indicator (living emerald heartbeat dot vs serene eternal ancestor)
  const isLiving = person.status === 'ALIVE';
  ctx.fillStyle = isLiving ? 'rgba(110, 231, 183, 0.92)' : 'rgba(148, 163, 184, 0.72)';
  ctx.font = '500 15px Inter, system-ui, sans-serif';
  const statusText = isLiving
    ? '● Амьд • Зүрхний лугшилт идэвхтэй'
    : person.isRootPublic
      ? '✦ Түүхэн өв • Мөнхийн од'
      : '· Өнгөрсөн • Тайван од';
  ctx.fillText(statusText, 42, 150);

  // Small minimal verification glyph
  if (person.isRootPublic || person.danVerifiedMock) {
    ctx.textAlign = 'right';
    ctx.fillStyle = person.isRootPublic ? 'rgba(248, 227, 163, 0.85)' : 'rgba(110, 231, 183, 0.9)';
    ctx.font = '600 16px Inter, system-ui, sans-serif';
    ctx.fillText(person.isRootPublic ? '✦' : '✓', canvas.width - 40, 62);
    ctx.textAlign = 'left';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Custom GLSL Shader for ultra-thin, living, pulsing electric filament wires!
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
    // Traveling electric plasma wave moving parent -> child along the filament
    float wave1 = fract(vProgress * 1.0 - uTime * uSpeed + uPhase);
    float pulse1 = exp(-pow((wave1 - 0.5) / 0.085, 2.0));

    // Secondary delicate shimmer flicker so the wire feels truly alive
    float wave2 = fract(vProgress * 2.0 - uTime * (uSpeed * 1.45) + uPhase * 2.3);
    float pulse2 = 0.55 * exp(-pow((wave2 - 0.5) / 0.06, 2.0));

    float breathe = 0.72 + 0.28 * sin(uTime * 1.9 + uPhase * 6.2831 + vProgress * 5.0);
    float intensity = clamp(pulse1 + pulse2, 0.0, 1.0);

    vec3 finalColor = mix(uColor, uPulseColor, intensity * 0.92);
    float alpha = uBaseOpacity * breathe + intensity * (uBaseOpacity * 2.4 + 0.14);

    // Gentle fade near exact endpoints so wires dissolve effortlessly into star halos
    float edgeFade = smoothstep(0.0, 0.06, vProgress) * smoothstep(1.0, 0.94, vProgress);
    gl_FragColor = vec4(finalColor, clamp(alpha * edgeFade, 0.0, 0.95));
  }
`;

export default function NeuralGraph3D({
  state,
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
  const positions = useMemo(() => computePositions(state), [state]);
  const positionsRef = useRef(positions);
  positionsRef.current = positions;

  const onSelectRef = useRef(onSelectPerson);
  onSelectRef.current = onSelectPerson;
  const onLodRef = useRef(onLodChange);
  onLodRef.current = onLodChange;

  const highlightPersonSet = useMemo(() => new Set(highlightPersonIds), [highlightPersonIds]);
  const highlightFactSet = useMemo(() => new Set(highlightFactIds), [highlightFactIds]);

  const flyToNode = (id: string, distance = 58) => {
    const p = positionsRef.current.get(id);
    if (!p) return;
    flyTargetRef.current = {
      lookAt: p.clone(),
      pos: new THREE.Vector3(p.x + distance * 0.35, p.y + distance * 0.16, p.z + distance),
    };
  };

  const resetCamera = () => {
    flyTargetRef.current = {
      lookAt: new THREE.Vector3(0, 6, 0),
      pos: new THREE.Vector3(64, 34, 295),
    };
  };

  const zoomBy = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = cam.position.clone().sub(ctrl.target);
    dir.multiplyScalar(factor);
    const len = Math.max(22, Math.min(620, dir.length()));
    dir.setLength(len);
    flyTargetRef.current = {
      lookAt: ctrl.target.clone(),
      pos: ctrl.target.clone().add(dir),
    };
  };

  useEffect(() => {
    if (focusRequest) {
      // Scale incoming tour/focus distances smoothly for the expanded starfield cosmos
      flyToNode(focusRequest.id, Math.max(46, (focusRequest.distance ?? 34) * 1.65));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.nonce, focusRequest?.id, focusRequest?.distance]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x03060f, 0.00145);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 1800);
    camera.position.set(64, 34, 295);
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
    controls.minDistance = 20;
    controls.maxDistance = 640;
    controls.target.set(0, 6, 0);
    controlsRef.current = controls;

    const cancelFly = () => {
      flyTargetRef.current = null;
    };
    controls.addEventListener('start', cancelFly);

    // ---- Deep Background Cosmic Starfield ----
    const starCount = 2400;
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
      const r = 240 + Math.random() * 640;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const col = palette[i % palette.length];
      const dim = 0.4 + Math.random() * 0.6;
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
      opacity: 0.72,
      depthWrite: false,
    });
    const bgStars = new THREE.Points(starGeo, starMat);
    scene.add(bgStars);

    // ---- Shared caches & cleanup ----
    const disposables: { dispose: () => void }[] = [];
    const starTexCache = new Map<string, THREE.CanvasTexture>();
    const pulseRingTexCache = new Map<string, THREE.CanvasTexture>();

    const getStarTex = (hex: string, isLiving: boolean) => {
      const key = `${hex}-${isLiving ? 'L' : 'D'}`;
      if (!starTexCache.has(key)) {
        starTexCache.set(key, createStarSpriteTexture(hex, isLiving));
      }
      return starTexCache.get(key)!;
    };

    const getPulseRingTex = (hex: string) => {
      if (!pulseRingTexCache.has(hex)) {
        pulseRingTexCache.set(hex, createPulseRingTexture(hex));
      }
      return pulseRingTexCache.get(hex)!;
    };

    // ---- Neurons: Pure Non-Physical Starlight Points + Living Heartbeat Rings ----
    const hitMeshes: THREE.Mesh[] = [];
    const hitGeo = new THREE.SphereGeometry(3.2, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(hitGeo, hitMat);

    interface StarEntry {
      star: THREE.Sprite;
      ring?: THREE.Sprite;
      baseScale: number;
      baseOpacity: number;
      isLiving: boolean;
      phase: number;
    }
    const starsList: StarEntry[] = [];

    interface LabelTierGroup {
      nameSprite: THREE.Sprite;
      detailSprite: THREE.Sprite;
      cardSprite: THREE.Sprite;
      isImportant: boolean;
      isSelected: boolean;
    }
    const labelGroups: LabelTierGroup[] = [];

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
      ].includes(p.uuid);
      const hasDispute = p.claims.length > 1;

      const eraHex = isHighlight
        ? '#38BDF8'
        : hasDispute
          ? '#FB7185'
          : isLiving
            ? '#34D399'
            : ERA_META[p.era]?.color ?? '#E2B24A';

      // Invisible raycast picker for smooth click/hover without physical appearance
      const picker = new THREE.Mesh(hitGeo, hitMat);
      picker.position.copy(pos);
      picker.userData = { person: p };
      scene.add(picker);
      hitMeshes.push(picker);

      // Pure additive Starlight Sprite (NO solid sphere!)
      const starMatNode = new THREE.SpriteMaterial({
        map: getStarTex(eraHex, isLiving),
        transparent: true,
        opacity: isSelected || isHighlight ? 1.0 : isIconic ? 0.94 : 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(starMatNode);
      const star = new THREE.Sprite(starMatNode);
      star.position.copy(pos);

      const baseScale = isSelected
        ? 15.5
        : isHighlight
          ? 13.5
          : isIconic
            ? 12.2
            : p.reignYears
              ? 10.2
              : isLiving
                ? 9.6
                : 7.4;

      star.scale.set(baseScale, baseScale, 1);
      scene.add(star);

      // Living person heartbeat expanding wave ring (ONLY for status === 'ALIVE'!)
      let ring: THREE.Sprite | undefined;
      if (isLiving) {
        const ringMat = new THREE.SpriteMaterial({
          map: getPulseRingTex('#6EE7B7'),
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        disposables.push(ringMat);
        ring = new THREE.Sprite(ringMat);
        ring.position.copy(pos);
        ring.scale.set(baseScale * 0.9, baseScale * 0.9, 1);
        scene.add(ring);
      }

      const phaseSeed = (p.uuid.charCodeAt(p.uuid.length - 1) % 13) * 0.27;
      starsList.push({
        star,
        ring,
        baseScale,
        baseOpacity: starMatNode.opacity,
        isLiving,
        phase: phaseSeed,
      });

      // ---- 3 Progressive Frameless -> Ultra-Clear Card Label Sprites ----
      const nameTex = createNameOnlyTexture(p, isSelected, isHighlight);
      const detailTex = createDetailTextTexture(p, isSelected, isHighlight);
      const cardTex = createClearGlassCardTexture(p, isSelected, isHighlight);
      disposables.push(nameTex, detailTex, cardTex);

      const nameMat = new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthWrite: false, depthTest: false });
      const detailMat = new THREE.SpriteMaterial({ map: detailTex, transparent: true, depthWrite: false, depthTest: false });
      const cardMat = new THREE.SpriteMaterial({ map: cardTex, transparent: true, depthWrite: false, depthTest: false });
      disposables.push(nameMat, detailMat, cardMat);

      const nameSprite = new THREE.Sprite(nameMat);
      nameSprite.position.set(pos.x, pos.y + 4.4, pos.z);
      nameSprite.scale.set(21, 4.0, 1);
      nameSprite.renderOrder = isSelected || isHighlight ? 22 : 10;
      nameSprite.visible = false;
      scene.add(nameSprite);

      const detailSprite = new THREE.Sprite(detailMat);
      detailSprite.position.set(pos.x, pos.y + 5.6, pos.z);
      detailSprite.scale.set(23, 6.4, 1);
      detailSprite.renderOrder = isSelected || isHighlight ? 23 : 11;
      detailSprite.visible = false;
      scene.add(detailSprite);

      const cardSprite = new THREE.Sprite(cardMat);
      cardSprite.position.set(pos.x, pos.y + 6.4, pos.z);
      cardSprite.scale.set(24.5, 7.5, 1);
      cardSprite.renderOrder = isSelected || isHighlight ? 25 : 12;
      cardSprite.visible = false;
      scene.add(cardSprite);

      labelGroups.push({
        nameSprite,
        detailSprite,
        cardSprite,
        isImportant: isSelected || isHighlight || isIconic || hasDispute || isLiving,
        isSelected: isSelected || isHighlight,
      });
    }

    // ---- Ultra-Thin Living Electric Synapse Wires (Custom GLSL ShaderMaterial) ----
    const electricUniformsList: { uTime: { value: number } }[] = [];
    const sparkMeshes: { mesh: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; t: number; speed: number }[] = [];
    const sparkGeo = new THREE.SphereGeometry(0.18, 6, 6);
    disposables.push(sparkGeo);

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
      const side = (i % 2 === 0 ? 1 : -1) * (3.2 + (i % 3) * 1.4);
      mid.x += side;
      mid.z += (i % 2 === 0 ? -1 : 1) * 3.0;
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
        uSpeed: { value: isHighlight ? 0.52 : isDisputed ? 0.36 : 0.22 + (i % 5) * 0.035 },
        uPhase: { value: (i * 0.173) % 1 },
        uBaseOpacity: { value: isHighlight ? 0.38 : isDisputed ? 0.22 : 0.11 }, // VERY thin & subtle!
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

      // Tiny traveling pinpoint electric spark along highlighted, disputed, or living arcs
      if (isHighlight || isDisputed || i % 2 === 0) {
        const sMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(pulseHex),
          transparent: true,
          opacity: isHighlight ? 0.92 : 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        disposables.push(sMat);
        const sMesh = new THREE.Mesh(sparkGeo, sMat);
        if (isHighlight) sMesh.scale.setScalar(1.8);
        else sMesh.scale.setScalar(0.85);
        scene.add(sMesh);
        sparkMeshes.push({
          mesh: sMesh,
          curve,
          t: Math.random(),
          speed: isHighlight ? 0.0085 : 0.003 + Math.random() * 0.0022,
        });
      }
    }

    // ---- Spouse links (ultra-faint whisper filaments) ----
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

    // ---- Raycasting (using invisible pickers) ----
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
      if (hit) onSelectRef.current(hit.uuid);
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

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      if (flyTargetRef.current) {
        camera.position.lerp(flyTargetRef.current.pos, 0.065);
        controls.target.lerp(flyTargetRef.current.lookAt, 0.075);
        if (camera.position.distanceTo(flyTargetRef.current.pos) < 1.2) {
          flyTargetRef.current = null;
        }
      }

      controls.update();

      // 4-Tier Zoom Reveal LOD:
      //   > 330        => STARS   (pure distant constellation, zero text)
      //   195..330     => NAMES   (frameless pointer names ONLY — no box!)
      //   95..195      => DETAILS (frameless name + years + clan — still no box!)
      //   <= 95        => CARDS   (ultra-clear transparent card with faint glowing edge!)
      const dist = camera.position.distanceTo(controls.target);
      const nextLod: LodMode =
        dist > 330 ? 'STARS' : dist > 195 ? 'NAMES' : dist > 95 ? 'DETAILS' : 'CARDS';
      if (nextLod !== currentLod) {
        currentLod = nextLod;
        setLod(nextLod);
        onLodRef.current?.(nextLod);
      }

      for (const grp of labelGroups) {
        if (nextLod === 'STARS') {
          grp.nameSprite.visible = grp.isSelected;
          grp.detailSprite.visible = false;
          grp.cardSprite.visible = false;
        } else if (nextLod === 'NAMES') {
          grp.nameSprite.visible = grp.isImportant || dist < 260;
          grp.detailSprite.visible = false;
          grp.cardSprite.visible = false;
        } else if (nextLod === 'DETAILS') {
          grp.nameSprite.visible = false;
          grp.detailSprite.visible = true;
          grp.cardSprite.visible = false;
        } else {
          grp.nameSprite.visible = false;
          grp.detailSprite.visible = false;
          grp.cardSprite.visible = true;
        }
      }

      // Living heartbeat pulse vs COMPLETELY STILL deceased/historical stars!
      for (const s of starsList) {
        if (s.isLiving) {
          const beat = heartbeatWave(elapsed, s.phase);
          const scaleMult = 1 + beat * 0.48;
          s.star.scale.set(s.baseScale * scaleMult, s.baseScale * scaleMult, 1);
          s.star.material.opacity = Math.min(1, s.baseOpacity * (0.76 + beat * 0.45));

          if (s.ring) {
            const period = 1.35;
            const u = ((elapsed + s.phase) % period) / period;
            const ringScale = s.baseScale * (0.55 + u * 2.1);
            s.ring.scale.set(ringScale, ringScale, 1);
            s.ring.material.opacity = Math.max(0, (1 - u) * (0.52 * beat + 0.14 * (1 - u)));
          }
        }
        // Deceased / Historical stars intentionally DO NOT pulse — serene timeless starlight!
      }

      // Living electric current flowing along filaments
      for (const u of electricUniformsList) {
        u.uTime.value = elapsed;
      }

      for (const sp of sparkMeshes) {
        sp.t = (sp.t + sp.speed) % 1;
        sp.curve.getPoint(sp.t, sp.mesh.position);
      }

      bgStars.rotation.y = elapsed * 0.004;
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
      starTexCache.forEach((t) => t.dispose());
      pulseRingTexCache.forEach((t) => t.dispose());
      disposables.forEach((d) => d.dispose());
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [state, selectedId, positions, highlightPersonSet, highlightFactSet]);

  const lodMeta = LOD_LABEL[lod];

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {/* Subtle Hover Tooltip */}
      {hoverInfo && (
        <div
          className="pointer-events-none fixed z-30 max-w-xs rounded-xl border border-white/10 bg-[#050914]/75 px-3 py-2 shadow-2xl backdrop-blur-md"
          style={{ left: hoverInfo.x + 16, top: hoverInfo.y + 16 }}
        >
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${hoverInfo.person.status === 'ALIVE' ? 'animate-soft-pulse bg-emerald-400' : ''}`}
              style={hoverInfo.person.status === 'ALIVE' ? undefined : { backgroundColor: ERA_META[hoverInfo.person.era]?.color }}
            />
            <span className="text-xs font-semibold text-white">{getDisplayName(hoverInfo.person)}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-300">
            {hoverInfo.person.generationIndex}-р үе • {formatPersonYears(hoverInfo.person)}
            {hoverInfo.person.status === 'ALIVE' ? ' • Амьд' : ''}
          </p>
        </div>
      )}

      {/* Bottom Floating Quick Camera Presets (hidden during guided tour) */}
      {!tourActive && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 items-center justify-center gap-1 rounded-2xl glass-panel px-2 py-1.5 sm:flex">
          {[
            { id: 'borte-chino', label: 'Бөртэ Чоно', dist: 62 },
            { id: 'chinggis', label: 'Чингис хаан', dist: 68 },
            { id: 'kublai', label: 'Хубилай', dist: 66 },
            { id: 'dayan-khan', label: 'Даян хаан', dist: 68 },
            { id: 'ligden-khan', label: 'Лигдэн хаан', dist: 64 },
            { id: 'demo-temuulen-1988', label: 'Миний салаа (Амьд)', dist: 64 },
          ].map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                onSelectPerson(preset.id);
                flyToNode(preset.id, preset.dist);
              }}
              className={`pointer-events-auto rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                selectedId === preset.id
                  ? 'bg-altan-500/25 text-altan-300 ring-1 ring-altan-400/45'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          ))}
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
            onClick={() => zoomBy(0.68)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            title="Холдуулах"
            onClick={() => zoomBy(1.45)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            title="Сонгосон од руу ойртох"
            onClick={() => (selectedId ? flyToNode(selectedId, 62) : resetCamera())}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            title="Бүх одон сүлжээг харах"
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
        Томруулах тутам нэр → дэлгэрэнгүй → тунгалаг карт гарна • Амьд хүн зүрх шиг лугшина
      </div>
    </div>
  );
}
