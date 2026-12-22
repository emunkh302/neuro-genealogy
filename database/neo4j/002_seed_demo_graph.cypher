// Project Neuro-Genealogy — Synthetic Demo Graph
// Demonstrates:
//   1. Public historical root (:MasterPerson {isRootPublic: true})
//   2. Multi-variant non-destructive :ProfileClaim conflict ("Боржигон" vs "Сартуул")
//   3. Reified :ParentageFact with attached :Evidence and :LegalResolution
//   4. Active fast-projection [:PARENT_OF] edge for millisecond kinship traversal

// Ancestor contested by two branches (synthetic UUIDv7-like IDs for demo)
MERGE (anc:MasterPerson {uuid: '01940000-0000-7000-8000-000000000001'})
SET anc.status = 'HISTORICAL_HERITAGE',
    anc.gender = 'MALE',
    anc.birthYearApprox = 1890,
    anc.isRootPublic = true,
    anc.accessLevel = 1;

// Branch A claim ("Боржигон" — Батын салбар)
MERGE (claimA:ProfileClaim {claimId: '01940000-0000-7000-8100-000000000001'})
SET claimA.branchId = '11111111-1111-4111-8111-111111111111',
    claimA.fullName = 'Дорж',
    claimA.clanName = 'Боржигон',
    claimA.birthPlaceCode = 'MN-063-01-01';
MERGE (claimA)-[:CLAIM_FOR]->(anc);

// Branch B claim ("Сартуул" — Сараагийн салбар)
MERGE (claimB:ProfileClaim {claimId: '01940000-0000-7000-8100-000000000002'})
SET claimB.branchId = '22222222-2222-4222-8222-222222222222',
    claimB.fullName = 'Дорж',
    claimB.clanName = 'Сартуул',
    claimB.birthPlaceCode = 'MN-063-01-01';
MERGE (claimB)-[:CLAIM_FOR]->(anc);

// Descendant node (child, birthYearApprox 1920)
MERGE (child:MasterPerson {uuid: '01940000-0000-7000-8000-000000000002'})
SET child.status = 'DECEASED',
    child.gender = 'MALE',
    child.birthYearApprox = 1920,
    child.isRootPublic = false,
    child.accessLevel = 2;

MERGE (claimChild:ProfileClaim {claimId: '01940000-0000-7000-8100-000000000003'})
SET claimChild.branchId = '11111111-1111-4111-8111-111111111111',
    claimChild.fullName = 'Бат',
    claimChild.clanName = 'Боржигон',
    claimChild.birthPlaceCode = 'MN-063-01-01';
MERGE (claimChild)-[:CLAIM_FOR]->(child);

// Grandchild node (living, birthYearApprox 1952)
MERGE (grandchild:MasterPerson {uuid: '01940000-0000-7000-8000-000000000003'})
SET grandchild.status = 'ALIVE',
    grandchild.gender = 'MALE',
    grandchild.birthYearApprox = 1952,
    grandchild.isRootPublic = false,
    grandchild.accessLevel = 2;

// Reified ParentageFact (anc -> child) with state archive evidence & legal lock
MERGE (f1:ParentageFact {factId: '01940000-0000-7000-8200-000000000001'})
SET f1.biological = true,
    f1.status = 'ACTIVE',
    f1.isLegallyLocked = true,
    f1.validFrom = datetime('2026-01-01T00:00:00Z'),
    f1.validUntil = null;
MERGE (anc)-[:AS_PARENT]->(f1)-[:AS_CHILD]->(child);

// Fast projection edge for ACTIVE parentage (used by kinship shortest-path)
MERGE (anc)-[p1:PARENT_OF {factId: '01940000-0000-7000-8200-000000000001'}]->(child)
SET p1.biological = true,
    p1.status = 'ACTIVE',
    p1.isLegallyLocked = true;

// Reified ParentageFact (child -> grandchild)
MERGE (f2:ParentageFact {factId: '01940000-0000-7000-8200-000000000002'})
SET f2.biological = true,
    f2.status = 'ACTIVE',
    f2.isLegallyLocked = false,
    f2.validFrom = datetime('2026-01-01T00:00:00Z'),
    f2.validUntil = null;
MERGE (child)-[:AS_PARENT]->(f2)-[:AS_CHILD]->(grandchild);
MERGE (child)-[p2:PARENT_OF {factId: '01940000-0000-7000-8200-000000000002'}]->(grandchild)
SET p2.biological = true,
    p2.status = 'ACTIVE',
    p2.isLegallyLocked = false;

// Evidence (1925 National Central Archive census reference)
MERGE (ev1:Evidence {evidenceId: '01940000-0000-7000-8300-000000000001'})
SET ev1.type = 'STATE_ARCHIVE',
    ev1.fileHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    ev1.uri = 'archives/1925/census-sample-001.avif',
    ev1.confidenceWeight = 0.95;
MERGE (ev1)-[:SUPPORTS]->(f1);
MERGE (ev1)-[:SUPPORTS]->(claimA);

// Evidence (Oral testimony supporting Branch B)
MERGE (ev2:Evidence {evidenceId: '01940000-0000-7000-8300-000000000002'})
SET ev2.type = 'ORAL_TESTIMONY',
    ev2.fileHash = '0000000000000000000000000000000000000000000000000000000000000002',
    ev2.uri = 'branches/sartuul/testimony-001.avif',
    ev2.confidenceWeight = 0.35;
MERGE (ev2)-[:SUPPORTS]->(claimB);

// Court decree enforcing f1
MERGE (lr1:LegalResolution {resolutionId: '01940000-0000-7000-8400-000000000001'})
SET lr1.courtJurisdiction = 'MN-UB-Bayangol-Civil-1',
    lr1.decreeNumber = 'DEMO-2026-0001',
    lr1.verdictDate = date('2026-02-15'),
    lr1.sealSignature = 'DEMO_SIGNATURE_VERIFY_VIA_PKI';
MERGE (lr1)-[:ENFORCED_BY]->(f1);
