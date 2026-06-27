# skills/skill_payment_tracker.py

class PaymentTrackerSkill:
    def create_payment_record(self, job_id: str, platform: str, amount: float, currency: str) -> dict:
        return {
            "job_id": job_id,
            "platform": platform,
            "amount": amount,
            "currency": currency,
            "payment_status": "pending",
            "available_date": None,
            "withdrawn_at": None
        }

    def update_status(self, payment_record: dict, status: str) -> dict:
        payment_record["payment_status"] = status
        return payment_record

    def should_follow_up(self, payment_record: dict) -> bool:
        return payment_record.get("payment_status") in [
            "delivered",
            "pending_approval",
            "payment_pending"
        ]
