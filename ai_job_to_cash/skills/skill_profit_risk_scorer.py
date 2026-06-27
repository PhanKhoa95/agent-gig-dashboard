# skills/skill_profit_risk_scorer.py
import json

class ProfitRiskScorerSkill:
    def __init__(self, router):
        self.router = router

    def score(self, job_data: dict, ai_policy: dict) -> dict:
        system_prompt = """
        You score freelance jobs for an AI-assisted work system.
        Return ONLY valid JSON with fields: job_score (integer), estimated_hours (float), expected_profit (float), apply_recommendation (boolean), reason (string).
        Do not include markdown wraps.
        """

        user_prompt = f"""
        Job:
        {json.dumps(job_data)}

        AI policy:
        {json.dumps(ai_policy)}

        Score this job from 0 to 100 using:
        - AI allowed: 20
        - AI can complete fast: 20
        - clear requirement: 15
        - good budget: 15
        - reasonable deadline: 10
        - low communication need: 10
        - low dispute risk: 10

        If AI policy specifies ai_allowed is false, job_score must be 0 and apply_recommendation false.
        """

        result_str = self.router.ask(
            task_type="scorer",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        try:
            clean_str = result_str.strip()
            if clean_str.startswith("```json"):
                clean_str = clean_str[7:]
            if clean_str.endswith("```"):
                clean_str = clean_str[:-3]
            
            data = json.loads(clean_str.strip())
            return data
        except Exception:
            # Fallback based on simple logic
            is_allowed = ai_policy.get("ai_allowed", True)
            score = 80 if is_allowed else 0
            return {
                "job_score": score,
                "estimated_hours": 4.0,
                "expected_profit": 50.0,
                "apply_recommendation": is_allowed,
                "reason": "Calculated score via basic parser fallback."
            }
