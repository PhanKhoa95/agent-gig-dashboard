# browser_controller.py
import json
import urllib.request
import urllib.error
from config import APEC_BROWSER_API_URL

class BrowserController:
    def __init__(self, policy_guard, browser_url=None):
        self.policy_guard = policy_guard
        self.browser_url = browser_url or APEC_BROWSER_API_URL

    def get_page_text(self) -> str:
        """
        Implement with custom browser DOM reader or return sample text.
        """
        return "Need AI-assisted blog writer for 5 product descriptions. ChatGPT or AI tools are acceptable."

    def open_job_tab(self, url: str) -> dict:
        api_url = f"{self.browser_url}/api/tabs"
        headers = {"Content-Type": "application/json"}
        payload = {"url": url}
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(api_url, data=data, headers=headers, method="POST")
        
        try:
            with urllib.request.urlopen(req, timeout=3) as response:
                res_body = response.read().decode("utf-8")
                res_json = json.loads(res_body)
                return {"success": True, "tab": res_json.get("tab", {})}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def run_browser_agent(self, tab_id: int, task: str) -> dict:
        api_url = f"{self.browser_url}/api/agent/run"
        headers = {"Content-Type": "application/json"}
        payload = {"task": task, "maxSteps": 8}
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(api_url, data=data, headers=headers, method="POST")
        
        try:
            with urllib.request.urlopen(req, timeout=5) as response:
                res_body = response.read().decode("utf-8")
                res_json = json.loads(res_body)
                return {"success": True, "result": res_json}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def fill_text(self, selector: str, text: str) -> dict:
        return {
            "action": "fill_text",
            "selector": selector,
            "text": text,
            "status": "prepared"
        }

    def submit_proposal(self, job_url: str, proposal_text: str, budget: float) -> dict:
        guard = self.policy_guard.check_action("send_proposal")
        if guard.get("human_approval_required"):
            return {
                "status": "blocked",
                "reason": "Human approval required",
                "guard": guard
            }
            
        tab_res = self.open_job_tab(job_url)
        if not tab_res.get("success"):
            return {
                "status": "simulation_submitted",
                "message": f"[APEC OFFLINE] Simulation mode submitted proposal: {proposal_text[:50]}... with budget ${budget}",
                "job_url": job_url
            }
            
        tab = tab_res.get("tab", {})
        tab_id = tab.get("id")
        
        task = f"Trên tab {tab_id}, hãy tự động điền thư đề xuất thầu: \"{proposal_text}\" với mức giá ${budget}."
        agent_res = self.run_browser_agent(tab_id, task)
        
        if not agent_res.get("success"):
            return {
                "status": "partial_success",
                "message": f"Opened tab {tab_id} for job page, but failed to run the AI browser agent. Error: {agent_res.get('error')}",
                "tab_id": tab_id
            }
            
        return {
            "status": "submitted",
            "message": "Successfully dispatched proposal to Apec Browser and ran AI automation agent.",
            "tab_id": tab_id,
            "agent_response": agent_res.get("result")
        }

    def submit(self, action_type: str) -> dict:
        guard = self.policy_guard.check_action(action_type)

        if guard.get("human_approval_required"):
            return {
                "status": "blocked",
                "reason": "Human approval required",
                "guard": guard
            }

        return {
            "status": "submitted"
        }
