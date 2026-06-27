# skills/skill_translation_worker.py

class TranslationWorkerSkill:
    def __init__(self, router):
        self.router = router

    def run(self, source_text: str, source_lang: str, target_lang: str) -> dict:
        system_prompt = """
        You are a professional translator.
        Translate accurately, then polish naturally.
        Preserve meaning, names, numbers, and formatting.
        """

        user_prompt = f"""
        Source language: {source_lang}
        Target language: {target_lang}

        Text:
        {source_text}
        """

        translated = self.router.ask(
            task_type="translation",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        return {
            "output_text": translated.strip(),
            "status": "draft_completed"
        }
