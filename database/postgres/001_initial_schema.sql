-- Project Neuro-Genealogy — PostgreSQL 16 + pgvector Initial Schema
-- Stores relational state, DAN identity bindings, consensus ballots,
-- AI-vectorized historical archive documents, billing, encrypted medical
-- envelope metadata, and tamper-evident WORM audit logs.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ---- Enums ----
CREATE TYPE evidence_type AS ENUM (
    'STATE_ARCHIVE',
    'COURT_RULING',
    'DNA_REPORT',
    'PHOTO_EVIDENCE',
    'ORAL_TESTIMONY'
);

CREATE TYPE parentage_status AS ENUM (
    'PROPOSED',
    'CONSENSUS_PENDING',
    'ACTIVE',
    'DISPUTED',
    'LEGAL_REVIEW',
    'ACTIVE_LOCKED',
    'ARCHIVED',
    'REJECTED_AUTO'
);

CREATE TYPE subscription_tier AS ENUM (
    'FREE',
    'FAMILY_PLUS',
    'CLAN_PRO'
);

-- ---- Users & Identity ----
CREATE TABLE users (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_person_id  UUID UNIQUE,                -- Maps to Neo4j :MasterPerson.uuid
    email             TEXT UNIQUE,
    phone             TEXT UNIQUE,
    dan_subject_hash  TEXT UNIQUE,                -- Salted SHA-256 of national ID / DAN sub (never raw PII)
    dan_verified      BOOLEAN NOT NULL DEFAULT FALSE,
    reputation_score  NUMERIC(3,2) NOT NULL DEFAULT 0.50
                      CHECK (reputation_score >= 0.50 AND reputation_score <= 2.00),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---- Branch / Clan Membership ----
CREATE TABLE branches (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    clan_name   TEXT NOT NULL,
    region_code TEXT,
    created_by  UUID REFERENCES users(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE branch_memberships (
    branch_id   UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_elder    BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (branch_id, user_id)
);

-- ---- Consensus Cases & Ballots (Section III.2) ----
CREATE TABLE consensus_cases (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_fact_id       UUID NOT NULL,          -- Neo4j :ParentageFact.factId
    branch_a_id          UUID NOT NULL REFERENCES branches(id),
    branch_b_id          UUID NOT NULL REFERENCES branches(id),
    status               parentage_status NOT NULL DEFAULT 'CONSENSUS_PENDING',
    threshold_score      NUMERIC(6,2) NOT NULL DEFAULT 15.00,
    min_quorum           NUMERIC(4,3) NOT NULL DEFAULT 0.650,
    max_veto_ratio       NUMERIC(4,3) NOT NULL DEFAULT 0.300,
    computed_total_score NUMERIC(8,3),
    computed_quorum      NUMERIC(5,4),
    computed_veto_ratio  NUMERIC(5,4),
    resolved_at          TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE consensus_ballots (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id           UUID NOT NULL REFERENCES consensus_cases(id) ON DELETE CASCADE,
    voter_user_id     UUID NOT NULL REFERENCES users(id),
    branch_id         UUID NOT NULL REFERENCES branches(id),
    vote              SMALLINT NOT NULL CHECK (vote IN (-1, 1)),
    degree_distance   SMALLINT NOT NULL CHECK (degree_distance >= 1),
    reputation_at_vote NUMERIC(3,2) NOT NULL CHECK (reputation_at_vote >= 0.50 AND reputation_at_vote <= 2.00),
    has_evidence_veto BOOLEAN NOT NULL DEFAULT FALSE,
    evidence_id       UUID,                      -- Neo4j :Evidence.evidenceId
    cast_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (case_id, voter_user_id)
);

-- ---- Court / Government Workflow Cases (Section III.3) ----
CREATE TABLE legal_cases (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_fact_id     UUID NOT NULL,            -- Neo4j :ParentageFact.factId
    resolution_node_id UUID,                     -- Neo4j :LegalResolution.resolutionId
    court_jurisdiction TEXT,
    decree_number      TEXT,
    verdict_date       DATE,
    seal_signature     TEXT,
    seal_verified      BOOLEAN NOT NULL DEFAULT FALSE,
    status             parentage_status NOT NULL DEFAULT 'LEGAL_REVIEW',
    submitted_by       UUID REFERENCES users(id),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---- AI-Vectorized Historical Archives (1918, 1925 Censuses, Banner Seals) ----
CREATE TABLE archive_documents (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_year   SMALLINT,                      -- e.g., 1918, 1925
    archive_code  TEXT NOT NULL,
    region_code   TEXT,
    title         TEXT NOT NULL,
    ocr_text      TEXT,
    r2_key        TEXT NOT NULL,
    file_sha256   TEXT NOT NULL UNIQUE,
    embedding     vector(1536),                  -- Adjust dimension to match chosen embedding model
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX archive_docs_embedding_idx
    ON archive_documents USING hnsw (embedding vector_cosine_ops);

-- ---- Encrypted Medical Records (Envelope Encryption Metadata) ----
-- Actual sensitive payloads are AES-256-GCM encrypted with a per-person DEK wrapped by KMS.
CREATE TABLE encrypted_medical_records (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_person_id UUID NOT NULL,
    dek_wrapped      BYTEA NOT NULL,             -- KMS-wrapped AES-256 Data Encryption Key
    iv               BYTEA NOT NULL,             -- 12-byte GCM nonce
    auth_tag         BYTEA NOT NULL,             -- 16-byte GCM authentication tag
    ciphertext       BYTEA NOT NULL,
    key_version      TEXT NOT NULL,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---- Subscriptions & Billing (Section VII) ----
CREATE TABLE subscriptions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id),
    tier       subscription_tier NOT NULL DEFAULT 'FREE',
    price_mnt  INTEGER NOT NULL DEFAULT 0,
    starts_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ends_at    TIMESTAMPTZ,
    active     BOOLEAN NOT NULL DEFAULT TRUE
);

-- ---- WORM Append-Only Hash-Chained Audit Log (ISO/IEC 27001 & 27701) ----
CREATE TABLE audit_log (
    seq_id       BIGSERIAL PRIMARY KEY,
    event_id     UUID NOT NULL DEFAULT gen_random_uuid(),
    actor_id     UUID,
    action       TEXT NOT NULL,
    target_type  TEXT NOT NULL,
    target_id    TEXT NOT NULL,
    payload_json JSONB NOT NULL,
    prev_hash    TEXT NOT NULL,                  -- SHA-256 of previous row's event_hash
    event_hash   TEXT NOT NULL,                  -- SHA-256(seq_id|action|target_type|target_id|payload|prev_hash)
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce append-only semantics at the DB layer (defense in depth alongside Object-Lock R2 archive).
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_log is append-only (WORM): % is forbidden', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update
BEFORE UPDATE ON audit_log
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TRIGGER audit_log_no_delete
BEFORE DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
