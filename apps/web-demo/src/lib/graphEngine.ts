import type {
  AuditEntry,
  ConsensusBallot,
  ConsensusCase,
  ConsensusEvaluation,
  GenealogyGraphState,
  KinshipPathResult,
  MasterPerson,
  ParentageFact,
  ProofOfLineageResult,
} from '../types/genealogy';

const STORAGE_KEY = 'neuro-genealogy-mn-demo-v1';

export const EVIDENCE_POINTS = {
  STATE_ARCHIVE_CERTIFIED: 5.0,
  CIVIL_ID_OR_DEATH_CERT: 3.0,
  HANDWRITTEN_OR_PHOTO: 1.5,
} as const;

export function getPrimaryClaim(person: MasterPerson) {
  return person.claims.find((c) => c.isPrimary) ?? person.claims[0];
}

export function getDisplayName(person: MasterPerson): string {
  return getPrimaryClaim(person)?.fullName ?? 'Нэргүй';
}

export function getClanLabel(person: MasterPerson): string {
  const unique = Array.from(new Set(person.claims.map((c) => c.clanName).filter(Boolean)));
  return unique.join(' / ');
}

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

// Deterministic non-crypto SHA-like hex string for demo WORM chain (synchronous for UI)
export function chainHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const part3 = ((h1 ^ h2) >>> 0).toString(16).padStart(8, '0');
  const part4 = (Math.imul(h1, 31) >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}${part3}${part4}`;
}

export function appendAudit(
  prevLog: AuditEntry[],
  actor: string,
  action: string,
  targetType: string,
  targetId: string,
  detail: string
): AuditEntry[] {
  const prevHash = prevLog.length > 0 ? prevLog[0].eventHash : '00000000000000000000000000000000';
  const seqId = prevLog.length + 1;
  const timestamp = new Date().toISOString();
  const payload = `${seqId}|${timestamp}|${actor}|${action}|${targetType}|${targetId}|${detail}|${prevHash}`;
  const entry: AuditEntry = {
    seqId,
    eventId: makeId('evt'),
    timestamp,
    actor,
    action,
    targetType,
    targetId,
    detail,
    prevHash,
    eventHash: chainHash(payload),
  };
  return [entry, ...prevLog];
}

// ---- Section III.1: Proof of Lineage ----
export function validateProofOfLineage(
  currentYear: number,
  historicalYear: number,
  generations: number
): ProofOfLineageResult {
  if (currentYear <= historicalYear) {
    return {
      deltaYears: 0,
      kMin: 0,
      kMax: 0,
      generations,
      valid: false,
      message: 'Одоогийн он нь түүхэн өвгийн оноос хойш байх ёстой.',
    };
  }
  const safeGen = Math.max(1, Math.round(generations));
  const deltaYears = currentYear - historicalYear;
  const kMin = Math.floor(deltaYears / 35);
  const kMax = Math.ceil(deltaYears / 22);
  const valid = safeGen >= kMin && safeGen <= kMax;

  let message: string;
  if (safeGen < kMin) {
    message = `Боломжит үеийн доод хязгаараас бага байна (${safeGen} < ${kMin}). Биологийн цаг хугацаанд таарахгүй.`;
  } else if (safeGen > kMax) {
    message = `Боломжит үеийн дээд хязгаараас хэтэрсэн байна (${safeGen} > ${kMax}). Завсрын холбоосыг шалгана уу.`;
  } else {
    message = `Зөвшөөрөгдөх завсарт багтаж байна (${kMin} ≤ ${safeGen} ≤ ${kMax}). Шалгуурыг давсан.`;
  }

  return { deltaYears, kMin, kMax, generations: safeGen, valid, message };
}

// ---- Section III.2: Weighted Consensus Engine ----
export function degreeWeight(degree: number): number {
  return 1 / Math.pow(2, Math.max(1, degree) - 1);
}

export function evaluateConsensus(
  consensusCase: ConsensusCase,
  threshold = 15.0,
  minQuorum = 0.65,
  maxVetoRatio = 0.3,
  minVoters = 2
): ConsensusEvaluation {
  let voteScore = 0;
  let vetoWithEvCount = 0;
  let countA = 0;
  let countB = 0;

  for (const b of consensusCase.ballots) {
    voteScore += degreeWeight(b.degreeDistance) * b.reputation * b.vote;
    if (b.vote === -1 && b.hasEvidenceVeto) vetoWithEvCount += 1;
    if (b.branchId === consensusCase.branchAId) countA += 1;
    if (b.branchId === consensusCase.branchBId) countB += 1;
  }

  const evidenceScore = consensusCase.evidence.reduce(
    (sum, ev) => sum + (EVIDENCE_POINTS[ev.kind] ?? 0),
    0
  );

  const totalScore = voteScore + evidenceScore;
  const totalVotes = consensusCase.ballots.length;
  const totalEligible = consensusCase.branchAEligible + consensusCase.branchBEligible;
  const quorumOverall = totalEligible > 0 ? totalVotes / totalEligible : 0;
  const quorumA = consensusCase.branchAEligible > 0 ? countA / consensusCase.branchAEligible : 0;
  const quorumB = consensusCase.branchBEligible > 0 ? countB / consensusCase.branchBEligible : 0;
  const vetoRatio = totalVotes > 0 ? vetoWithEvCount / totalVotes : 0;

  const reasons: string[] = [];
  if (totalVotes < minVoters) reasons.push(`Хамгийн багадаа ${minVoters} хүний санал шаардлагатай.`);
  if (quorumOverall < minQuorum) reasons.push(`Нийт кворум ${(quorumOverall * 100).toFixed(0)}% < 65%.`);
  if (consensusCase.branchAEligible > 0 && quorumA < minQuorum) {
    reasons.push(`${consensusCase.branchAName}-ын кворум ${(quorumA * 100).toFixed(0)}% < 65%.`);
  }
  if (consensusCase.branchBEligible > 0 && quorumB < minQuorum) {
    reasons.push(`${consensusCase.branchBName}-ын кворум ${(quorumB * 100).toFixed(0)}% < 65%.`);
  }
  if (totalScore < threshold) reasons.push(`Итгэлцлийн оноо ${totalScore.toFixed(1)} < ${threshold.toFixed(1)}.`);
  if (vetoRatio > maxVetoRatio) reasons.push(`Баримттай хориг ${(vetoRatio * 100).toFixed(0)}% > 30%.`);

  let nextStatus: ConsensusEvaluation['nextStatus'];
  if (vetoRatio > maxVetoRatio) {
    nextStatus = 'DISPUTED';
  } else if (reasons.length === 0) {
    nextStatus = 'ACTIVE';
  } else {
    nextStatus = 'CONSENSUS_PENDING';
  }

  return {
    approved: reasons.length === 0,
    nextStatus,
    totalScore,
    voteScore,
    evidenceScore,
    quorumOverall,
    quorumA,
    quorumB,
    vetoRatio,
    vetoWithEvCount,
    reasons,
  };
}

// ---- DAG Cycle Detection ----
export function wouldCreateCycle(
  facts: ParentageFact[],
  parentId: string,
  childId: string
): boolean {
  if (parentId === childId) return true;
  const activeFacts = facts.filter((f) => f.status !== 'ARCHIVED');
  const childrenMap = new Map<string, string[]>();
  for (const f of activeFacts) {
    const list = childrenMap.get(f.parentId) ?? [];
    list.push(f.childId);
    childrenMap.set(f.parentId, list);
  }
  // If parentId is reachable from childId, adding parentId -> childId creates a cycle
  const visited = new Set<string>();
  const stack = [childId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === parentId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of childrenMap.get(curr) ?? []) {
      if (!visited.has(next)) stack.push(next);
    }
  }
  return false;
}

// ---- Shortest Path / 9-Generation Consanguinity Safety Check ----
export function findKinshipPath(
  state: GenealogyGraphState,
  personAId: string,
  personBId: string,
  maxGen = 9
): KinshipPathResult {
  if (!personAId || !personBId || personAId === personBId) {
    return {
      found: false,
      pathPersonIds: [],
      pathFactIds: [],
      riskLevel: 'NONE',
      label: 'Хоёр өөр хүн сонгоно уу',
      description: 'Цус ойртолтын шалгалт хийхэд хоёр өөр зангилаа шаардлагатай.',
    };
  }

  const parentsMap = new Map<string, { parentId: string; factId: string }[]>();
  for (const f of state.facts) {
    if (f.status === 'ARCHIVED') continue;
    const list = parentsMap.get(f.childId) ?? [];
    list.push({ parentId: f.parentId, factId: f.factId });
    parentsMap.set(f.childId, list);
  }

  function bfsAncestors(startId: string, limit: number) {
    const dist = new Map<string, number>([[startId, 0]]);
    const prev = new Map<string, { childId: string; factId: string }>();
    const queue: string[] = [startId];
    while (queue.length > 0) {
      const node = queue.shift()!;
      const d = dist.get(node)!;
      if (d >= limit) continue;
      for (const edge of parentsMap.get(node) ?? []) {
        if (!dist.has(edge.parentId)) {
          dist.set(edge.parentId, d + 1);
          prev.set(edge.parentId, { childId: node, factId: edge.factId });
          queue.push(edge.parentId);
        }
      }
    }
    return { dist, prev };
  }

  // First check within 9 generations, fallback to full depth (up to 60) for historical path discovery!
  const aDeep = bfsAncestors(personAId, 60);
  const bDeep = bfsAncestors(personBId, 60);

  let bestAncestor: string | undefined;
  let bestSum = Infinity;
  for (const [ancId, dA] of aDeep.dist.entries()) {
    const dB = bDeep.dist.get(ancId);
    if (dB !== undefined && dA + dB < bestSum) {
      bestSum = dA + dB;
      bestAncestor = ancId;
    }
  }

  if (!bestAncestor) {
    return {
      found: false,
      pathPersonIds: [],
      pathFactIds: [],
      riskLevel: 'SAFE',
      label: 'Нийтлэг өвөг олдсонгүй',
      description: 'Одоогийн бүртгэгдсэн граф дээр хоёр хүний хооронд цусан холбоо илрээгүй байна.',
    };
  }

  const distA = aDeep.dist.get(bestAncestor)!;
  const distB = bDeep.dist.get(bestAncestor)!;
  const maxBranchDist = Math.max(distA, distB);

  // Reconstruct path A -> LCA -> B
  const pathA: string[] = [];
  const factsA: string[] = [];
  let cursor = bestAncestor;
  while (cursor !== personAId) {
    pathA.push(cursor);
    const step = aDeep.prev.get(cursor)!;
    factsA.push(step.factId);
    cursor = step.childId;
  }
  pathA.push(personAId);
  pathA.reverse();

  const pathB: string[] = [];
  const factsB: string[] = [];
  cursor = bestAncestor;
  while (cursor !== personBId) {
    const step = bDeep.prev.get(cursor)!;
    factsB.push(step.factId);
    cursor = step.childId;
    pathB.push(cursor);
  }

  const personName = (id: string) => {
    const p = state.persons.find((x) => x.uuid === id);
    return p ? getDisplayName(p) : id;
  };

  if (maxBranchDist <= 5) {
    return {
      found: true,
      commonAncestorId: bestAncestor,
      distA,
      distB,
      totalHops: distA + distB,
      pathPersonIds: [...pathA, ...pathB],
      pathFactIds: [...factsA, ...factsB],
      riskLevel: 'HIGH',
      label: 'Өндөр эрсдэл — Ойрын цусан төрөл',
      description: `«${personName(bestAncestor)}» дээр ${distA} / ${distB} үеийн дотор огтлолцож байна (9 үеийн хязгаарт маш ойр).`,
    };
  }

  if (maxBranchDist <= maxGen) {
    return {
      found: true,
      commonAncestorId: bestAncestor,
      distA,
      distB,
      totalHops: distA + distB,
      pathPersonIds: [...pathA, ...pathB],
      pathFactIds: [...factsA, ...factsB],
      riskLevel: 'CAUTION',
      label: 'Анхааруулга — 9 үеийн дотор холбоотой',
      description: `«${personName(bestAncestor)}» дээр ${distA} / ${distB} үеийн дотор нэгдэж байна. 9 үеэс дотогш ургийн холбоо илэрлээ.`,
    };
  }

  return {
    found: true,
    commonAncestorId: bestAncestor,
    distA,
    distB,
    totalHops: distA + distB,
    pathPersonIds: [...pathA, ...pathB],
    pathFactIds: [...factsA, ...factsB],
    riskLevel: 'SAFE',
    label: 'Аюулгүй — 9 үеэс хол түүхэн холбоос',
    description: `Нийтлэг өвөг «${personName(bestAncestor)}» хүртэл ${distA} / ${distB} үеийн зайтай. Цус ойртолтын эрсдэлгүй.`,
  };
}

// ---- Count generations from nearest ancestor roots ----
export function getDirectRelations(state: GenealogyGraphState, personId: string) {
  const personMap = new Map(state.persons.map((p) => [p.uuid, p]));
  const activeFacts = state.facts.filter((f) => f.status !== 'ARCHIVED');

  const parentFacts = activeFacts.filter((f) => f.childId === personId);
  const childFacts = activeFacts.filter((f) => f.parentId === personId);

  const parents = parentFacts
    .map((f) => ({ person: personMap.get(f.parentId), fact: f }))
    .filter((x): x is { person: MasterPerson; fact: ParentageFact } => Boolean(x.person));

  const children = childFacts
    .map((f) => ({ person: personMap.get(f.childId), fact: f }))
    .filter((x): x is { person: MasterPerson; fact: ParentageFact } => Boolean(x.person));

  const spouses = state.spouses
    .filter((s) => s.personAId === personId || s.personBId === personId)
    .map((s) => {
      const otherId = s.personAId === personId ? s.personBId : s.personAId;
      return { person: personMap.get(otherId), edge: s };
    })
    .filter((x) => Boolean(x.person)) as {
    person: MasterPerson;
    edge: (typeof state.spouses)[number];
  }[];

  return { parents, children, spouses };
}

// ---- Local Persistence ----
export function loadGraphState(fallback: GenealogyGraphState): GenealogyGraphState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as GenealogyGraphState;
    if (!Array.isArray(parsed.persons) || !Array.isArray(parsed.facts)) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveGraphState(state: GenealogyGraphState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}

export function clearGraphState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
