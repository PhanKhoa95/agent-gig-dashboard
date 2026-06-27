# skills/skill_work_classifier.py
import json

class WorkClassifierSkill:
    def __init__(self, router):
        self.router = router

    def classify(self, job_data: dict) -> dict:
        system_prompt = """
        Classify the freelance task type.
        Return ONLY valid JSON. Do not include markdown wraps.
        """

        user_prompt = f"""
        Job:
        {json.dumps(job_data)}

        Classify into one of:
        - translation
        - summarization
        - content_writing
        - presentation
        - data_cleaning
        - research
        - automation
        - coding
        - other

        Return JSON with fields:
        - task_type
        - required_inputs (list of strings)
        - expected_outputs (list of strings)
        """

        result_str = self.router.ask(
            task_type="classifier",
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
                "task_type": "other",
                "required_inputs": ["raw_data"],
                "expected_outputs": ["processed_result"]
            }
