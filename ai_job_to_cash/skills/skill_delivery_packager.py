# skills/skill_delivery_packager.py
import json

class DeliveryPackagerSkill:
    def __init__(self, router):
        self.router = router

    def create_message(self, job_data: dict, delivered_files: list) -> dict:
        system_prompt = """
        Write a concise delivery message for a freelance client.
        Be professional and clear.
        """

        user_prompt = f"""
        Job:
        {json.dumps(job_data)}

        Delivered files:
        {delivered_files}

        Write a delivery message.
        """

        message = self.router.ask(
            task_type="delivery",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        return {
            "delivery_message": message.strip(),
            "files": delivered_files,
            "status": "ready_for_human_review"
        }
