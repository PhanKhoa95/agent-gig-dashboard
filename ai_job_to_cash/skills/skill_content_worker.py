# skills/skill_content_worker.py

class ContentWorkerSkill:
    def __init__(self, router):
        self.router = router

    def run(self, brief: str, content_type: str, tone: str) -> dict:
        system_prompt = """
        You create high-quality marketing/content drafts.
        Be clear, useful, and avoid fake claims.
        """

        user_prompt = f"""
        Content type: {content_type}
        Tone: {tone}

        Brief:
        {brief}

        Create final content with:
        - strong hook
        - clear body
        - call to action if appropriate
        """

        content = self.router.ask(
            task_type="content",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        return {
            "output_text": content.strip(),
            "status": "draft_completed"
        }
