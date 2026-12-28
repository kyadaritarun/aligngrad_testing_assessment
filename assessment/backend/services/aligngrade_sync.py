"""Server-to-server AlignGrad launch validation, rating scaling, and webhook synchronization."""

from __future__ import annotations

import hashlib
import hmac
import json
import math
import sys
from threading import Thread

import httpx
from fastapi import HTTPException

from core import config, database
from services import hiring_service

ALIGNGRADE_HTTP_POST = None  # Injectable transport (url, headers, payload) for unit tests


def require_internal_key(provided: str | None) -> None:
    expected = config.INTERNAL_ALIGNGRADE_KEY
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="Internal AlignGrad key (INTERNAL_ALIGNGRADE_KEY) is not configured on this server.",
        )
    if not provided or not hmac.compare_digest(provided.strip().encode("utf-8"), expected.encode("utf-8")):
        raise HTTPException(status_code=401, detail="Unauthorized internal request.")


def compute_skill_rating(overall_percent: float | None) -> int | None:
    """Matches AlignGrad's 1-10 skill scale: 0% -> 1/10, 50% -> 5/10, 100% -> 10/10."""
    if overall_percent is None:
        return None
    pct = max(0.0, min(100.0, float(overall_percent)))
    rounded = int(math.floor((pct / 10.0) + 0.5))
    return max(1, min(10, rounded))


def compute_passed(
    overall_percent: float | None,
    pass_score_percent: float,
    min_trust_score: int,
    trust_score: int,
    status: str,
) -> bool:
    if status in {"in_progress", "terminated"} or overall_percent is None:
        return False
    return float(overall_percent) >= float(pass_score_percent) and int(trust_score) >= int(min_trust_score)


def _signed_headers(body_bytes: bytes) -> dict[str, str]:
    headers = {
        "Content-Type": "application/json",
        "X-Internal-Key": config.INTERNAL_ALIGNGRADE_KEY,
    }
    if config.INTERNAL_ALIGNGRADE_KEY:
        sig = hmac.new(
            config.INTERNAL_ALIGNGRADE_KEY.encode("utf-8"),
            body_bytes,
            hashlib.sha256,
        ).hexdigest()
        headers["X-Webhook-Signature"] = sig
    return headers


def _post_webhook(path: str, payload: dict[str, object]) -> bool:
    base = config.ALIGNGRADE_API_URL
    if not base and ALIGNGRADE_HTTP_POST is None:
        return False
    target_base = base or "http://127.0.0.1:5001/api"
    url = f"{target_base}{path}"
    raw_bytes = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    headers = _signed_headers(raw_bytes)

    if ALIGNGRADE_HTTP_POST is not None:
        ALIGNGRADE_HTTP_POST(url, headers, payload)
        return True

    if not config.INTERNAL_ALIGNGRADE_KEY:
        return False

    try:
        res = httpx.post(url, content=raw_bytes, headers=headers, timeout=10.0)
        return 200 <= res.status_code < 300
    except Exception:
        return False


def build_result_payload(conn, attempt_id: str) -> dict[str, object] | None:  # type: ignore[no-untyped-def]
    from services import attempt_service

    attempt = attempt_service.load_attempt(conn, attempt_id, include_shot=False, include_results=True)
    if attempt.externalSource != "aligngrade" or not attempt.externalLaunchId:
        return None
    row = conn.execute(
        "SELECT external_user_id, external_reg_no FROM attempts WHERE id = ?",
        (attempt_id,),
    ).fetchone()
    ext_user_id = str(row["external_user_id"]) if row and row["external_user_id"] else ""
    pct_val = round(float(attempt.overallPercent), 1) if attempt.overallPercent is not None else None
    rating = compute_skill_rating(pct_val)
    passed = compute_passed(
        pct_val,
        attempt.passScorePercent,
        attempt.minTrustScore,
        attempt.trustScore,
        attempt.status,
    )
    total_count = int(attempt.choiceCount or 0) + int(attempt.writtenCount or 0)
    topics_map: dict[str, dict[str, object]] = {}
    for item in attempt.answerSheet:
        tname = item.skill or attempt.skill or "General"
        bucket = topics_map.setdefault(tname, {"name": tname, "correct": 0, "total": 0})
        bucket["total"] = int(bucket["total"]) + 1
        if item.result == "correct":
            bucket["correct"] = int(bucket["correct"]) + 1

    return {
        "attemptId": attempt.id,
        "launchId": attempt.externalLaunchId,
        "externalUserId": ext_user_id,
        "externalRegNo": attempt.externalRegNo,
        "candidateName": attempt.candidateName,
        "skillName": attempt.skill or "",
        "status": attempt.status,
        "percent": int(round(pct_val)) if pct_val is not None else None,
        "exactPercent": pct_val,
        "rating": rating,
        "correct": int(attempt.correct or 0),
        "total": total_count if total_count > 0 else int(attempt.choiceCount or 0),
        "passScorePercent": attempt.passScorePercent,
        "minTrustScore": attempt.minTrustScore,
        "passed": passed,
        "trustScore": attempt.trustScore,
        "riskLevel": attempt.riskLevel,
        "verdict": attempt.verdict,
        "verdictLabel": attempt.verdictLabel,
        "topics": list(topics_map.values()),
        "startedAt": attempt.startedAt,
        "submittedAt": attempt.submittedAt or config.now_iso(),
    }


def _dispatch_started_sync(attempt_id: str) -> None:
    with database.open_db() as conn:
        row = conn.execute(
            """
            SELECT id, skill, started_at, external_source, external_launch_id, external_user_id, external_reg_no
            FROM attempts WHERE id = ?
            """,
            (attempt_id,),
        ).fetchone()
    if row is None or row["external_source"] != "aligngrade" or not row["external_launch_id"]:
        return
    payload = {
        "attemptId": row["id"],
        "launchId": row["external_launch_id"],
        "externalUserId": row["external_user_id"] or "",
        "externalRegNo": row["external_reg_no"],
        "skillName": row["skill"] or "",
        "startedAt": row["started_at"],
    }
    _post_webhook("/internal/assessments/started", payload)


def _dispatch_completed_sync(attempt_id: str) -> None:
    with database.open_db() as conn:
        payload = build_result_payload(conn, attempt_id)
    if payload is None:
        return
    if _post_webhook("/internal/assessments/result", payload):
        with database.open_db() as conn:
            conn.execute(
                "UPDATE attempts SET webhook_synced_at = ? WHERE id = ?",
                (config.now_iso(), attempt_id),
            )
            conn.commit()


def notify_attempt_started(attempt_id: str) -> None:
    if "unittest" in sys.modules or ALIGNGRADE_HTTP_POST is not None:
        _dispatch_started_sync(attempt_id)
        return
    Thread(target=_dispatch_started_sync, args=(attempt_id,), daemon=True).start()


def notify_attempt_completed(attempt_id: str) -> None:
    if "unittest" in sys.modules or ALIGNGRADE_HTTP_POST is not None:
        _dispatch_completed_sync(attempt_id)
        return
    Thread(target=_dispatch_completed_sync, args=(attempt_id,), daemon=True).start()


def format_skill_summary(conn, row) -> dict[str, object]:  # type: ignore[no-untyped-def]
    """Computes candidate-safe summary fields (never exposes answer key) for closed AlignGrad sittings."""
    default_pass_pct, default_min_trust = hiring_service.get_cutoff_settings(conn)
    keys = row.keys()
    pass_pct = (
        float(row["pass_score_percent"])
        if "pass_score_percent" in keys and row["pass_score_percent"] is not None
        else default_pass_pct
    )
    min_trust = (
        int(row["min_trust_score"])
        if "min_trust_score" in keys and row["min_trust_score"] is not None
        else default_min_trust
    )
    pct = hiring_service.compute_overall_percent(row["correct"], row["choice_count"], None, 0)
    return {
        "overallPercent": pct,
        "rating": compute_skill_rating(pct),
        "passScorePercent": pass_pct,
        "minTrustScore": min_trust,
    }
