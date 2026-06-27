# main.py
import sys
import os

# Add directory and skills folder to sys.path to enable clean imports
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.append(current_dir)
sys.path.append(os.path.join(current_dir, "skills"))

from router_client import RouterClient
from skill_policy_guard import PolicyGuardSkill
from skill_job_extractor import JobExtractorSkill
from skill_ai_allowed_detector import AIAllowedDetectorSkill
from skill_profit_risk_scorer import ProfitRiskScorerSkill
from skill_proposal_generator import ProposalGeneratorSkill
from skill_human_approval import HumanApprovalSkill

def run_pipeline(raw_page_text: str, platform: str, url: str):
    router = RouterClient()

    policy_guard = PolicyGuardSkill()
    extractor = JobExtractorSkill(router)
    ai_detector = AIAllowedDetectorSkill(router)
    scorer = ProfitRiskScorerSkill(router)
    proposal_gen = ProposalGeneratorSkill(router)
    approval = HumanApprovalSkill()

    guard_result = policy_guard.check_job_text(raw_page_text)
    if not guard_result["allowed"]:
        return {
            "status": "skipped",
            "reason": guard_result
        }

    job_data = extractor.extract(raw_page_text, platform, url)
    ai_policy = ai_detector.detect(job_data)
    score_data = scorer.score(job_data, ai_policy)
    proposal = proposal_gen.generate(job_data, score_data)

    approval_request = approval.request_approval(
        action_type="send_proposal",
        payload=proposal
    )

    return {
        "status": "success",
        "job_data": job_data,
        "ai_policy": ai_policy,
        "score_data": score_data,
        "proposal": proposal,
        "approval": approval_request
    }

if __name__ == "__main__":
    sample_text = """
    Need AI-assisted blog writer for 5 product descriptions.
    ChatGPT or AI tools are acceptable, but final text must be edited.
    Budget: $50.
    """

    result = run_pipeline(
        raw_page_text=sample_text,
        platform="Freelancer",
        url="https://example.com/job/123"
    )

    print("--- PIPELINE RUN RESULT ---")
    import json
    print(json.dumps(result, indent=2, ensure_ascii=False))
