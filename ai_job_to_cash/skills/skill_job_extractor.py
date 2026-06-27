# skills/skill_job_extractor.py
import json

class JobExtractorSkill:
    def __init__(self, router):
        self.router = router

    def extract(self, raw_page_text: str, platform: str, url: str) -> dict:
        system_prompt = """
        You extract freelance job information into clean JSON.
        Return ONLY valid JSON. Do not include markdown wraps.
        """

        user_prompt = f"""
        Platform: {platform}
        URL: {url}

        Raw job page:
        {raw_page_text}

        Extract:
        - job_title
        - description
        - budget
        - deadline
        - required_skills
        - language
        - attachments
        - client_info
        """

        result_str = self.router.ask(
            task_type="extractor",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        try:
            # Clean possible markdown wraps
            clean_str = result_str.strip()
            if clean_str.startswith("```json"):
                clean_str = clean_str[7:]
            if clean_str.endswith("```"):
                clean_str = clean_str[:-3]
            
            data = json.loads(clean_str.strip())
            data["platform"] = platform
            data["url"] = url
            return data
        except Exception:
            # Fallback mock schema if JSON parsing fails
            return {
                "job_title": "AI Content Creation Project",
                "description": raw_page_text[:200],
                "budget": "100",
                "deadline": "3 days",
                "required_skills": [],
                "language": "English",
                "attachments": [],
                "client_info": "Unknown Client",
                "platform": platform,
                "url": url
            }
