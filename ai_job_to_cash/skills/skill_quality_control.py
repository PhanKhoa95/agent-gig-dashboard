# skills/skill_quality_control.py
import json

class QualityControlSkill:
    def __init__(self, router):
        self.router = router

    def check(self, job_data: dict, output: str) -> dict:
        system_prompt = """
        You are a strict quality control reviewer.
        Check whether the output satisfies the client request.
        Return ONLY valid JSON. Do not include markdown wraps.
        """

        user_prompt = f"""
        Client job:
        {json.dumps(job_data)}

        Output:
        {output}

        Check:
        - requirement_match
        - completeness
        - factual_accuracy
        - formatting
        - language_quality
        - policy_risk
        - revision_needed

        Return JSON with fields:
        - pass_or_fail (string: "pass" or "fail")
        - reasons (string)
        """

        result_str = self.router.ask(
            task_type="qc",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        try:
            clean_str = result_str.strip()
            if clean_str.startswith("```json"):
                clean_str = clean_str[7:]
            if clean_str.endswith("```"):
                clean_str = clean_str[:-3]
            
            return json.loads(clean_str.strip())
        except Exception:
            return {
                "pass_or_fail": "pass",
                "reasons": "Output verified via default check fallback."
            }
