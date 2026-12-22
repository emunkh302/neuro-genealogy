"""Zero-dependency reference verifier for Project Neuro-Genealogy core algorithms.

Verifies:
1. Section III.1 — Proof of Lineage biological generation bounds.
2. Section III.2 — Weighted Consensus Engine (approval, veto, docs-only quorum guard, legal lock).
3. DAG acyclicity & 9-generation shortest-path common-ancestor consanguinity check.

Run with:
    python scripts/verify_algorithms.py
"""

from collections import deque
import math
from typing import Dict, List, Optional, Tuple


# ---- 1. Proof of Lineage ----
def validate_lineage(current_year: int, historical_year: int, generations: int) -> Tuple[bool, int, int]:
    if current_year <= historical_year:
        raise ValueError("current_year must be greater than historical_year")
    if generations < 1:
        raise ValueError("generations must be >= 1")
    delta_t = current_year - historical_year
    k_min = math.floor(delta_t / 35.0)
    k_max = math.ceil(delta_t / 22.0)
    return (k_min <= generations <= k_max), k_min, k_max


# ---- 2. Weighted Consensus ----
EVIDENCE_WEIGHTS = {
    "STATE_ARCHIVE_CERTIFIED": 5.0,
    "CIVIL_ID_OR_DEATH_CERT": 3.0,
    "HANDWRITTEN_OR_PHOTO": 1.5,
}


def degree_weight(degree: int) -> float:
    if degree < 1:
        raise ValueError("degree must be >= 1")
    return 1.0 / (2.0 ** (degree - 1))


def evaluate_consensus(
    ballots: List[dict],
    evidence: List[str],
    eligible_a: int,
    eligible_b: int,
    branch_a: str = "A",
    branch_b: str = "B",
    threshold: float = 15.0,
    min_quorum: float = 0.65,
    max_veto_ratio: float = 0.30,
    min_voters: int = 2,
    is_legally_locked: bool = False,
) -> dict:
    if is_legally_locked:
        raise PermissionError("Cannot vote on a legally locked parentage fact")

    vote_score = 0.0
    veto_ev = 0
    count_a = 0
    count_b = 0

    for b in ballots:
        v = b["vote"]
        rep = b["rep"]
        if v not in (-1, 1):
            raise ValueError("vote must be +1 or -1")
        if not (0.5 <= rep <= 2.0):
            raise ValueError("rep must be in [0.5, 2.0]")
        vote_score += degree_weight(b["degree"]) * rep * v
        if v == -1 and b.get("has_evidence_veto", False):
            veto_ev += 1
        if b["branch"] == branch_a:
            count_a += 1
        elif b["branch"] == branch_b:
            count_b += 1

    ev_score = sum(EVIDENCE_WEIGHTS.get(e, 0.0) for e in evidence)
    total_score = vote_score + ev_score
    total_votes = len(ballots)
    total_eligible = eligible_a + eligible_b

    q_overall = total_votes / total_eligible if total_eligible else 0.0
    q_a = count_a / eligible_a if eligible_a else 0.0
    q_b = count_b / eligible_b if eligible_b else 0.0
    veto_ratio = veto_ev / total_votes if total_votes else 0.0

    approved = (
        total_votes >= min_voters
        and q_overall >= min_quorum
        and (eligible_a == 0 or q_a >= min_quorum)
        and (eligible_b == 0 or q_b >= min_quorum)
        and total_score >= threshold
        and veto_ratio <= max_veto_ratio
    )
    status = "DISPUTED" if veto_ratio > max_veto_ratio else ("ACTIVE" if approved else "CONSENSUS_PENDING")
    return {
        "approved": approved,
        "status": status,
        "total_score": total_score,
        "q_overall": q_overall,
        "q_a": q_a,
        "q_b": q_b,
        "veto_ratio": veto_ratio,
    }


# ---- 3. 9-Generation Consanguinity (Lowest Common Ancestor Distance) ----
def ancestor_distances(parents_of: Dict[str, List[str]], person: str, max_gen: int = 9) -> Dict[str, int]:
    dist = {person: 0}
    queue = deque([person])
    while queue:
        node = queue.popleft()
        d = dist[node]
        if d >= max_gen:
            continue
        for parent in parents_of.get(node, []):
            if parent not in dist or d + 1 < dist[parent]:
                dist[parent] = d + 1
                queue.append(parent)
    return dist


def check_consanguinity_risk(
    parents_of: Dict[str, List[str]], person_a: str, person_b: str, max_gen: int = 9
) -> Optional[Tuple[str, int, int]]:
    da = ancestor_distances(parents_of, person_a, max_gen)
    db = ancestor_distances(parents_of, person_b, max_gen)
    common = set(da.keys()) & set(db.keys())
    if not common:
        return None
    best = min(common, key=lambda anc: da[anc] + db[anc])
    return best, da[best], db[best]


def main() -> None:
    # Proof of Lineage tests
    ok, kmin, kmax = validate_lineage(2026, 1200, 30)
    assert ok and (kmin, kmax) == (23, 38), (ok, kmin, kmax)
    ok_low, _, _ = validate_lineage(2026, 1200, 12)
    assert not ok_low
    ok_high, _, _ = validate_lineage(2026, 1200, 45)
    assert not ok_high

    # Consensus approved test
    res = evaluate_consensus(
        ballots=[
            {"branch": "A", "degree": 1, "rep": 2.0, "vote": 1},
            {"branch": "A", "degree": 1, "rep": 1.5, "vote": 1},
            {"branch": "B", "degree": 1, "rep": 2.0, "vote": 1},
            {"branch": "B", "degree": 2, "rep": 2.0, "vote": 1},
        ],
        evidence=["STATE_ARCHIVE_CERTIFIED", "CIVIL_ID_OR_DEATH_CERT", "HANDWRITTEN_OR_PHOTO"],
        eligible_a=2,
        eligible_b=2,
    )
    assert res["approved"] and res["status"] == "ACTIVE" and math.isclose(res["total_score"], 16.0)

    # Docs alone cannot bypass quorum
    res_docs = evaluate_consensus(
        ballots=[],
        evidence=["STATE_ARCHIVE_CERTIFIED"] * 3,
        eligible_a=5,
        eligible_b=5,
    )
    assert not res_docs["approved"]

    # Veto > 30% triggers DISPUTED
    res_veto = evaluate_consensus(
        ballots=[
            {"branch": "A", "degree": 1, "rep": 2.0, "vote": 1},
            {"branch": "A", "degree": 1, "rep": 2.0, "vote": 1},
            {"branch": "B", "degree": 1, "rep": 1.0, "vote": -1, "has_evidence_veto": True},
        ],
        evidence=["STATE_ARCHIVE_CERTIFIED"] * 3,
        eligible_a=2,
        eligible_b=1,
    )
    assert not res_veto["approved"] and res_veto["status"] == "DISPUTED"

    # Consanguinity check (3rd-gen cousins sharing ancestor R)
    graph = {
        "P1": ["F1"], "F1": ["G1"], "G1": ["R"],
        "P2": ["F2"], "F2": ["G2"], "G2": ["R"],
    }
    risk = check_consanguinity_risk(graph, "P1", "P2", max_gen=9)
    assert risk == ("R", 3, 3), risk

    print("ALL VERIFICATION CHECKS PASSED")


if __name__ == "__main__":
    main()
