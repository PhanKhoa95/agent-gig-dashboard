# skills/skill_summary_worker.py

class SummaryWorkerSkill:
    def __init__(self, router):
        self.router = router

    def run(self, text: str, output_style: str = "structured") -> dict:
        system_prompt = """
        You summarize documents accurately.
        Do not invent facts.
        Preserve key numbers, names, dates, and conclusions.
        """

        user_prompt = f"""
        Output style: {output_style}

        Document:
        {text}

        Create:
        1. Executive summary
        2. Key points
        3. Important facts
        4. Actionable conclusions
        """

        summary = self.router.ask(
            task_type="summary",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        return {
            "output_text": summary.strip(),
            "status": "draft_completed"
        }
