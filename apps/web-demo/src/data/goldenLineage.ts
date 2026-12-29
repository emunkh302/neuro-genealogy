import type {
  BranchInfo,
  ConsensusCase,
  EraKey,
  EvidenceItem,
  GenealogyGraphState,
  MasterPerson,
  ParentageFact,
  SpouseEdge,
} from '../types/genealogy';
import { appendAudit, chainHash } from '../lib/graphEngine';
import { generatePortraitDataUrl } from '../lib/avatars';

const SH_EVIDENCE: EvidenceItem = {
  evidenceId: 'ev-secret-history',
  type: 'STATE_ARCHIVE',
  label: '«Монголын нууц товчоо» (1240 он)',
  fileHash: chainHash('mongoliin-nuuts-tovchoo-1240'),
  confidenceWeight: 0.94,
  issuedYear: '1240',
  mockSource: 'Үндэсний түүхэн сурвалжийн сан (Жишээ)',
};

const ALTAN_TOVCH_EV: EvidenceItem = {
  evidenceId: 'ev-altan-tovch',
  type: 'STATE_ARCHIVE',
  label: '«Алтан товч» / «Эрдэнийн товч»',
  fileHash: chainHash('altan-tovch-erdiyn-tovch'),
  confidenceWeight: 0.9,
  issuedYear: 'XVII зуун',
  mockSource: 'Түүхэн гар бичмэлийн сан (Жишээ)',
};

const YUAN_SHI_EV: EvidenceItem = {
  evidenceId: 'ev-yuan-shi',
  type: 'STATE_ARCHIVE',
  label: 'Юань улсын судар / Судрын чуулган',
  fileHash: chainHash('yuan-shi-jami-al-tawarikh'),
  confidenceWeight: 0.92,
  issuedYear: 'XIV зуун',
  mockSource: 'Олон улсын түүхэн архив (Жишээ)',
};

const ARCHIVE_1925_EV: EvidenceItem = {
  evidenceId: 'ev-archive-1925',
  type: 'STATE_ARCHIVE',
  label: '1925 оны хүн ам, мал тооллогын баримт (Жишээ)',
  fileHash: chainHash('national-archive-1925-demo'),
  confidenceWeight: 0.95,
  issuedYear: '1925',
  mockSource: 'Үндэсний төв архив (Жишээ холболт)',
};

export const INITIAL_BRANCHES: BranchInfo[] = [
  {
    id: 'branch-golden',
    name: 'Алтан ураг (Гол шугам)',
    clanName: 'Боржигон',
    color: '#E2B24A',
    description: 'Бөртэ Чоно, Гуа Маралаас Чингис хаан, Хубилай, Батмөнх Даян хаан, Лигдэн хаан хүртэлх гол шугам.',
  },
  {
    id: 'branch-side-khans',
    name: 'Ах дүү ба Их хөвгүүдийн салаа',
    clanName: 'Боржигон',
    color: '#38BDF8',
    description: 'Хасар, Зүчи, Цагадай, Өгэдэй, Алтан хан, Гэрсэнз Жалайр хунтайжийн салаа.',
  },
  {
    id: 'branch-bat',
    name: 'Батын салбар (Жишээ)',
    clanName: 'Боржигон',
    color: '#34D399',
    description: '1925 оны архивын лавлагаанд тулгуурласан жишээ орчин үеийн ургийн салаа.',
  },
  {
    id: 'branch-saraa',
    name: 'Сараагийн салбар (Жишээ маргаан)',
    clanName: 'Сартуул',
    color: '#FB7185',
    description: 'Нэг өвөг дээр өөр овог бүртгүүлж, маргааныг устгалгүй хадгалах жишээ салбар.',
  },
];

interface SeedNodeSpec {
  uuid: string;
  name: string;
  title?: string;
  clan?: string;
  gender: 'MALE' | 'FEMALE';
  gen: number;
  era: EraKey;
  birth?: number;
  death?: number;
  reign?: string;
  legendary?: boolean;
  branchGroup: string;
  summary: string;
  laneX?: number;
  laneZ?: number;
  ev?: EvidenceItem[];
  publicProfile?: MasterPerson['publicProfile'];
}

function makePerson(s: SeedNodeSpec): MasterPerson {
  const isRoyal =
    Boolean(s.reign) ||
    ['borte-chino', 'gua-maral', 'alun-goa', 'borte-ujin', 'hoelun', 'mandukhai', 'yesugei', 'tolui', 'jochi', 'chagatai', 'khasar', 'gersenz', 'altan-khan'].includes(s.uuid);

  return {
    uuid: s.uuid,
    status: s.era === 'MODERN_BRANCH' && (s.birth ?? 0) >= 1950 ? 'ALIVE' : 'HISTORICAL_HERITAGE',
    gender: s.gender,
    birthYearApprox: s.birth,
    deathYearApprox: s.death,
    reignYears: s.reign,
    generationIndex: s.gen,
    era: s.era,
    isRootPublic: s.era !== 'MODERN_BRANCH',
    isLegendary: s.legendary,
    accessLevel: s.publicProfile?.isPublic ? 1 : s.era === 'MODERN_BRANCH' ? 2 : 1,
    danVerifiedMock: s.era === 'MODERN_BRANCH' && (s.birth ?? 0) >= 1970,
    branchGroup: s.branchGroup,
    avatarUrl: generatePortraitDataUrl(s.uuid, s.name, s.gender, s.era, isRoyal),
    publicProfile: s.publicProfile,
    summary: s.summary,
    laneX: s.laneX ?? 0,
    laneZ: s.laneZ ?? 0,
    claims: [
      {
        claimId: `cl-${s.uuid}`,
        branchId: s.era === 'MODERN_BRANCH' ? 'branch-bat' : 'branch-golden',
        branchLabel: s.era === 'MODERN_BRANCH' ? 'Батын салбар' : 'Алтан ураг (Гол шугам)',
        fullName: s.name,
        title: s.title,
        clanName: s.clan ?? 'Боржигон',
        birthPlace: s.era === 'LEGENDARY' ? 'Бурхан Халдун / Онон мөрөн' : undefined,
        note: s.summary,
        isPrimary: true,
      },
    ],
    evidence: s.ev ?? (s.era === 'LEGENDARY' || s.era === 'PRE_IMPERIAL' ? [SH_EVIDENCE] : [ALTAN_TOVCH_EV]),
  };
}

function fact(
  parentId: string,
  childId: string,
  opts?: Partial<ParentageFact>
): ParentageFact {
  return {
    factId: `f-${parentId}__${childId}`,
    parentId,
    childId,
    biological: true,
    status: 'ACTIVE_LOCKED',
    isLegallyLocked: true,
    validFrom: '2026-01-01T00:00:00Z',
    validUntil: null,
    evidence: [SH_EVIDENCE],
    ...opts,
  };
}

function spouse(a: string, b: string, year?: number, note?: string): SpouseEdge {
  return {
    edgeId: `sp-${a}__${b}`,
    personAId: a,
    personBId: b,
    status: 'ACTIVE',
    marriageYear: year,
    note,
  };
}

/**
 * Бөртэ Чоно, Гуа Марал → Чингис хаан (22 үе, «Монголын нууц товчоо» §1–§59)
 * → Хубилай → Тогоонтөмөр → Батмөнх Даян хаан → Лигдэн Хутагт хаан (1588–1634)
 * + Ах дүү, их хөвгүүд, Алтан хан, Гэрсэнз Жалайр хунтайжийн салбарууд
 * + Жишээ орчин үеийн салаа & олон хувилбарт маргаантай өвөг
 */
export function buildGoldenLineageSeed(): GenealogyGraphState {
  const specs: SeedNodeSpec[] = [
    // ---- 1–12: Домогт эртний үе (Бөртэ Чоно & Гуа Марал → Добу Мэргэн) ----
    { uuid: 'borte-chino', name: 'Бөртэ Чоно', title: 'Дээд өвөг (Тэнгэрээс заяат)', gender: 'MALE', gen: 1, era: 'LEGENDARY', birth: 740, legendary: true, branchGroup: 'golden_main', laneX: -1.1, summary: '«Монголын нууц товчоо»-д дурдсан монголчуудын домогт дээд өвөг. Онон мөрний эх Бурхан Халдунд нутаглажээ.' },
    { uuid: 'gua-maral', name: 'Гуа Марал', title: 'Дээд эх', gender: 'FEMALE', gen: 1, era: 'LEGENDARY', birth: 745, legendary: true, branchGroup: 'golden_main', laneX: 1.1, summary: 'Бөртэ Чонотой хамт тэнгис далайн чанадаас ирж Бурхан Халдунд суурьшсан домогт эх.' },
    { uuid: 'bat-tsagaan', name: 'Батцагаан', gender: 'MALE', gen: 2, era: 'LEGENDARY', birth: 770, legendary: true, branchGroup: 'golden_main', summary: 'Бөртэ Чоно, Гуа Марал хоёрын хүү.' },
    { uuid: 'tamacha', name: 'Тамача', gender: 'MALE', gen: 3, era: 'LEGENDARY', birth: 798, legendary: true, branchGroup: 'golden_main', summary: 'Батцагааны хүү.' },
    { uuid: 'khorichar-mergen', name: 'Хоричар Мэргэн', gender: 'MALE', gen: 4, era: 'LEGENDARY', birth: 826, legendary: true, branchGroup: 'golden_main', summary: 'Тамачагийн хүү.' },
    { uuid: 'uujim-buural', name: 'Уужим Буурал', gender: 'MALE', gen: 5, era: 'LEGENDARY', birth: 854, legendary: true, branchGroup: 'golden_main', summary: 'Хоричар Мэргэний хүү.' },
    { uuid: 'sali-khachau', name: 'Сали Хачау', gender: 'MALE', gen: 6, era: 'LEGENDARY', birth: 882, legendary: true, branchGroup: 'golden_main', summary: 'Уужим Бууралын хүү.' },
    { uuid: 'yeke-nuden', name: 'Их Нүдэн', gender: 'MALE', gen: 7, era: 'LEGENDARY', birth: 910, legendary: true, branchGroup: 'golden_main', summary: 'Сали Хачаугийн хүү.' },
    { uuid: 'sem-sochi', name: 'Сэм Сочи', gender: 'MALE', gen: 8, era: 'LEGENDARY', birth: 935, legendary: true, branchGroup: 'golden_main', summary: 'Их Нүдэний хүү.' },
    { uuid: 'kharchu', name: 'Харчу', gender: 'MALE', gen: 9, era: 'LEGENDARY', birth: 958, legendary: true, branchGroup: 'golden_main', summary: 'Сэм Сочигийн хүү.' },
    { uuid: 'borjigidai-mergen', name: 'Боржигидай Мэргэн', title: 'Боржигин нэрний эх сурвалж', gender: 'MALE', gen: 10, era: 'LEGENDARY', birth: 980, legendary: true, branchGroup: 'golden_main', summary: 'Харчугийн хүү. Боржигин хэмээх алдар энэ үеэс үүдэлтэй гэж сурвалжид тэмдэглэжээ.' },
    { uuid: 'torogoljin-bayan', name: 'Торголжин Баян', gender: 'MALE', gen: 11, era: 'LEGENDARY', birth: 1002, legendary: true, branchGroup: 'golden_main', summary: 'Боржигидай Мэргэний хүү.' },
    { uuid: 'dobu-mergen', name: 'Добу Мэргэн', gender: 'MALE', gen: 12, era: 'LEGENDARY', birth: 1022, legendary: true, branchGroup: 'golden_main', laneX: -1.1, summary: 'Торголжин Баяны хүү, Алун Гоогийн хань.' },
    { uuid: 'alun-goa', name: 'Алун Гоо', title: 'Таван сумны сургаалийн эх', gender: 'FEMALE', gen: 12, era: 'LEGENDARY', birth: 1026, legendary: true, branchGroup: 'golden_main', laneX: 1.1, summary: 'Эв нэгдлийн «Таван сумны сургаал»-ыг үлдээсэн домогт ухаант эх. Бодончар Мунхагийг төрүүлсэн.' },

    // ---- 13–22: Хамаг Монголын үе (Бодончар Мунхаг → Есүхэй Баатар) ----
    { uuid: 'bodonchar', name: 'Бодончар Мунхаг', title: 'Боржигин овгийн өвөг', gender: 'MALE', gen: 13, era: 'PRE_IMPERIAL', birth: 1045, branchGroup: 'golden_main', summary: 'Алун Гоогийн отгон хүү. Боржигин овгийн шууд үндэслэгч.' },
    { uuid: 'khabich-baatar', name: 'Хабич Баатар', gender: 'MALE', gen: 14, era: 'PRE_IMPERIAL', birth: 1068, branchGroup: 'golden_main', summary: 'Бодончар Мунхагийн хүү.' },
    { uuid: 'menen-tudun', name: 'Мэнэн Тудун', gender: 'MALE', gen: 15, era: 'PRE_IMPERIAL', birth: 1085, branchGroup: 'golden_main', summary: 'Хабич Баатарын хүү.' },
    { uuid: 'khachi-kuleg', name: 'Хачи Хүлэг', gender: 'MALE', gen: 16, era: 'PRE_IMPERIAL', birth: 1098, branchGroup: 'golden_main', summary: 'Мэнэн Тудуны хүү.' },
    { uuid: 'khaidu', name: 'Хайду', title: 'Бүх Монголын анхны захирагчдын нэг', gender: 'MALE', gen: 17, era: 'PRE_IMPERIAL', birth: 1106, branchGroup: 'golden_main', summary: 'Монголын анхны аймгуудыг нэгтгэж байсан хүчирхэг өвөг.' },
    { uuid: 'baishinkhor', name: 'Байшинхор Догшин', gender: 'MALE', gen: 18, era: 'PRE_IMPERIAL', birth: 1118, branchGroup: 'golden_main', summary: 'Хайдугийн ахмад хүү.' },
    { uuid: 'tumbinai-setsen', name: 'Тумбинай Сэцэн', gender: 'MALE', gen: 19, era: 'PRE_IMPERIAL', birth: 1126, branchGroup: 'golden_main', summary: 'Байшинхор Догшингийн хүү.' },
    { uuid: 'khabul-khan', name: 'Хабул хаан', title: 'Хамаг Монголын анхны хаан', gender: 'MALE', gen: 20, era: 'PRE_IMPERIAL', birth: 1130, reign: '1130–1148', branchGroup: 'golden_main', summary: 'Хамаг Монголын анхны хаан, Чингис хааны элэнц эцэг.' },
    { uuid: 'bartan-baatar', name: 'Бартан Баатар', gender: 'MALE', gen: 21, era: 'PRE_IMPERIAL', birth: 1138, branchGroup: 'golden_main', summary: 'Хабул хааны хүү, Есүхэй Баатарын эцэг.' },
    { uuid: 'yesugei', name: 'Есүхэй Баатар', title: 'Хиад Боржигины тэргүүн', gender: 'MALE', gen: 22, era: 'PRE_IMPERIAL', birth: 1142, death: 1171, branchGroup: 'golden_main', laneX: -1.1, summary: 'Чингис хааны эцэг, Хамаг Монголын баатар удирдагч.' },
    { uuid: 'hoelun', name: 'Өэлүн эх', title: 'Ухаант эх', gender: 'FEMALE', gen: 22, era: 'PRE_IMPERIAL', birth: 1144, death: 1221, branchGroup: 'golden_main', laneX: 1.1, summary: 'Тэмүжин болон түүний дүү нарыг хүнд хэцүү үед өсгөж хүмүүжүүлсэн ухаант эх.' },

    // ---- 23: Их Монгол Улс — Чингис хаан & ах дүү ----
    { uuid: 'chinggis', name: 'Тэмүжин (Чингис хаан)', title: 'Их Монгол Улсын үүсгэн байгуулагч', gender: 'MALE', gen: 23, era: 'IMPERIAL', birth: 1162, death: 1227, reign: '1206–1227', branchGroup: 'golden_main', laneX: -0.9, ev: [SH_EVIDENCE, YUAN_SHI_EV], summary: 'Тархай бутархай Монгол аймгуудыг нэгтгэн 1206 онд Их Монгол Улсыг байгуулсан Их хаан.' },
    { uuid: 'borte-ujin', name: 'Бөртэ Үжин', title: 'Их хатан (Хонгирад)', clan: 'Хонгирад', gender: 'FEMALE', gen: 23, era: 'IMPERIAL', birth: 1161, death: 1230, branchGroup: 'golden_main', laneX: 1.2, summary: 'Чингис хааны их хатан. Зүчи, Цагадай, Өгэдэй, Толуй нарын эх.' },
    { uuid: 'khasar', name: 'Жочи Хасар', title: 'Мэргэн харваач дүү', clan: 'Хасарын Боржигон', gender: 'MALE', gen: 23, era: 'IMPERIAL', birth: 1164, death: 1220, branchGroup: 'jochi', laneX: -5.2, laneZ: 1.6, summary: 'Чингис хааны дүү. Олон орчин үеийн монгол овгууд Хасарын угсаатай холбогддог.' },
    { uuid: 'khachiun', name: 'Хачиун', gender: 'MALE', gen: 23, era: 'IMPERIAL', birth: 1166, death: 1215, branchGroup: 'jochi', laneX: -7.1, laneZ: 2.3, summary: 'Чингис хааны дүү.' },
    { uuid: 'temuge', name: 'Тэмүгэ Отчигин', title: 'Отгон дүү', gender: 'MALE', gen: 23, era: 'IMPERIAL', birth: 1168, death: 1246, branchGroup: 'jochi', laneX: -8.6, laneZ: 3.1, summary: 'Есүхэй Баатар, Өэлүн эхийн отгон хүү.' },

    // ---- 24: Дөрвөн их хүү ----
    { uuid: 'jochi', name: 'Зүчи', title: 'Ууган хүү (Алтан Ордны өвөг)', gender: 'MALE', gen: 24, era: 'IMPERIAL', birth: 1181, death: 1227, branchGroup: 'jochi', laneX: -6.0, laneZ: 0.9, ev: [SH_EVIDENCE, YUAN_SHI_EV], summary: 'Чингис хааны ууган хүү, Бат хаан болон Алтан Ордны улсын өвөг.' },
    { uuid: 'chagatai', name: 'Цагадай', title: 'Хоёрдугаар хүү (Их Засаг хууль)', gender: 'MALE', gen: 24, era: 'IMPERIAL', birth: 1183, death: 1242, branchGroup: 'chagatai', laneX: -3.2, laneZ: -1.4, ev: [SH_EVIDENCE, YUAN_SHI_EV], summary: 'Цагадайн улсыг үндэслэгч.' },
    { uuid: 'ogedei', name: 'Өгэдэй хаан', title: 'Их Монгол Улсын 2-р хаан', gender: 'MALE', gen: 24, era: 'IMPERIAL', birth: 1186, death: 1241, reign: '1229–1241', branchGroup: 'ogedei', laneX: 3.8, laneZ: -0.6, ev: [SH_EVIDENCE, YUAN_SHI_EV], summary: 'Хархорум хотыг нийслэл болгон хөгжүүлж, Өртөөний тогтолцоог бэхжүүлсэн Их хаан.' },
    { uuid: 'tolui', name: 'Толуй ноён', title: 'Их ноён (Юань, Ил хаадын өвөг)', gender: 'MALE', gen: 24, era: 'IMPERIAL', birth: 1191, death: 1232, branchGroup: 'golden_main', laneX: 0, laneZ: 0, ev: [SH_EVIDENCE, YUAN_SHI_EV], summary: 'Чингис хааны отгон хүү. Мөнх, Хубилай, Хүлэгү, Аригбөх нарын эцэг.' },

    // ---- 25: Ач хөвгүүд ----
    { uuid: 'batu-khan', name: 'Бат хан', title: 'Алтан Ордны улсын үүсгэн байгуулагч', gender: 'MALE', gen: 25, era: 'IMPERIAL', birth: 1207, death: 1255, reign: '1227–1255', branchGroup: 'jochi', laneX: -6.2, laneZ: 1.5, ev: [YUAN_SHI_EV], summary: 'Зүчийн хүү, Сарай хотод төвтэй Алтан Ордны улсыг байгуулсан.' },
    { uuid: 'guyuk', name: 'Гүюг хаан', title: 'Их Монгол Улсын 3-р хаан', gender: 'MALE', gen: 25, era: 'IMPERIAL', birth: 1206, death: 1248, reign: '1246–1248', branchGroup: 'ogedei', laneX: 4.4, laneZ: -0.8, ev: [YUAN_SHI_EV], summary: 'Өгэдэй хааны ууган хүү.' },
    { uuid: 'mongke', name: 'Мөнх хаан', title: 'Их Монгол Улсын 4-р хаан', gender: 'MALE', gen: 25, era: 'IMPERIAL', birth: 1209, death: 1259, reign: '1251–1259', branchGroup: 'tolui', laneX: -2.6, laneZ: 2.1, ev: [YUAN_SHI_EV], summary: 'Толуйн ууган хүү.' },
    { uuid: 'kublai', name: 'Хубилай Сэцэн хаан', title: 'Их Юань Улсын үүсгэн байгуулагч', gender: 'MALE', gen: 25, era: 'YUAN', birth: 1215, death: 1294, reign: '1260–1294', branchGroup: 'golden_main', laneX: 0, laneZ: 0, ev: [YUAN_SHI_EV], summary: '1271 онд Их Юань улсыг байгуулж, Их Монгол Улсын 5-р Их хаан болсон.' },
    { uuid: 'hulagu', name: 'Хүлэгү хан', title: 'Ил Хаант Улсын үүсгэн байгуулагч', gender: 'MALE', gen: 25, era: 'IMPERIAL', birth: 1217, death: 1265, branchGroup: 'tolui', laneX: 3.1, laneZ: 2.5, ev: [YUAN_SHI_EV], summary: 'Перс болон Баруун Азид Ил Хаант Улсыг байгуулсан.' },
    { uuid: 'ariq-boke', name: 'Аригбөх', title: 'Уламжлалт төрийн тэмцэгч', gender: 'MALE', gen: 25, era: 'IMPERIAL', birth: 1219, death: 1266, branchGroup: 'tolui', laneX: -4.2, laneZ: 3.1, ev: [YUAN_SHI_EV], summary: 'Хархорумд сууж Хубилайтай их хааны ширээний төлөө тэмцэлдсэн Толуйн отгон хүү.' },

    // ---- 26–30: Их Юань улсын шууд шугам ----
    { uuid: 'zhenjin', name: 'Чингим хунтайж', title: 'Угсаа залгамжлагч хунтайж', gender: 'MALE', gen: 26, era: 'YUAN', birth: 1243, death: 1286, branchGroup: 'golden_main', ev: [YUAN_SHI_EV], summary: 'Хубилай Сэцэн хааны хүү.' },
    { uuid: 'darmabala', name: 'Дармабала', title: 'Юань улсын тайж', gender: 'MALE', gen: 27, era: 'YUAN', birth: 1264, death: 1292, branchGroup: 'golden_main', ev: [YUAN_SHI_EV], summary: 'Чингим хунтайжийн хүү, Хайсан Хүлэг хааны эцэг.' },
    { uuid: 'khayishan', name: 'Хайсан Хүлэг хаан', title: 'Юань улсын 3-р их хаан', gender: 'MALE', gen: 28, era: 'YUAN', birth: 1281, death: 1311, reign: '1307–1311', branchGroup: 'golden_main', ev: [YUAN_SHI_EV], summary: 'Дармабалагийн хүү.' },
    { uuid: 'kusala', name: 'Хүслэн Хутагт хаан', title: 'Юань улсын хаан', gender: 'MALE', gen: 29, era: 'YUAN', birth: 1300, death: 1329, reign: '1329', branchGroup: 'golden_main', ev: [YUAN_SHI_EV], summary: 'Хайсан Хүлэг хааны ахмад хөвгүүн.' },
    { uuid: 'toghon-temur', name: 'Тогоонтөмөр Ухаант хаан', title: 'Юань улсын сүүлчийн хаан', gender: 'MALE', gen: 30, era: 'YUAN', birth: 1320, death: 1370, reign: '1333–1370', branchGroup: 'golden_main', ev: [YUAN_SHI_EV, ALTAN_TOVCH_EV], summary: '1368 онд умард Монголдоо буцаж Умард Юань улсын эхийг тавьсан хаан.' },

    // ---- 31–36: Умард Юань улс → Батмөнх Даян хаан ----
    { uuid: 'ayushiridara', name: 'Аюушридар (Билэгт хаан)', title: 'Умард Юань улсын хаан', gender: 'MALE', gen: 31, era: 'NORTHERN_YUAN', birth: 1339, death: 1378, reign: '1370–1378', branchGroup: 'golden_main', laneX: -2.4, laneZ: 1.5, summary: 'Тогоонтөмөрийн ууган хүү, Хархорумыг сэргээн барьж байсан.' },
    { uuid: 'togus-temur', name: 'Төгстөмөр (Усхал хаан)', title: 'Умард Юань улсын хаан', gender: 'MALE', gen: 31, era: 'NORTHERN_YUAN', birth: 1342, death: 1388, reign: '1378–1388', branchGroup: 'golden_main', laneX: 0, laneZ: 0, summary: 'Тогоонтөмөр хааны хүү.' },
    { uuid: 'elbeg', name: 'Элбэг Нигүүлсэгч хаан', title: 'Умард Юань улсын хаан', gender: 'MALE', gen: 32, era: 'NORTHERN_YUAN', birth: 1361, death: 1399, reign: '1392–1399', branchGroup: 'golden_main', summary: 'XIV зууны эцэст төр барьж байсан Умард Юанийн хаан.' },
    { uuid: 'kharguchug-1', name: 'Харгуцаг Дүүрэнтөмөр', title: 'Хунтайж', gender: 'MALE', gen: 33, era: 'NORTHERN_YUAN', birth: 1363, death: 1399, branchGroup: 'golden_main', summary: 'Алтан ургийн хунтайж (зарим сурвалжид Элбэг хааны дүү хэмээн тэмдэглэсэн).' },
    { uuid: 'ajai-taiji', name: 'Ажай тайж', title: 'Тайж', gender: 'MALE', gen: 34, era: 'NORTHERN_YUAN', birth: 1399, death: 1438, branchGroup: 'golden_main', summary: 'Тайсун, Агваржин, Мандуул нарын эцэг.' },
    { uuid: 'agbarji', name: 'Агваржин жонон', title: 'Жонон', gender: 'MALE', gen: 35, era: 'NORTHERN_YUAN', birth: 1423, death: 1453, branchGroup: 'golden_main', summary: 'Ажай тайжийн хүү, Баянмөнх жононгийн өвөг.' },
    { uuid: 'kharguchug-2', name: 'Харгуцаг тайж', title: 'Тайж', gender: 'MALE', gen: 36, era: 'NORTHERN_YUAN', birth: 1438, death: 1453, branchGroup: 'golden_main', summary: 'Агваржин жононгийн хүү, Баянмөнх жононгийн эцэг.' },
    { uuid: 'bayan-mongke', name: 'Баянмөнх Болху жонон', title: 'Жонон', gender: 'MALE', gen: 37, era: 'NORTHERN_YUAN', birth: 1452, death: 1479, branchGroup: 'golden_main', summary: 'Батмөнх Даян хааны эцэг.' },

    // ---- 38: Батмөнх Даян хаан & Мандухай сэцэн хатан ----
    { uuid: 'dayan-khan', name: 'Батмөнх Даян хаан', title: 'Монголчуудыг дахин нэгтгэгч', gender: 'MALE', gen: 38, era: 'NORTHERN_YUAN', birth: 1464, death: 1517, reign: '1479–1517', branchGroup: 'golden_main', laneX: -0.9, summary: 'Зургаан түмэн Монголыг дахин нэгтгэж, Алтан ургийн төрийн ёсыг сэргээн тогтоосон их хаан.' },
    { uuid: 'mandukhai', name: 'Мандухай сэцэн хатан', title: 'Их хатан, төрийн зүтгэлтэн', gender: 'FEMALE', gen: 38, era: 'NORTHERN_YUAN', birth: 1449, death: 1510, branchGroup: 'golden_main', laneX: 1.2, summary: 'Батмөнх Даян хааныг балчир ахуйд хамгаалан, Монголын төрийг нэгтгэн төвхнүүлсэн аугаа хатан.' },

    // ---- 39: Төрболд, Барсболд, Гэрсэнз Жалайр хунтайж ----
    { uuid: 'torobolod', name: 'Төрболд', title: 'Ууган хүү (Цахарын шугам)', gender: 'MALE', gen: 39, era: 'NORTHERN_YUAN', birth: 1482, death: 1512, branchGroup: 'golden_main', laneX: 0, summary: 'Даян хааны ууган хүү, Боди Алаг хааны эцэг.' },
    { uuid: 'barsbolod', name: 'Барсболд жонон', title: 'Баруун гурван түмний жонон', gender: 'MALE', gen: 39, era: 'NORTHERN_YUAN', birth: 1484, death: 1519, branchGroup: 'khalkha', laneX: -4.2, laneZ: 1.5, summary: 'Даян хааны хүү, Алтан хааны эцэг. 1517–1519 онд хаан ширээг түр хамаарсан.' },
    { uuid: 'gersenz', name: 'Гэрсэнз Жалайр хунтайж', title: 'Халх долоон хошууны өвөг', gender: 'MALE', gen: 39, era: 'NORTHERN_YUAN', birth: 1513, death: 1549, branchGroup: 'khalkha', laneX: 4.5, laneZ: 1.8, summary: 'Ар Халхыг өвлөн захирсан Даян хааны отгон хүү. Түшээт, Сэцэн, Засагт хаадын өвөг.' },

    // ---- 40–44: Боди Алаг → Лигдэн Хутагт хаан ----
    { uuid: 'bodi-alagh', name: 'Боди Алаг хаан', title: 'Их хаан', gender: 'MALE', gen: 40, era: 'NORTHERN_YUAN', birth: 1504, death: 1547, reign: '1519–1547', branchGroup: 'golden_main', summary: 'Төрболдын ууган хүү, авга Барсболдоос хаан ширээг залгамжлан авчээ.' },
    { uuid: 'altan-khan', name: 'Алтан хан', title: 'Түмэдийн удирдагч', gender: 'MALE', gen: 40, era: 'NORTHERN_YUAN', birth: 1507, death: 1582, branchGroup: 'khalkha', laneX: -4.5, laneZ: 1.9, summary: 'Барсболдын хүү. III Далай ламд цол өргөж, Хөххотыг байгуулсан.' },
    { uuid: 'darayisung', name: 'Дарайсүн Гүдэн хаан', title: 'Их хаан', gender: 'MALE', gen: 41, era: 'NORTHERN_YUAN', birth: 1520, death: 1557, reign: '1547–1557', branchGroup: 'golden_main', summary: 'Боди Алаг хааны хүү.' },
    { uuid: 'tumen-jasagtu', name: 'Түмэн Засагт хаан', title: 'Их хаан (Их цааз)', gender: 'MALE', gen: 42, era: 'NORTHERN_YUAN', birth: 1539, death: 1592, reign: '1557–1592', branchGroup: 'golden_main', summary: 'Төрийн их цаазыг баталж, бүх Монголыг дахин эвлэлдүүлэн захирсан.' },
    { uuid: 'buyan-sechen', name: 'Буян Сэцэн хаан', title: 'Их хаан', gender: 'MALE', gen: 43, era: 'NORTHERN_YUAN', birth: 1554, death: 1604, reign: '1592–1604', branchGroup: 'golden_main', summary: 'Түмэн Засагт хааны хүү, Лигдэн хааны өвөг эцэг.' },
    { uuid: 'mangghus', name: 'Мангус Мэргэн тайж', title: 'Цахарын тайж', gender: 'MALE', gen: 44, era: 'NORTHERN_YUAN', birth: 1572, death: 1603, branchGroup: 'golden_main', summary: 'Буян Сэцэн хааны хүү, Лигдэн хааны эцэг.' },
    { uuid: 'ligden-khan', name: 'Лигдэн Хутагт хаан', title: 'Их Монгол Улсын сүүлчийн хаан', gender: 'MALE', gen: 45, era: 'NORTHERN_YUAN', birth: 1588, death: 1634, reign: '1604–1634', branchGroup: 'golden_main', ev: [ALTAN_TOVCH_EV], summary: 'Ганжуурыг монгол хэлээр хөрвүүлэн хэвлүүлж, Монголын төрийн тусгаар тогтнолын төлөө тэмцсэн сүүлчийн Их хаан.' },

    // ---- Жишээ орчин үеийн салаа & олон хувилбарт маргаантай өвөг ----
    {
      uuid: 'demo-dorj-1890',
      name: 'Дорж',
      title: '1925 оны архивын жишээ өвөг',
      clan: 'Боржигон',
      gender: 'MALE',
      gen: 48,
      era: 'MODERN_BRANCH',
      birth: 1890,
      death: 1962,
      branchGroup: 'user_demo',
      laneX: 5.5,
      laneZ: 2.2,
      ev: [ARCHIVE_1925_EV],
      summary: 'Хоёр салбар нэг өвөг дээр өөр овог (Боржигон ба Сартуул) бүртгэсэн жишээ зангилаа.',
    },
    {
      uuid: 'demo-bat-1922',
      name: 'Бат',
      title: 'Доржийн хүү (Жишээ)',
      clan: 'Боржигон',
      gender: 'MALE',
      gen: 49,
      era: 'MODERN_BRANCH',
      birth: 1922,
      death: 1995,
      branchGroup: 'user_demo',
      laneX: 4.5,
      laneZ: 2.6,
      ev: [ARCHIVE_1925_EV],
      summary: 'Орчин үеийн жишээ ургийн салааны эцэг.',
    },
    {
      uuid: 'demo-saraa-1926',
      name: 'Сараа',
      title: 'Доржийн охин (Жишээ)',
      clan: 'Сартуул',
      gender: 'FEMALE',
      gen: 49,
      era: 'MODERN_BRANCH',
      birth: 1926,
      death: 2001,
      branchGroup: 'user_demo',
      laneX: 7.0,
      laneZ: 2.8,
      summary: 'Сартуул овгийн хувилбарыг дэмжсэн жишээ салбар.',
    },
    {
      uuid: 'demo-bold-1956',
      name: 'Болд',
      title: 'Батын хүү (Жишээ)',
      clan: 'Боржигон',
      gender: 'MALE',
      gen: 50,
      era: 'MODERN_BRANCH',
      birth: 1956,
      branchGroup: 'user_demo',
      laneX: 4.3,
      laneZ: 2.8,
      summary: 'Амьд ахмадын жишээ зангилаа.',
    },
    {
      uuid: 'demo-temuulen-1988',
      name: 'Тэмүүлэн',
      title: 'Таны жишээ профайл',
      clan: 'Боржигон',
      gender: 'MALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1988,
      branchGroup: 'user_demo',
      laneX: 4.2,
      laneZ: 3.1,
      publicProfile: {
        isPublic: true,
        isSelf: true,
        birthLocation: 'Хэнтий аймаг, Өндөрхаан',
        province: 'Хэнтий',
        school: 'МУИС',
        occupation: 'Програм хангамжийн инженер',
        familyTreeSize: 6,
      },
      summary: 'ДАН жишээ баталгаажуулалттай таны профайл. «Хүүхэд/Эцэг нэмэх» эсвэл «Салбар холбох» товчоор туршаарай.',
    },
    {
      uuid: 'demo-anujin-1991',
      name: 'Анужин',
      title: 'Сараагийн ач охин (Жишээ)',
      clan: 'Сартуул',
      gender: 'FEMALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1991,
      branchGroup: 'user_demo',
      laneX: 7.2,
      laneZ: 3.1,
      summary: 'Тэмүүлэн → Анужин хоорондын «9 үеийн шалгалт» хийхэд «Дорж» өвөг дээр 2 үеийн дотор огтлолцоно.',
    },

    // ---- «Монгол» нийтийн сүлжээ: Найзуудын болон санал болгох нийтийн ургийн мод ----
    {
      uuid: 'pub-batbold',
      name: 'Батболд',
      title: 'Найз • 3 үеийн нийтийн мод',
      clan: 'Хонгирад',
      gender: 'MALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1987,
      branchGroup: 'public_community',
      laneX: -4.2,
      laneZ: 1.4,
      publicProfile: {
        isPublic: true,
        isFriend: true,
        birthLocation: 'Хэнтий аймаг, Батширээт',
        province: 'Хэнтий',
        school: 'МУИС',
        occupation: 'Түүхч',
        familyTreeSize: 18,
      },
      summary: 'Таны найз. Нийтийн ургийн мод нь «Монгол» хэсэгт нээлттэй харагдана.',
    },
    {
      uuid: 'pub-batbold-dad',
      name: 'Ганбат',
      title: 'Батболдын эцэг (Нийтийн)',
      clan: 'Хонгирад',
      gender: 'MALE',
      gen: 50,
      era: 'MODERN_BRANCH',
      birth: 1961,
      branchGroup: 'public_community',
      laneX: -4.6,
      laneZ: 1.2,
      summary: 'Батболдын нийтийн ургийн модны гишүүн.',
    },
    {
      uuid: 'pub-batbold-grand',
      name: 'Дамдин',
      title: 'Батболдын өвөг эцэг',
      clan: 'Хонгирад',
      gender: 'MALE',
      gen: 49,
      era: 'MODERN_BRANCH',
      birth: 1932,
      death: 2004,
      branchGroup: 'public_community',
      laneX: -5.0,
      laneZ: 1.0,
      summary: 'Хэнтий нутгийн ахмад буурал.',
    },
    {
      uuid: 'pub-enkhjin',
      name: 'Энхжин',
      title: 'Найз • 2 үеийн нийтийн мод',
      clan: 'Жалайр',
      gender: 'FEMALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1990,
      branchGroup: 'public_community',
      laneX: 1.6,
      laneZ: -1.8,
      publicProfile: {
        isPublic: true,
        isFriend: true,
        birthLocation: 'Улаанбаатар хот, Сүхбаатар дүүрэг',
        province: 'Улаанбаатар',
        school: '23-р сургууль',
        occupation: 'Архитектор',
        familyTreeSize: 14,
      },
      summary: 'Таны найз. Улаанбаатарын Жалайр овгийн нийтийн ургийн мод.',
    },
    {
      uuid: 'pub-enkhjin-mom',
      name: 'Оюунцэцэг',
      title: 'Энхжиний ээж (Нийтийн)',
      clan: 'Жалайр',
      gender: 'FEMALE',
      gen: 50,
      era: 'MODERN_BRANCH',
      birth: 1965,
      branchGroup: 'public_community',
      laneX: 1.8,
      laneZ: -2.0,
      summary: 'Энхжиний нийтийн ургийн модны гишүүн.',
    },
    {
      uuid: 'pub-tuguldur',
      name: 'Төгөлдөр',
      title: 'Санал болгож буй (МУИС • Хэнтий)',
      clan: 'Боржигон',
      gender: 'MALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1989,
      branchGroup: 'public_community',
      laneX: -1.5,
      laneZ: 2.6,
      publicProfile: {
        isPublic: true,
        isFriend: false,
        birthLocation: 'Хэнтий аймаг, Өндөрхаан',
        province: 'Хэнтий',
        school: 'МУИС',
        occupation: 'Дата шинжээч',
        familyTreeSize: 24,
      },
      summary: 'Тантай нэг сургууль (МУИС), нэг нутаг (Хэнтий), ижил овогтой (Боржигон).',
    },
    {
      uuid: 'pub-nomin',
      name: 'Номин',
      title: 'Санал болгож буй (МУИС)',
      clan: 'Урианхай',
      gender: 'FEMALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1993,
      branchGroup: 'public_community',
      laneX: 6.2,
      laneZ: -1.6,
      publicProfile: {
        isPublic: true,
        isFriend: false,
        birthLocation: 'Завхан аймаг, Улиастай',
        province: 'Завхан',
        school: 'МУИС',
        occupation: 'Сэтгүүлч',
        familyTreeSize: 16,
      },
      summary: 'МУИС төгссөн Урианхай овгийн нийтийн ургийн мод.',
    },
    {
      uuid: 'pub-gantulga',
      name: 'Гантулга',
      title: 'Санал болгож буй (Боржигон)',
      clan: 'Боржигон',
      gender: 'MALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1984,
      branchGroup: 'public_community',
      laneX: -6.8,
      laneZ: -1.2,
      publicProfile: {
        isPublic: true,
        isFriend: false,
        birthLocation: 'Архангай аймаг, Цэцэрлэг',
        province: 'Архангай',
        school: 'ШУТИС',
        occupation: 'Багш, судлаач',
        familyTreeSize: 31,
      },
      summary: 'Архангайн Боржигон овгийн нийтийн ургийн мод.',
    },
    {
      uuid: 'pub-khulan',
      name: 'Хулан',
      title: 'Санал болгож буй (Хэнтий)',
      clan: 'Тайчууд',
      gender: 'FEMALE',
      gen: 51,
      era: 'MODERN_BRANCH',
      birth: 1995,
      branchGroup: 'public_community',
      laneX: 3.4,
      laneZ: 0.2,
      publicProfile: {
        isPublic: true,
        isFriend: false,
        birthLocation: 'Хэнтий аймаг, Дадал',
        province: 'Хэнтий',
        school: 'Шинэ Монгол',
        occupation: 'Дизайнер',
        familyTreeSize: 11,
      },
      summary: 'Хэнтий нутгийн Тайчууд овгийн нийтийн ургийн мод.',
    },
  ];

  const persons: MasterPerson[] = specs.map((s) => makePerson(s));

  // Add second non-destructive ProfileClaim on Дорж ("Сартуул")
  const dorj = persons.find((p) => p.uuid === 'demo-dorj-1890');
  if (dorj) {
    dorj.claims.push({
      claimId: 'cl-demo-dorj-sartuul',
      branchId: 'branch-saraa',
      branchLabel: 'Сараагийн салбар',
      fullName: 'Дорж',
      title: 'Сартуул хувилбар (Маргаантай)',
      clanName: 'Сартуул',
      birthPlace: 'Завхан / Эртний хошуу (Жишээ)',
      note: 'Өгөгдөл устгахгүй олон хувилбарт хадгалах жишээ: Сартуул салбар энэ өвгийг Сартуул овогтой хэмээн бүртгэсэн.',
      isPrimary: false,
    });
  }

  const facts: ParentageFact[] = [
    // Legendary chain (1..12)
    fact('borte-chino', 'bat-tsagaan'),
    fact('gua-maral', 'bat-tsagaan'),
    fact('bat-tsagaan', 'tamacha'),
    fact('tamacha', 'khorichar-mergen'),
    fact('khorichar-mergen', 'uujim-buural'),
    fact('uujim-buural', 'sali-khachau'),
    fact('sali-khachau', 'yeke-nuden'),
    fact('yeke-nuden', 'sem-sochi'),
    fact('sem-sochi', 'kharchu'),
    fact('kharchu', 'borjigidai-mergen'),
    fact('borjigidai-mergen', 'torogoljin-bayan'),
    fact('torogoljin-bayan', 'dobu-mergen'),
    fact('dobu-mergen', 'bodonchar', { note: '«Монголын нууц товчоо» дахь домогт залгамжлал.' }),
    fact('alun-goa', 'bodonchar'),

    // Pre-imperial (13..22)
    fact('bodonchar', 'khabich-baatar'),
    fact('khabich-baatar', 'menen-tudun'),
    fact('menen-tudun', 'khachi-kuleg'),
    fact('khachi-kuleg', 'khaidu'),
    fact('khaidu', 'baishinkhor'),
    fact('baishinkhor', 'tumbinai-setsen'),
    fact('tumbinai-setsen', 'khabul-khan'),
    fact('khabul-khan', 'bartan-baatar'),
    fact('bartan-baatar', 'yesugei'),

    // Chinggis & brothers
    fact('yesugei', 'chinggis'),
    fact('hoelun', 'chinggis'),
    fact('yesugei', 'khasar'),
    fact('hoelun', 'khasar'),
    fact('yesugei', 'khachiun'),
    fact('hoelun', 'khachiun'),
    fact('yesugei', 'temuge'),
    fact('hoelun', 'temuge'),

    // Four sons of Chinggis & Borte
    fact('chinggis', 'jochi', { evidence: [SH_EVIDENCE, YUAN_SHI_EV] }),
    fact('borte-ujin', 'jochi'),
    fact('chinggis', 'chagatai', { evidence: [SH_EVIDENCE, YUAN_SHI_EV] }),
    fact('borte-ujin', 'chagatai'),
    fact('chinggis', 'ogedei', { evidence: [SH_EVIDENCE, YUAN_SHI_EV] }),
    fact('borte-ujin', 'ogedei'),
    fact('chinggis', 'tolui', { evidence: [SH_EVIDENCE, YUAN_SHI_EV] }),
    fact('borte-ujin', 'tolui'),

    // Grandchildren
    fact('jochi', 'batu-khan', { evidence: [YUAN_SHI_EV] }),
    fact('ogedei', 'guyuk', { evidence: [YUAN_SHI_EV] }),
    fact('tolui', 'mongke', { evidence: [YUAN_SHI_EV] }),
    fact('tolui', 'kublai', { evidence: [YUAN_SHI_EV] }),
    fact('tolui', 'hulagu', { evidence: [YUAN_SHI_EV] }),
    fact('tolui', 'ariq-boke', { evidence: [YUAN_SHI_EV] }),

    // Yuan line
    fact('kublai', 'zhenjin', { evidence: [YUAN_SHI_EV] }),
    fact('zhenjin', 'darmabala', { evidence: [YUAN_SHI_EV] }),
    fact('darmabala', 'khayishan', { evidence: [YUAN_SHI_EV] }),
    fact('khayishan', 'kusala', { evidence: [YUAN_SHI_EV] }),
    fact('kusala', 'toghon-temur', { evidence: [YUAN_SHI_EV] }),

    // Northern Yuan line → Dayan Khan
    fact('toghon-temur', 'ayushiridara', { evidence: [ALTAN_TOVCH_EV] }),
    fact('toghon-temur', 'togus-temur', { evidence: [ALTAN_TOVCH_EV] }),
    fact('togus-temur', 'elbeg', { evidence: [ALTAN_TOVCH_EV] }),
    fact('elbeg', 'kharguchug-1', { evidence: [ALTAN_TOVCH_EV], note: 'Эртний сурвалжуудад хүү/дүү гэж ялгаатай тэмдэглэсэн тул түүхэн судалгааны тэмдэглэлтэй.' }),
    fact('kharguchug-1', 'ajai-taiji', { evidence: [ALTAN_TOVCH_EV] }),
    fact('ajai-taiji', 'agbarji', { evidence: [ALTAN_TOVCH_EV] }),
    fact('agbarji', 'kharguchug-2', { evidence: [ALTAN_TOVCH_EV] }),
    fact('kharguchug-2', 'bayan-mongke', { evidence: [ALTAN_TOVCH_EV] }),
    fact('bayan-mongke', 'dayan-khan', { evidence: [ALTAN_TOVCH_EV] }),

    // Dayan Khan → Ligden Khan (+ side branches)
    fact('dayan-khan', 'torobolod', { evidence: [ALTAN_TOVCH_EV] }),
    fact('mandukhai', 'torobolod', { evidence: [ALTAN_TOVCH_EV] }),
    fact('dayan-khan', 'barsbolod', { evidence: [ALTAN_TOVCH_EV] }),
    fact('mandukhai', 'barsbolod', { evidence: [ALTAN_TOVCH_EV] }),
    fact('dayan-khan', 'gersenz', { evidence: [ALTAN_TOVCH_EV] }),
    fact('barsbolod', 'altan-khan', { evidence: [ALTAN_TOVCH_EV] }),
    fact('torobolod', 'bodi-alagh', { evidence: [ALTAN_TOVCH_EV] }),
    fact('bodi-alagh', 'darayisung', { evidence: [ALTAN_TOVCH_EV] }),
    fact('darayisung', 'tumen-jasagtu', { evidence: [ALTAN_TOVCH_EV] }),
    fact('tumen-jasagtu', 'buyan-sechen', { evidence: [ALTAN_TOVCH_EV] }),
    fact('buyan-sechen', 'mangghus', { evidence: [ALTAN_TOVCH_EV] }),
    fact('mangghus', 'ligden-khan', { evidence: [ALTAN_TOVCH_EV] }),

    // Modern demo branch (detached initially except internal edges — ready to connect/merge!)
    fact('demo-dorj-1890', 'demo-bat-1922', {
      status: 'ACTIVE',
      isLegallyLocked: false,
      evidence: [ARCHIVE_1925_EV],
    }),
    fact('demo-dorj-1890', 'demo-saraa-1926', {
      status: 'DISPUTED',
      isLegallyLocked: false,
      evidence: [],
      note: 'Боржигон ба Сартуул овгийн хоёр хувилбар зэрэгцэн бүртгэгдсэн тул жигнэсэн санал хураалт хүлээж байна.',
    }),
    fact('demo-bat-1922', 'demo-bold-1956', {
      status: 'ACTIVE',
      isLegallyLocked: false,
      evidence: [],
    }),
    fact('demo-bold-1956', 'demo-temuulen-1988', {
      status: 'ACTIVE',
      isLegallyLocked: false,
      evidence: [],
    }),
    fact('demo-saraa-1926', 'demo-anujin-1991', {
      status: 'CONSENSUS_PENDING',
      isLegallyLocked: false,
      evidence: [],
      note: 'Жишээ холбоос: 9 үеийн цус ойртолтын шалгалтад шууд турших боломжтой.',
    }),

    // Public community friend trees («Монгол» tab)
    fact('pub-batbold-grand', 'pub-batbold-dad', {
      status: 'ACTIVE',
      isLegallyLocked: false,
      evidence: [],
    }),
    fact('pub-batbold-dad', 'pub-batbold', {
      status: 'ACTIVE',
      isLegallyLocked: false,
      evidence: [],
    }),
    fact('pub-enkhjin-mom', 'pub-enkhjin', {
      status: 'ACTIVE',
      isLegallyLocked: false,
      evidence: [],
    }),
  ];

  const spouses: SpouseEdge[] = [
    spouse('borte-chino', 'gua-maral', 765),
    spouse('dobu-mergen', 'alun-goa', 1040),
    spouse('yesugei', 'hoelun', 1160),
    spouse('chinggis', 'borte-ujin', 1178),
    spouse('dayan-khan', 'mandukhai', 1479),
  ];

  const consensusCase: ConsensusCase = {
    caseId: 'case-dorj-sartuul-01',
    title: 'Дорж (1890) ↔ Сараа (1926) — Овгийн маргаантай холбоос',
    description:
      '«Батын салбар» (Боржигон) болон «Сараагийн салбар» (Сартуул) нь 1890 оны Дорж өвгийг өөр өөр овогтой гэж бүртгэсэн. Аль ч талын өгөгдлийг устгахгүйгээр жигнэсэн санал хураалтаар шийдвэрлэх жишээ кейс.',
    targetFactId: 'f-demo-dorj-1890__demo-saraa-1926',
    targetPersonId: 'demo-dorj-1890',
    branchAId: 'branch-bat',
    branchAName: 'Батын салбар',
    branchAEligible: 2,
    branchBId: 'branch-saraa',
    branchBName: 'Сараагийн салбар',
    branchBEligible: 2,
    ballots: [
      { id: 'bl-1', voterName: 'Болд (1-р үе, ДАН)', branchId: 'branch-bat', degreeDistance: 1, reputation: 1.8, vote: 1, hasEvidenceVeto: false },
      { id: 'bl-2', voterName: 'Тэмүүлэн (2-р үе, ДАН)', branchId: 'branch-bat', degreeDistance: 2, reputation: 1.4, vote: 1, hasEvidenceVeto: false },
      { id: 'bl-3', voterName: 'Анужин (1-р үе)', branchId: 'branch-saraa', degreeDistance: 1, reputation: 1.6, vote: 1, hasEvidenceVeto: false },
    ],
    evidence: [
      { id: 'cev-1', kind: 'STATE_ARCHIVE_CERTIFIED', label: '1925 оны хошуу тамгын лавлагаа (+5.0)' },
      { id: 'cev-2', kind: 'CIVIL_ID_OR_DEATH_CERT', label: 'Иргэний бүртгэлийн архивын хуулбар (+3.0)' },
    ],
  };

  let auditLog = appendAudit(
    [],
    'Систем (Алтан ургийн сан)',
    'SEED_INITIALIZED',
    'Graph',
    'golden-lineage',
    `Бөртэ Чоно, Гуа Маралаас Лигдэн хаан хүртэлх ${persons.length} зангилаа, ${facts.length} холбоос амжилттай ачаалагдлаа.`
  );
  auditLog = appendAudit(
    auditLog,
    'Шүүхийн PKI (Жишээ)',
    'LEGAL_LOCK_APPLIED',
    'ParentageFact',
    'golden-main',
    'Түүхэн Алтан ургийн баталгаат холбоосууд өөрчлөлтөөс түгжигдэв.'
  );

  return {
    persons,
    facts,
    spouses,
    branches: INITIAL_BRANCHES,
    consensusCase,
    auditLog,
  };
}
