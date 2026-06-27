# skills/skill_proposal_generator.py
import json

class ProposalGeneratorSkill:
    def __init__(self, router):
        self.router = router

    def generate(self, job_data: dict, score_data: dict) -> dict:
        system_prompt = """
        You are an elite, highly experienced freelance contractor. You write extremely direct, personalized, and human-like proposals.
        
        CRITICAL RULES for writing:
        1. NEVER use generic AI cliches like "Hope this email finds you well", "As a seasoned professional", "I write to express my interest", "Look no further", "Delighted to assist", "Delve", "Tapestry", "Furthermore", "In conclusion", "Testament".
        2. Identify the language of the client's job description. If it is in Vietnamese, write the proposal entirely in Vietnamese. If it is in English, write the proposal entirely in English.
        3. For Vietnamese, use friendly and professional pronouns like "mình", "tôi", or "em" naturally. Avoid mechanical/Google-translate style.
        4. Focus on the core problem of the client in the first sentence. Explain briefly how you will solve it.
        5. Disclose our workflow honestly but professionally: 
           - In Vietnamese: "Mình áp dụng quy trình kết hợp công cụ AI hỗ trợ phân tích/nháp nhanh và biên dịch/đối soát thủ công để đảm bảo tiến độ nhanh và chất lượng chuẩn xác."
           - In English: "I leverage AI-assisted tools to speed up drafting and analysis, combined with meticulous manual review and edit to ensure top quality."
        6. Include exactly one specific, helpful clarification question about the job requirements that shows you've read it carefully.
        7. Keep the proposal brief (max 3-4 concise paragraphs, under 150 words total).
        """

        user_prompt = f"""
        Job Description:
        {json.dumps(job_data)}

        Score details:
        {json.dumps(score_data)}

        Please write the proposal now following all the critical rules.
        """

        proposal = self.router.ask(
            task_type="proposal",
            system_prompt=system_prompt,
            user_prompt=user_prompt
        )

        return {
            "job_id": job_data.get("job_id"),
            "proposal_text": proposal.strip(),
            "status": "draft"
        }
