# skills/skill_slide_worker.py

class SlideWorkerSkill:
    def __init__(self, router):
        self.router = router

    def create_outline(self, source_text: str, slide_count: int = 10) -> dict:
        system_prompt = """
        You create presentation outlines.
        Keep slides concise and structured.
        """

        user_prompt = f"""
        Create a {slide_count}-slide presentation outline from this content:

        {source_text}

        Return:
        - slide number
        - title
        - bullet points
        - visual suggestion
        """

        outline = self.router.ask(
            task_type="slide",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        return {
            "outline": outline.strip(),
            "status": "outline_completed"
        }
