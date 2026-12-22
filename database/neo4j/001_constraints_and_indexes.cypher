// Project Neuro-Genealogy — Neo4j 5 Constraints & Indexes
//
// IMPORTANT SCHEMA DECISION (ADR-001 — Edge Reification):
// The original specification models:
//   (:Evidence)-[:SUPPORTS]->(:PARENT_OF)
//   (:LegalResolution)-[:ENFORCED_BY]->(:PARENT_OF)
// Standard Neo4j/Cypher property graphs do NOT support edges targeting edges.
// We reify parentage links as :ParentageFact nodes:
//   (p:MasterPerson)-[:AS_PARENT]->(f:ParentageFact)-[:AS_CHILD]->(c:MasterPerson)
//   (e:Evidence)-[:SUPPORTS]->(f:ParentageFact)
//   (l:LegalResolution)-[:ENFORCED_BY]->(f:ParentageFact)
//
// A fast projection edge (:MasterPerson)-[:PARENT_OF {factId, biological, status}]->(:MasterPerson)
// may also be maintained ONLY for ACTIVE facts to optimize shortest-path / 9-gen consanguinity scans.

// ---- Uniqueness Constraints ----
CREATE CONSTRAINT master_person_uuid IF NOT EXISTS
FOR (p:MasterPerson) REQUIRE p.uuid IS UNIQUE;

CREATE CONSTRAINT profile_claim_id IF NOT EXISTS
FOR (c:ProfileClaim) REQUIRE c.claimId IS UNIQUE;

CREATE CONSTRAINT parentage_fact_id IF NOT EXISTS
FOR (f:ParentageFact) REQUIRE f.factId IS UNIQUE;

CREATE CONSTRAINT evidence_id IF NOT EXISTS
FOR (e:Evidence) REQUIRE e.evidenceId IS UNIQUE;

CREATE CONSTRAINT legal_resolution_id IF NOT EXISTS
FOR (l:LegalResolution) REQUIRE l.resolutionId IS UNIQUE;

// ---- Lookup & Traversal Indexes ----
CREATE INDEX master_person_status IF NOT EXISTS
FOR (p:MasterPerson) ON (p.status);

CREATE INDEX master_person_root_public IF NOT EXISTS
FOR (p:MasterPerson) ON (p.isRootPublic);

CREATE INDEX master_person_access_level IF NOT EXISTS
FOR (p:MasterPerson) ON (p.accessLevel);

CREATE INDEX master_person_birth_year IF NOT EXISTS
FOR (p:MasterPerson) ON (p.birthYearApprox);

CREATE INDEX profile_claim_branch IF NOT EXISTS
FOR (c:ProfileClaim) ON (c.branchId);

CREATE INDEX profile_claim_clan IF NOT EXISTS
FOR (c:ProfileClaim) ON (c.clanName);

CREATE FULLTEXT INDEX profile_claim_name_ft IF NOT EXISTS
FOR (c:ProfileClaim) ON EACH [c.fullName, c.clanName];

CREATE INDEX parentage_fact_status IF NOT EXISTS
FOR (f:ParentageFact) ON (f.status);

CREATE INDEX parentage_fact_valid_until IF NOT EXISTS
FOR (f:ParentageFact) ON (f.validUntil);

CREATE INDEX evidence_type IF NOT EXISTS
FOR (e:Evidence) ON (e.type);

CREATE INDEX evidence_hash IF NOT EXISTS
FOR (e:Evidence) ON (e.fileHash);

CREATE INDEX legal_resolution_decree IF NOT EXISTS
FOR (l:LegalResolution) ON (l.decreeNumber);
