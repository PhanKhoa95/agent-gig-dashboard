# skills/skill_policy_guard.py

class PolicyGuardSkill:
    def __init__(self):
        self.blocked_keywords = [
            "no ai",
            "no chatgpt",
            "human only",
            "manually written",
            "academic essay",
            "thi hộ",
            "bài tập lớn",
            "exam helper",
            "fake review",
            "review giả",
            "vượt captcha",
            "bypass captcha",
            "lừa đảo",
            "fraud",
            "mass account creation",
            "cheat",
            "plagiarism free",
            "academic assignment"
        ]

    def check_job_text(self, text: str) -> dict:
        lowered = text.lower()
        red_flags = [kw for kw in self.blocked_keywords if kw in lowered]

        if red_flags:
            return {
                "allowed": False,
                "risk_level": "high",
                "red_flags": red_flags,
                "action": "skip"
            }

        return {
            "allowed": True,
            "risk_level": "low",
            "red_flags": [],
            "action": "continue"
        }

    def check_action(self, action_type: str) -> dict:
        human_required_actions = [
            "send_proposal",
            "accept_job",
            "send_message",
            "deliver_file",
            "withdraw_money",
            "change_payment_method",
            "solve_captcha"
        ]

        if action_type in human_required_actions:
            return {
                "allowed": False,
                "human_approval_required": True,
                "reason": f"{action_type} requires human approval"
            }

        return {
            "allowed": True,
            "human_approval_required": False
        }
