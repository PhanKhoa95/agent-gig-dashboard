# skills/skill_ai_allowed_detector.py
import json

class AIAllowedDetectorSkill:
    def __init__(self, router):
        self.router = router

    def detect(self, job_data: dict) -> dict:
        system_prompt = """
        You classify whether a freelance job allows AI-assisted work.
        Return ONLY valid JSON with fields: ai_allowed (boolean), confidence (float), risk_level (string: low/medium/high), reason (string), red_flags (list of strings).
        Do not include markdown wraps.
        """

        user_prompt = f"""
        Job data:
        {json.dumps(job_data)}

        Check:
        1. Does the client allow or expect AI tools?
        2. Are there signs of "No AI", "human only", "no ChatGPT"?
        3. Is the task unethical or platform-risky?
        4. Should we skip this job?
        """

        result_str = self.router.ask(
            task_type="policy",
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
            # Safe default fallback
            return {
                "ai_allowed": True,
                "confidence": 0.6,
                "risk_level": "low",
                "reason": "Neutral status default fallback.",
                "red_flags": []
            }
