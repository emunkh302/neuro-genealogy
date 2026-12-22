import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ERA_META, type GenealogyGraphState, type MasterPerson } from '../types/genealogy';
import { getDisplayName, getPrimaryClaim } from '../lib/graphEngine';
import { Compass, Focus, Layers, Minus, Plus, RotateCcw } from 'lucide-react';

export type LodMode = 'MACRO' | 'MESO' | 'MICRO';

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
  MACRO: {
    title: 'MACRO',
    subtitle: 'Овгийн мананцар',
    color: 'text-purple-300 border-purple-400/30 bg-purple-500/10',
  },
  MESO: {
    title: 'MESO',
    subtitle: 'Нейрон салаа ба холбоос',
    color: 'text-sky-300 border-sky-400/30 bg-sky-500/10',
  },
  MICRO: {
    title: 'MICRO',
    subtitle: 'Нарийвчилсан карт',
    color: 'text-altan-300 border-altan-400/40 bg-altan-500/10',
  },
};

// Compute deterministic, visually legible 3D coordinates for every person in the graph
function computePositions(state: GenealogyGraphState): Map<string, THREE.Vector3> {
  const pos = new Map<string, THREE.Vector3>();
  const genSpacingY = 3.1;
  const maxGen = Math.max(52, ...state.persons.map((p) => p.generationIndex));
  const midGen = maxGen / 2;

  // Group nodes without explicit lane hints by generation to avoid overlaps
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
    // Gentle celestial helix curve along main Golden Lineage spine
    const t = p.generationIndex * 0.14;
    const spineX = Math.sin(t) * 6.5;
    const spineZ = Math.cos(t) * 5.2;

    let offsetX = (p.laneX ?? 0) * 3.8;
    let offsetZ = (p.laneZ ?? 0) * 3.8;

    if (p.laneX === undefined && p.laneZ === undefined) {
      const siblings = autoByGen.get(p.generationIndex) ?? [p];
      const idx = siblings.indexOf(p);
      const count = siblings.length;
      if (count > 1) {
        offsetX = (idx - (count - 1) / 2) * 8.5;
        offsetZ = ((idx % 2) * 2 - 1) * 2.5;
      }
    }

    pos.set(p.uuid, new THREE.Vector3(spineX + offsetX, y, spineZ + offsetZ));
  }

  return pos;
}

// High-DPI canvas texture for floating Mongolian label cards in 3D space
function createNodeCardTexture(person: MasterPerson, isSelected: boolean, isHighlighted: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;

  const eraColor = ERA_META[person.era]?.color ?? '#E2B24A';
  const name = getDisplayName(person);
  const claim = getPrimaryClaim(person);
  const years = person.reignYears
    ? `Хаанчлал: ${person.reignYears}`
    : person.birthYearApprox
      ? person.deathYearApprox
        ? `${person.birthYearApprox}–${person.deathYearApprox}`
        : person.status === 'ALIVE'
          ? `${person.birthYearApprox}–одоо`
          : `~${person.birthYearApprox} он`
      : `${person.generationIndex}-р үе`;

  // Rounded dark glass card
  const r = 24;
  ctx.beginPath();
  ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, r);
  ctx.fillStyle = isHighlighted
    ? 'rgba(10, 32, 48, 0.94)'
    : isSelected
      ? 'rgba(38, 28, 12, 0.96)'
      : 'rgba(9, 14, 26, 0.86)';
  ctx.fill();

  ctx.lineWidth = isSelected || isHighlighted ? 4.5 : 2.2;
  ctx.strokeStyle = isHighlighted ? '#38BDF8' : isSelected ? '#F8E3A3' : `${eraColor}99`;
  ctx.stroke();

  // Left glowing accent pill
  ctx.beginPath();
  ctx.roundRect(24, 28, 8, canvas.height - 56, 4);
  ctx.fillStyle = isHighlighted ? '#38BDF8' : eraColor;
  ctx.fill();

  // Name
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 34px Inter, system-ui, sans-serif';
  const truncatedName = name.length > 22 ? `${name.slice(0, 21)}…` : name;
  ctx.fillText(truncatedName, 50, 66);

  // Era / Years subtitle
  ctx.fillStyle = isSelected ? '#F8E3A3' : '#CBD5E1';
  ctx.font = '500 22px Inter, system-ui, sans-serif';
  ctx.fillText(`${person.generationIndex}-р үе  •  ${years}`, 50, 102);

  // Clan / Variant badge
  const extraVariants = person.claims.length > 1 ? ` (${person.claims.length} хувилбар)` : '';
  ctx.fillStyle = `${eraColor}`;
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.fillText(`${claim?.clanName ?? 'Боржигон'}${extraVariants}`, 50, 128);

  // Gold verification seal indicator on right
  if (person.isRootPublic || person.danVerifiedMock) {
    ctx.beginPath();
    ctx.arc(canvas.width - 52, 58, 17, 0, Math.PI * 2);
    ctx.fillStyle = person.isRootPublic ? 'rgba(226, 178, 74, 0.24)' : 'rgba(52, 211, 153, 0.24)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = person.isRootPublic ? '#F0CB72' : '#34D399';
    ctx.stroke();

    ctx.fillStyle = person.isRootPublic ? '#F8E3A3' : '#6EE7B7';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', canvas.width - 52, 65);
    ctx.textAlign = 'start';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createGlowSpriteTexture(hexColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.22, hexColor);
  grad.addColorStop(0.55, `${hexColor}44`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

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
  const [lod, setLod] = useState<LodMode>('MESO');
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

  // Smooth camera preset fly helper
  const flyToNode = (id: string, distance = 36) => {
    const p = positionsRef.current.get(id);
    if (!p) return;
    flyTargetRef.current = {
      lookAt: p.clone(),
      pos: new THREE.Vector3(p.x + distance * 0.45, p.y + distance * 0.22, p.z + distance),
    };
  };

  const resetCamera = () => {
    flyTargetRef.current = {
      lookAt: new THREE.Vector3(0, 4, 0),
      pos: new THREE.Vector3(38, 22, 165),
    };
  };

  const zoomBy = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = cam.position.clone().sub(ctrl.target);
    dir.multiplyScalar(factor);
    const len = Math.max(18, Math.min(340, dir.length()));
    dir.setLength(len);
    flyTargetRef.current = {
      lookAt: ctrl.target.clone(),
      pos: ctrl.target.clone().add(dir),
    };
  };

  useEffect(() => {
    if (focusRequest) {
      flyToNode(focusRequest.id, focusRequest.distance ?? 34);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.nonce, focusRequest?.id, focusRequest?.distance]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050810, 0.0028);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 1000);
    camera.position.set(36, 18, 178);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x050810, 1);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 16;
    controls.maxDistance = 360;
    controls.target.set(0, 4, 0);
    controlsRef.current = controls;

    // Cancel automatic fly when user drags manually
    const cancelFly = () => {
      flyTargetRef.current = null;
    };
    controls.addEventListener('start', cancelFly);

    // ---- Lighting ----
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.7));
    const goldLight = new THREE.PointLight(0xf0cb72, 1.8, 260);
    goldLight.position.set(20, 45, 50);
    scene.add(goldLight);
    const skyLight = new THREE.PointLight(0x38bdf8, 1.4, 260);
    skyLight.position.set(-40, -25, 45);
    scene.add(skyLight);

    // ---- Background Cosmic Starfield ----
    const starCount = 1100;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [new THREE.Color('#F8E3A3'), new THREE.Color('#93C5FD'), new THREE.Color('#E2E8F0'), new THREE.Color('#C4B5FD')];
    for (let i = 0; i < starCount; i++) {
      const r = 160 + Math.random() * 260;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const col = palette[i % palette.length];
      starColors[i * 3] = col.r;
      starColors[i * 3 + 1] = col.g;
      starColors[i * 3 + 2] = col.b;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // ---- Shared Glow Sprite Textures ----
    const glowTexCache = new Map<string, THREE.CanvasTexture>();
    const getGlowTex = (hex: string) => {
      if (!glowTexCache.has(hex)) {
        glowTexCache.set(hex, createGlowSpriteTexture(hex));
      }
      return glowTexCache.get(hex)!;
    };

    // ---- Nodes (Spheres + Glow Halos + Floating Label Sprites) ----
    const nodeMeshes: THREE.Mesh[] = [];
    const cardSprites: { sprite: THREE.Sprite; uuid: string; isImportant: boolean }[] = [];
    const haloSprites: { sprite: THREE.Sprite; baseScale: number; phase: number }[] = [];
    const disposables: { dispose: () => void }[] = [];

    const sphereGeo = new THREE.SphereGeometry(1, 24, 24);
    disposables.push(sphereGeo);

    for (const p of state.persons) {
      const pos = positions.get(p.uuid);
      if (!pos) continue;

      const isSelected = p.uuid === selectedId;
      const isHighlight = highlightPersonSet.has(p.uuid);
      const isIconic = ['borte-chino', 'gua-maral', 'chinggis', 'kublai', 'dayan-khan', 'ligden-khan', 'demo-dorj-1890', 'demo-temuulen-1988'].includes(p.uuid);
      const hasDispute = p.claims.length > 1;
      const eraHex = isHighlight
        ? '#38BDF8'
        : hasDispute
          ? '#FB7185'
          : ERA_META[p.era]?.color ?? '#E2B24A';

      const baseRadius = isSelected ? 2.1 : isIconic ? 1.75 : p.reignYears ? 1.45 : 1.05;
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(eraHex),
        emissive: new THREE.Color(eraHex),
        emissiveIntensity: isSelected || isHighlight ? 1.5 : isIconic ? 1.05 : 0.65,
        roughness: 0.2,
        metalness: 0.65,
      });
      disposables.push(mat);

      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(baseRadius);
      mesh.userData = { person: p };
      scene.add(mesh);
      nodeMeshes.push(mesh);

      // Bioluminescent Halo Sprite
      const haloMat = new THREE.SpriteMaterial({
        map: getGlowTex(eraHex),
        transparent: true,
        opacity: isSelected || isHighlight ? 0.92 : isIconic ? 0.72 : 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(haloMat);
      const halo = new THREE.Sprite(haloMat);
      halo.position.copy(pos);
      const haloScale = baseRadius * (isSelected || isHighlight ? 6.2 : 4.6);
      halo.scale.set(haloScale, haloScale, 1);
      scene.add(halo);
      haloSprites.push({ sprite: halo, baseScale: haloScale, phase: p.generationIndex * 0.6 });

      // Crisp 3D Label Card Sprite (visible on Meso for iconic / selected, Micro for all!)
      const cardTex = createNodeCardTexture(p, isSelected, isHighlight);
      disposables.push(cardTex);
      const cardMat = new THREE.SpriteMaterial({
        map: cardTex,
        transparent: true,
        depthWrite: false,
        depthTest: !(isSelected || isHighlight),
      });
      disposables.push(cardMat);
      const card = new THREE.Sprite(cardMat);
      card.position.set(pos.x, pos.y + baseRadius + 3.0, pos.z);
      card.scale.set(13.2, 3.8, 1);
      card.renderOrder = isSelected || isHighlight ? 20 : 5;
      scene.add(card);
      cardSprites.push({
        sprite: card,
        uuid: p.uuid,
        isImportant: isSelected || isHighlight || isIconic || hasDispute,
      });
    }

    // ---- Celestial Astrolabe Rings at Iconic Era Milestones ----
    const ringMilestones = [
      { id: 'borte-chino', radius: 13, color: '#A78BFA', opacity: 0.22 },
      { id: 'chinggis', radius: 22, color: '#E2B24A', opacity: 0.30 },
      { id: 'kublai', radius: 17, color: '#F59E0B', opacity: 0.22 },
      { id: 'dayan-khan', radius: 18, color: '#38BDF8', opacity: 0.25 },
      { id: 'ligden-khan', radius: 14, color: '#38BDF8', opacity: 0.20 },
    ];
    const eraRings: THREE.Mesh[] = [];
    for (const rm of ringMilestones) {
      const center = positions.get(rm.id);
      if (!center) continue;
      const ringGeo = new THREE.TorusGeometry(rm.radius, 0.085, 10, 96);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(rm.color),
        transparent: true,
        opacity: rm.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(ringGeo, ringMat);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(center.x, center.y, center.z);
      ring.rotation.x = Math.PI / 2.08;
      scene.add(ring);
      eraRings.push(ring);
    }

    // ---- Edges (Real-time Curved Glowing Synapse Tubes + Traveling Impulses) ----
    interface Impulse {
      mesh: THREE.Mesh;
      curve: THREE.QuadraticBezierCurve3;
      t: number;
      speed: number;
    }
    const impulses: Impulse[] = [];
    const impulseGeo = new THREE.SphereGeometry(0.32, 12, 12);
    const tubeMatsToPulse: { mat: THREE.MeshBasicMaterial; baseOpacity: number; phase: number }[] = [];
    disposables.push(impulseGeo);

    for (const f of state.facts) {
      if (f.status === 'ARCHIVED') continue;
      const a = positions.get(f.parentId);
      const b = positions.get(f.childId);
      if (!a || !b) continue;

      const isHighlight = highlightFactSet.has(f.factId);
      const isDisputed = f.status === 'DISPUTED';
      const isPending = f.status === 'CONSENSUS_PENDING' || f.status === 'PROPOSED';
      const isMainGolden = f.isLegallyLocked && !isHighlight && !isDisputed;

      const mid = a.clone().lerp(b, 0.5);
      mid.x += (a.x > b.x ? 1 : -1) * 1.15;
      mid.z += 1.25;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);

      const lineColor = isHighlight
        ? '#38BDF8'
        : isDisputed
          ? '#FB7185'
          : isPending
            ? '#F59E0B'
            : '#E2B24A';

      // Inner crisp glowing TubeGeometry filament
      const coreRadius = isHighlight ? 0.28 : isDisputed ? 0.20 : isMainGolden ? 0.14 : 0.10;
      const coreGeo = new THREE.TubeGeometry(curve, 20, coreRadius, 6, false);
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(lineColor),
        transparent: true,
        opacity: isHighlight ? 0.96 : isDisputed ? 0.85 : isMainGolden ? 0.58 : 0.40,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(coreGeo, coreMat);
      scene.add(new THREE.Mesh(coreGeo, coreMat));
      tubeMatsToPulse.push({
        mat: coreMat,
        baseOpacity: coreMat.opacity,
        phase: (a.y + b.y) * 0.08,
      });

      // Soft outer halo sheath for highlighted, disputed, and primary Golden Lineage arcs
      if (isHighlight || isDisputed || isMainGolden) {
        const sheathGeo = new THREE.TubeGeometry(curve, 16, coreRadius * 2.6, 6, false);
        const sheathMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(lineColor),
          transparent: true,
          opacity: isHighlight ? 0.28 : isDisputed ? 0.18 : 0.10,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        disposables.push(sheathGeo, sheathMat);
        scene.add(new THREE.Mesh(sheathGeo, sheathMat));
      }

      // Add glowing synapse pulse traveling along highlighted, disputed, or golden edges
      if (isHighlight || isDisputed || Math.random() < 0.55) {
        const pMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(isHighlight ? '#BAE6FD' : isDisputed ? '#FECDD3' : '#FEF3C7'),
          blending: THREE.AdditiveBlending,
        });
        disposables.push(pMat);
        const pMesh = new THREE.Mesh(impulseGeo, pMat);
        if (isHighlight) pMesh.scale.setScalar(1.9);
        else if (isDisputed) pMesh.scale.setScalar(1.3);
        scene.add(pMesh);
        impulses.push({
          mesh: pMesh,
          curve,
          t: Math.random(),
          speed: isHighlight ? 0.0095 : 0.0038 + Math.random() * 0.0025,
        });
      }
    }

    // ---- Spouse links (subtle double-tinted dotted arcs) ----
    for (const sp of state.spouses) {
      const a = positions.get(sp.personAId);
      const b = positions.get(sp.personBId);
      if (!a || !b) continue;
      const sGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
      const sMat = new THREE.LineDashedMaterial({
        color: 0xf472b6,
        dashSize: 0.9,
        gapSize: 0.65,
        transparent: true,
        opacity: 0.55,
      });
      disposables.push(sGeo, sMat);
      const line = new THREE.Line(sGeo, sMat);
      line.computeLineDistances();
      scene.add(line);
    }

    // ---- Raycasting (Hover & Click) ----
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitPerson = (clientX: number, clientY: number): MasterPerson | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeMeshes, false);
      if (hits.length > 0) {
        return hits[0].object.userData.person as MasterPerson;
      }
      return null;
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
      if (moved > 5) return; // Ignore drags
      const hit = getHitPerson(e.clientX, e.clientY);
      if (hit) {
        onSelectRef.current(hit.uuid);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ---- Resize Observer ----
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
    let currentLod: LodMode = 'MESO';
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Smooth camera fly-to
      if (flyTargetRef.current) {
        camera.position.lerp(flyTargetRef.current.pos, 0.065);
        controls.target.lerp(flyTargetRef.current.lookAt, 0.08);
        if (camera.position.distanceTo(flyTargetRef.current.pos) < 0.8) {
          flyTargetRef.current = null;
        }
      }

      controls.update();

      // Compute camera distance LOD
      const dist = camera.position.distanceTo(controls.target);
      const nextLod: LodMode = dist > 195 ? 'MACRO' : dist > 78 ? 'MESO' : 'MICRO';
      if (nextLod !== currentLod) {
        currentLod = nextLod;
        setLod(nextLod);
        onLodRef.current?.(nextLod);
      }

      // Apply LOD visibility smoothly
      for (const c of cardSprites) {
        const show = nextLod === 'MICRO' || (nextLod === 'MESO' && c.isImportant);
        c.sprite.visible = show;
      }

      // Gentle breathing glow on halos
      for (const h of haloSprites) {
        const s = h.baseScale * (1 + Math.sin(elapsed * 1.8 + h.phase) * 0.08);
        h.sprite.scale.set(s, s, 1);
      }

      // Subtle living pulse on glowing synapse tubes & astrolabe rings
      for (const tp of tubeMatsToPulse) {
        tp.mat.opacity = tp.baseOpacity * (0.86 + 0.14 * Math.sin(elapsed * 2.1 + tp.phase));
      }
      for (let i = 0; i < eraRings.length; i++) {
        eraRings[i].rotation.z = elapsed * (i % 2 === 0 ? 0.08 : -0.06);
      }

      // Move traveling synaptic impulses along links
      for (const imp of impulses) {
        imp.t = (imp.t + imp.speed) % 1;
        imp.curve.getPoint(imp.t, imp.mesh.position);
      }

      // Ultra-slow cosmic drift on starfield
      stars.rotation.y = elapsed * 0.006;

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
  }, [state, selectedId, positions, highlightPersonSet, highlightFactSet]);

  const lodMeta = LOD_LABEL[lod];

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* WebGL Canvas Container */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Hover Tooltip */}
      {hoverInfo && (
        <div
          className="pointer-events-none fixed z-30 max-w-xs rounded-xl border border-white/15 bg-[#090f1d]/92 px-3.5 py-2.5 shadow-2xl backdrop-blur-lg"
          style={{ left: hoverInfo.x + 16, top: hoverInfo.y + 16 }}
        >
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: ERA_META[hoverInfo.person.era]?.color }}
            />
            <span className="text-sm font-semibold text-white">{getDisplayName(hoverInfo.person)}</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-300">
            {hoverInfo.person.generationIndex}-р үе • {ERA_META[hoverInfo.person.era]?.label}
          </p>
          {hoverInfo.person.claims.length > 1 && (
            <p className="mt-1 text-[11px] font-medium text-rose-300">
              {hoverInfo.person.claims.length} хувилбарт овог бүртгэгдсэн
            </p>
          )}
        </div>
      )}

      {/* Bottom Floating Quick Camera Presets (hidden during guided tour) */}
      {!tourActive && (
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 items-center justify-center gap-1 rounded-2xl glass-panel px-2 py-1.5 sm:flex">
        {[
          { id: 'borte-chino', label: 'Бөртэ Чоно' },
          { id: 'chinggis', label: 'Чингис хаан' },
          { id: 'kublai', label: 'Хубилай' },
          { id: 'dayan-khan', label: 'Даян хаан' },
          { id: 'ligden-khan', label: 'Лигдэн хаан' },
          { id: 'demo-dorj-1890', label: 'Миний салаа' },
        ].map((preset) => (
          <button
            key={preset.id}
            onClick={() => {
              onSelectPerson(preset.id);
              flyToNode(preset.id, 34);
            }}
            className={`pointer-events-auto rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              selectedId === preset.id
                ? 'bg-altan-500/25 text-altan-300 ring-1 ring-altan-400/50'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
      )}

      {/* Bottom-Right LOD Badge & Camera Controls */}
      <div className="absolute bottom-5 right-5 z-20 flex flex-col items-end gap-2">
        <div className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-medium backdrop-blur-md ${lodMeta.color}`}>
          <Layers className="h-3.5 w-3.5" />
          <span className="font-mono font-semibold">{lodMeta.title}</span>
          <span className="hidden text-slate-300 sm:inline">• {lodMeta.subtitle}</span>
        </div>

        <div className="flex items-center gap-1 rounded-xl glass-panel p-1">
          <button
            title="Ойртуулах"
            onClick={() => zoomBy(0.72)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            title="Холдуулах"
            onClick={() => zoomBy(1.38)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            title="Сонгосон хүн рүү төвлөрүүлэх"
            onClick={() => (selectedId ? flyToNode(selectedId, 32) : resetCamera())}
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
      <div className="pointer-events-none absolute bottom-5 left-5 z-20 hidden items-center gap-2 rounded-xl bg-black/35 px-3 py-1.5 text-[11px] text-slate-400 backdrop-blur-md lg:flex">
        <Compass className="h-3.5 w-3.5 text-altan-400" />
        Чирж эргүүлэх • Scroll хийж томруулах • Зангилаа дарж шалгах
      </div>
    </div>
  );
}
