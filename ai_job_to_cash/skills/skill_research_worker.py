# skills/skill_research_worker.py

class ResearchWorkerSkill:
    def __init__(self, router):
        self.router = router

    def run(self, research_materials: str, question: str) -> dict:
        system_prompt = """
        You are a research assistant.
        Use only the provided materials.
        Do not invent sources.
        Clearly separate facts, analysis, and uncertainty.
        """

        user_prompt = f"""
        Research question:
        {question}

        Materials:
        {research_materials}

        Produce:
        1. Key findings
        2. Evidence summary
        3. Analysis
        4. Uncertainties
        5. Final answer
        """

        report = self.router.ask(
            task_type="research",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        return {
            "output_text": report.strip(),
            "status": "draft_completed"
        }
