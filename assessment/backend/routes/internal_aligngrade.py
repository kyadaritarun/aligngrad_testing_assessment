"""Server-to-server internal endpoints for AlignGrad skill assessment launch & result sync."""

from __future__ import annotations

import secrets
import sys
from datetime import timedelta

from fastapi import APIRouter, Depends, Header, HTTPException

from core import config, database, security
from core.schemas import AlignGradeLaunchIn
from routes import invites, questions, skills
from services import ai_agent, aligngrade_sync, attempt_service

router = APIRouter()


def _require_internal_key_dep(x_internal_key: str | None = Header(default=None)) -> None:
    aligngrade_sync.require_internal_key(x_internal_key)


@router.post("/api/internal/aligngrade/launch", dependencies=[Depends(_require_internal_key_dep)])
def launch_aligngrade_assessment(body: AlignGradeLaunchIn) -> dict[str, object]:

    profile_id = body.profileId.strip().lower() or "hiring"
    if profile_id not in config.PROFILES or profile_id == "practice":
        profile_id = "hiring"

    skill_raw = questions.normalize_skill_filter(body.skill)
    if not skill_raw:
        raise HTTPException(status_code=400, detail="Skill name is required")

    now = config.now_utc()
    expires_at = (now + timedelta(hours=body.expiresHours)).isoformat()

    with database.open_db() as conn:
        check_info = skills.analyze_skill_in_db(conn, skill_raw)
        exact = check_info.get("exactMatch")
        canonical = check_info.get("canonicalMatch")
        if exact and isinstance(exact, dict):
            skill_val = str(exact["skill"])
        elif canonical and isinstance(canonical, dict):
            skill_val = str(canonical["skill"])
        else:
            skill_val = skill_raw

        existing_invite = conn.execute(
            "SELECT * FROM invites WHERE external_source = 'aligngrade' AND external_launch_id = ?",
            (body.launchId.strip(),),
        ).fetchone()
        if existing_invite is not None:
            inv_token, inv_url = invites._sign_invite_row(existing_invite["code"], existing_invite["expires_at"])
            return {
                "code": existing_invite["code"],
                "inviteToken": inv_token,
                "launchUrl": inv_url,
                "skill": existing_invite["skill"] or skill_val,
                "questionCount": existing_invite["question_count"] or body.questionCount,
                "expiresAt": existing_invite["expires_at"],
            }

        code = f"AG-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
        email_val = body.candidateEmail.strip() if body.candidateEmail and body.candidateEmail.strip() else None
        conn.execute(
            """
            INSERT INTO invites (
              code, candidate_name, candidate_email, profile_id, skill, question_count,
              pass_score_percent, min_trust_score, starts_at, ref_shot, max_uses, used_count,
              revoked, created_at, expires_at,
              external_source, external_launch_id, external_user_id, external_reg_no,
              return_url, mcq_only, show_candidate_score
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 1, 0, 0, ?, ?, 'aligngrade', ?, ?, ?, ?, 1, 1)
            """,
            (
                code,
                body.candidateName.strip(),
                email_val,
                profile_id,
                skill_val,
                body.questionCount,
                round(float(body.passScorePercent), 1),
                int(body.minTrustScore),
                now.isoformat(),
                expires_at,
                body.launchId.strip(),
                body.externalUserId.strip(),
                body.externalRegNo.strip() if body.externalRegNo else None,
                body.returnUrl.strip(),
            ),
        )
        database.record_audit(
            conn,
            "aligngrade",
            "aligngrade_invite_created",
            code,
            f"Launch {body.launchId} for {body.candidateName.strip()} · skill {skill_val} ({body.questionCount} MCQs).",
        )
        available_mcqs = int(
            conn.execute(
                "SELECT COUNT(*) AS n FROM questions WHERE LOWER(skill) = LOWER(?) AND kind = 'choice' AND assigned_to IS NULL",
                (skill_val,),
            ).fetchone()["n"]
        )
        overrides = skills.load_ai_overrides(conn)
        ai_cfg = ai_agent.resolve_ai_config(overrides)
        conn.commit()

    # Pre-warm AI question bank in the background if fewer than requested MCQs exist.
    if available_mcqs < body.questionCount and ai_cfg.get("anyConfigured") and (
        "unittest" not in sys.modules or skills.AI_HTTP_POST is not None
    ):
        try:
            needed = max(body.questionCount - available_mcqs, min(body.questionCount, int(ai_cfg.get("defaultCount") or 10)))
            skills._enqueue_ai_job(skill_val, max(5, needed), actor="aligngrade_launch")
        except Exception:
            pass

    inv_token, inv_url = invites._sign_invite_row(code, expires_at)
    return {
        "code": code,
        "inviteToken": inv_token,
        "launchUrl": inv_url,
        "skill": skill_val,
        "questionCount": body.questionCount,
        "expiresAt": expires_at,
    }


@router.get("/api/internal/aligngrade/attempts/{attempt_id}", dependencies=[Depends(_require_internal_key_dep)])
def get_aligngrade_attempt_result(attempt_id: str) -> dict[str, object]:
    with database.open_db() as conn:
        attempt_service.close_if_expired(conn, attempt_id)
        payload = aligngrade_sync.build_result_payload(conn, attempt_id)
    if payload is None:
        raise HTTPException(status_code=404, detail="AlignGrad attempt not found")
    return {"found": True, **payload}


@router.get("/api/internal/aligngrade/launches/{launch_id}", dependencies=[Depends(_require_internal_key_dep)])
def get_aligngrade_launch_result(launch_id: str) -> dict[str, object]:
    clean_launch = launch_id.strip()
    with database.open_db() as conn:
        row = conn.execute(
            "SELECT id, status FROM attempts WHERE external_launch_id = ? ORDER BY started_at DESC LIMIT 1",
            (clean_launch,),
        ).fetchone()
        if row is None:
            inv = conn.execute(
                "SELECT code, used_count, expires_at FROM invites WHERE external_launch_id = ?",
                (clean_launch,),
            ).fetchone()
            if inv is None:
                raise HTTPException(status_code=404, detail="AlignGrad launch not found")
            return {"found": False, "launchId": clean_launch, "status": "LAUNCHED", "inviteCode": inv["code"]}
        attempt_id = str(row["id"])
        attempt_service.close_if_expired(conn, attempt_id)
        payload = aligngrade_sync.build_result_payload(conn, attempt_id)
    if payload is None:
        return {"found": False, "launchId": clean_launch, "status": "LAUNCHED"}
    return {"found": True, **payload}
