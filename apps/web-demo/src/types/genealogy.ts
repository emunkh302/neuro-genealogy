export type PersonStatus = 'ALIVE' | 'DECEASED' | 'HISTORICAL_HERITAGE';
export type Gender = 'MALE' | 'FEMALE';
export type AccessLevel = 1 | 2 | 3; // 1: Нийтийн, 2: Овгийн/Хамгаалалттай, 3: Хувийн
export type MainTab = 'ALTAN_URAG' | 'MANAI_UDAM' | 'MONGOL';

export type EraKey =
  | 'LEGENDARY'
  | 'PRE_IMPERIAL'
  | 'IMPERIAL'
  | 'YUAN'
  | 'NORTHERN_YUAN'
  | 'MODERN_BRANCH';

export type FactStatus =
  | 'PROPOSED'
  | 'CONSENSUS_PENDING'
  | 'ACTIVE'
  | 'DISPUTED'
  | 'LEGAL_REVIEW'
  | 'ACTIVE_LOCKED'
  | 'ARCHIVED';

export type EvidenceType =
  | 'STATE_ARCHIVE'
  | 'COURT_RULING'
  | 'DNA_REPORT'
  | 'PHOTO_EVIDENCE'
  | 'ORAL_TESTIMONY';

export interface ProfileClaim {
  claimId: string;
  branchId: string;
  branchLabel: string;
  fullName: string;
  title?: string;
  clanName: string;
  birthPlace?: string;
  note?: string;
  isPrimary?: boolean;
}

export interface EvidenceItem {
  evidenceId: string;
  type: EvidenceType;
  label: string;
  fileHash: string;
  confidenceWeight: number;
  issuedYear?: string;
  mockSource?: string;
}

export interface LegalResolution {
  resolutionId: string;
  courtJurisdiction: string;
  decreeNumber: string;
  verdictDate: string;
  sealSignature: string;
}

export interface PublicProfileInfo {
  isPublic: boolean;
  isFriend?: boolean;
  isSelf?: boolean;
  birthLocation: string; // e.g. 'Хэнтий аймаг, Өндөрхаан'
  province: string; // e.g. 'Хэнтий'
  school: string; // e.g. 'МУИС'
  occupation?: string;
  familyTreeSize?: number;
}

export interface MasterPerson {
  uuid: string;
  status: PersonStatus;
  gender: Gender;
  birthYearApprox?: number;
  deathYearApprox?: number;
  reignYears?: string;
  generationIndex: number; // Relative to Бөртэ Чоно = 1
  era: EraKey;
  isRootPublic: boolean;
  isLegendary?: boolean;
  accessLevel: AccessLevel;
  danVerifiedMock?: boolean;
  branchGroup: string; // 'golden_main', 'jochi', 'chagatai', 'ogedei', 'tolui', 'khalkha', 'user_demo', 'public_community'
  avatarUrl?: string; // Data URL or uploaded photo shown INSIDE the 3D neuron
  customColor?: string; // User-chosen star/sun & text color (e.g. '#F5C451')
  publicProfile?: PublicProfileInfo;
  summary?: string;
  claims: ProfileClaim[];
  evidence: EvidenceItem[];
  laneX?: number;
  laneZ?: number;
}

export interface ParentageFact {
  factId: string;
  parentId: string;
  childId: string;
  biological: boolean;
  status: FactStatus;
  isLegallyLocked: boolean;
  validFrom: string;
  validUntil?: string | null;
  evidence: EvidenceItem[];
  legalResolution?: LegalResolution;
  note?: string;
}

export interface SpouseEdge {
  edgeId: string;
  personAId: string;
  personBId: string;
  status: 'ACTIVE' | 'DIVORCED' | 'WIDOWED';
  marriageYear?: number;
  note?: string;
}

export interface BranchInfo {
  id: string;
  name: string;
  clanName: string;
  color: string;
  description: string;
}

export interface ConsensusBallot {
  id: string;
  voterName: string;
  branchId: string;
  degreeDistance: number;
  reputation: number;
  vote: 1 | -1;
  hasEvidenceVeto: boolean;
}

export interface ConsensusEvidence {
  id: string;
  kind: 'STATE_ARCHIVE_CERTIFIED' | 'CIVIL_ID_OR_DEATH_CERT' | 'HANDWRITTEN_OR_PHOTO';
  label: string;
}

export interface ConsensusCase {
  caseId: string;
  title: string;
  description: string;
  targetFactId?: string;
  targetPersonId: string;
  branchAId: string;
  branchAName: string;
  branchAEligible: number;
  branchBId: string;
  branchBName: string;
  branchBEligible: number;
  ballots: ConsensusBallot[];
  evidence: ConsensusEvidence[];
  resolvedStatus?: 'ACTIVE' | 'DISPUTED' | 'ACTIVE_LOCKED';
}

export interface AuditEntry {
  seqId: number;
  eventId: string;
  timestamp: string;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  prevHash: string;
  eventHash: string;
}

export interface GenealogyGraphState {
  persons: MasterPerson[];
  facts: ParentageFact[];
  spouses: SpouseEdge[];
  branches: BranchInfo[];
  consensusCase: ConsensusCase;
  auditLog: AuditEntry[];
}

export interface ProofOfLineageResult {
  deltaYears: number;
  kMin: number;
  kMax: number;
  generations: number;
  valid: boolean;
  message: string;
}

export interface ConsensusEvaluation {
  approved: boolean;
  nextStatus: 'ACTIVE' | 'DISPUTED' | 'CONSENSUS_PENDING';
  totalScore: number;
  voteScore: number;
  evidenceScore: number;
  quorumOverall: number;
  quorumA: number;
  quorumB: number;
  vetoRatio: number;
  vetoWithEvCount: number;
  reasons: string[];
}

export interface KinshipPathResult {
  found: boolean;
  commonAncestorId?: string;
  distA?: number;
  distB?: number;
  totalHops?: number;
  pathPersonIds: string[];
  pathFactIds: string[];
  riskLevel: 'NONE' | 'SAFE' | 'CAUTION' | 'HIGH';
  label: string;
  description: string;
}

export const ERA_META: Record<EraKey, { label: string; years: string; color: string }> = {
  LEGENDARY: { label: 'Домогт эртний үе', years: 'VIII–XI зуун', color: '#A78BFA' },
  PRE_IMPERIAL: { label: 'Хамаг Монгол', years: 'XI–XII зуун', color: '#C084FC' },
  IMPERIAL: { label: 'Их Монгол Улс', years: '1206–1271', color: '#E2B24A' },
  YUAN: { label: 'Их Юань Улс', years: '1271–1368', color: '#F59E0B' },
  NORTHERN_YUAN: { label: 'Умард Юань Улс', years: '1368–1634', color: '#38BDF8' },
  MODERN_BRANCH: { label: 'Орчин үе / Хэрэглэгчийн салаа', years: 'XX–XXI зуун', color: '#34D399' },
};

export const STATUS_LABEL: Record<FactStatus, string> = {
  PROPOSED: 'Санал болгосон',
  CONSENSUS_PENDING: 'Санал хурааж буй',
  ACTIVE: 'Баталгаажсан',
  DISPUTED: 'Маргаантай',
  LEGAL_REVIEW: 'Шүүхийн хяналтад',
  ACTIVE_LOCKED: 'Шүүхээр түгжсэн',
  ARCHIVED: 'Архивлагдсан',
};

export const EVIDENCE_TYPE_LABEL: Record<EvidenceType, string> = {
  STATE_ARCHIVE: 'Төрийн архивын лавлагаа',
  COURT_RULING: 'Шүүхийн тогтоол',
  DNA_REPORT: 'ДНХ шинжилгээ',
  PHOTO_EVIDENCE: 'Гэрэл зураг / Эх бичмэл',
  ORAL_TESTIMONY: 'Аман түүх / Ахмадын үг',
};
