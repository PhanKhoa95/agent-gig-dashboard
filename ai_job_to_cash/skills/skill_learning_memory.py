# skills/skill_learning_memory.py

class LearningMemorySkill:
    def record_job_result(self, job_data: dict, result: dict) -> dict:
        memory_item = {
            "job_id": job_data.get("job_id"),
            "platform": job_data.get("platform"),
            "task_type": job_data.get("task_type"),
            "job_score": job_data.get("job_score"),
            "result": result.get("status"),
            "earned_amount": result.get("earned_amount"),
            "revision_count": result.get("revision_count"),
            "lesson": result.get("lesson")
        }

        return memory_item

    def generate_lesson(self, job_data: dict, outcome: str) -> str:
        if outcome == "won":
            return "This type of job and proposal should be prioritized."
        if outcome == "rejected":
            return "Review proposal quality or job fit."
        if outcome == "disputed":
            return "Avoid similar job/client pattern next time."
        return "No clear lesson."
