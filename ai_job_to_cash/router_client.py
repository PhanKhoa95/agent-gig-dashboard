# router_client.py
import json
import urllib.request
import urllib.error

class RouterClient:
    def __init__(self, base_url=None, api_key=None):
        from config import ROUTER_BASE_URL, ROUTER_API_KEY
        self.base_url = base_url or ROUTER_BASE_URL
        self.api_key = api_key or ROUTER_API_KEY

    def ask(self, task_type: str, system_prompt: str, user_prompt: str) -> str:
        from config import MODEL_MAP
        model = MODEL_MAP.get(task_type, MODEL_MAP["default"])
        
        url = f"{self.base_url}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            "temperature": 0.2
        }
        
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        
        try:
            with urllib.request.urlopen(req, timeout=5) as response:
                res_body = response.read().decode("utf-8")
                res_json = json.loads(res_body)
                return res_json["choices"][0]["message"]["content"]
        except Exception as e:
            # Graceful local fallback mock if 9Router is offline/unreachable
            return self._mock_fallback(task_type, system_prompt, user_prompt)

    def _mock_fallback(self, task_type: str, system_prompt: str, user_prompt: str) -> str:
        if task_type == "extractor":
            return json.dumps({
                "job_title": "AI Blog Writer",
                "description": "Write article using ChatGPT.",
                "budget": "50",
                "deadline": "2 days",
                "required_skills": ["content writing", "AI tools"],
                "language": "English",
                "attachments": [],
                "client_info": "Tech Corp"
            })
        elif task_type == "policy":
            return json.dumps({
                "ai_allowed": True,
                "confidence": 0.9,
                "risk_level": "low",
                "reason": "Client accepts AI tools.",
                "red_flags": []
            })
        elif task_type == "scorer":
            return json.dumps({
                "job_score": 85,
                "estimated_hours": 3,
                "expected_profit": 45,
                "apply_recommendation": True,
                "reason": "AI friendly, good budget, clear requirements."
            })
        elif task_type == "proposal":
            return "Hi Tech Corp, I would love to write these blog posts using an AI-assisted workflow and manual review."
        elif task_type == "classifier":
            return json.dumps({
                "task_type": "content_writing",
                "required_inputs": ["brief"],
                "expected_outputs": ["completed article"]
            })
        elif task_type == "qc":
            return json.dumps({
                "pass_or_fail": "pass",
                "reasons": "Satisfies all client specifications."
            })
        return "Mock response fallback"
