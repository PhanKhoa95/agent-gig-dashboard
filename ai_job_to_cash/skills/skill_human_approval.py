# skills/skill_human_approval.py

class HumanApprovalSkill:
    def request_approval(self, action_type: str, payload: dict) -> dict:
        import time
        return {
            "approval_id": f"app-{int(time.time())}",
            "action_type": action_type,
            "payload": payload,
            "status": "waiting_for_human",
            "buttons": ["approve", "edit", "reject"]
        }

    def approve(self, approval_id: str, approved_by: str) -> dict:
        return {
            "approval_id": approval_id,
            "approved_by": approved_by,
            "status": "approved"
        }

    def reject(self, approval_id: str, reason: str) -> dict:
        return {
            "approval_id": approval_id,
            "reason": reason,
            "status": "rejected"
        }
