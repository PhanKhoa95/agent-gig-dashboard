# test_pipeline.py
import sys
import os
import unittest
import tempfile
import shutil
import json

# Setup import paths
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.append(current_dir)
sys.path.append(os.path.join(current_dir, "skills"))

from skill_policy_guard import PolicyGuardSkill
from skill_human_approval import HumanApprovalSkill
from database import JobDatabase
from router_client import RouterClient
from main import run_pipeline

from skill_work_classifier import WorkClassifierSkill
from skill_translation_worker import TranslationWorkerSkill
from skill_summary_worker import SummaryWorkerSkill
from skill_content_worker import ContentWorkerSkill
from skill_slide_worker import SlideWorkerSkill
from skill_data_cleaning_worker import DataCleaningWorkerSkill
from skill_research_worker import ResearchWorkerSkill
from skill_quality_control import QualityControlSkill
from skill_delivery_packager import DeliveryPackagerSkill
from skill_payment_tracker import PaymentTrackerSkill
from skill_learning_memory import LearningMemorySkill
from skill_report_dashboard import ReportDashboardSkill

class TestAIJobToCashPipeline(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.mkdtemp()
        self.db_path = os.path.join(self.temp_dir, "test_jobs.db")
        self.db = JobDatabase(self.db_path)

    def tearDown(self):
        self.db.close()
        shutil.rmtree(self.temp_dir)

    def test_policy_guard_keywords(self):
        guard = PolicyGuardSkill()
        
        # Test clean text
        res = guard.check_job_text("Need a python developer to automate data pipelines.")
        self.assertTrue(res["allowed"])
        self.assertEqual(res["risk_level"], "low")
        
        # Test prohibited keywords
        res = guard.check_job_text("Need someone to take an academic assignment. No ChatGPT allowed.")
        self.assertFalse(res["allowed"])
        self.assertEqual(res["risk_level"], "high")
        self.assertIn("no chatgpt", res["red_flags"])

    def test_policy_guard_actions(self):
        guard = PolicyGuardSkill()
        
        # Test actions requiring human approval
        res = guard.check_action("send_proposal")
        self.assertFalse(res["allowed"])
        self.assertTrue(res["human_approval_required"])
        
        # Test safe actions
        res = guard.check_action("get_page_text")
        self.assertTrue(res["allowed"])
        self.assertFalse(res["human_approval_required"])

    def test_human_approval_states(self):
        approval = HumanApprovalSkill()
        req = approval.request_approval("send_proposal", {"proposal_text": "Hello client"})
        
        self.assertEqual(req["status"], "waiting_for_human")
        self.assertEqual(req["action_type"], "send_proposal")
        
        app_res = approval.approve(req["approval_id"], "Operator-John")
        self.assertEqual(app_res["status"], "approved")
        self.assertEqual(app_res["approved_by"], "Operator-John")

    def test_database_operations(self):
        job_id = self.db.insert_job(
            platform="Upwork",
            url="http://example.com/job/1",
            title="React Developer",
            description="Build custom dashboard panel",
            budget="1500",
            deadline="1 week"
        )
        self.assertTrue(job_id > 0)

        # Update status
        self.db.update_job_status(job_id, "approved")
        
        # Verify
        cursor = self.db.conn.cursor()
        cursor.execute("SELECT status FROM jobs WHERE job_id = ?", (job_id,))
        status = cursor.fetchone()[0]
        self.assertEqual(status, "approved")

    def test_pipeline_execution(self):
        # Run end-to-end pipeline with mock data
        sample_text = "Need an experienced designer to build visual diagrams. AI-assisted content is allowed."
        res = run_pipeline(
            raw_page_text=sample_text,
            platform="Upwork",
            url="https://upwork.com/jobs/123"
        )
        
        self.assertEqual(res["status"], "success")
        self.assertTrue(res["score_data"]["job_score"] > 0)
        self.assertTrue(len(res["proposal"]["proposal_text"]) > 0)
        self.assertEqual(res["approval"]["status"], "waiting_for_human")

    def test_work_classifier(self):
        router = RouterClient()
        classifier = WorkClassifierSkill(router)
        res = classifier.classify({"title": "Translate English to Vietnamese"})
        self.assertEqual(res["task_type"], "content_writing")
        self.assertIn("brief", res["required_inputs"])

    def test_translation_worker(self):
        router = RouterClient()
        worker = TranslationWorkerSkill(router)
        res = worker.run("Hello world", "English", "Vietnamese")
        self.assertEqual(res["status"], "draft_completed")
        self.assertTrue(len(res["output_text"]) > 0)

    def test_summary_worker(self):
        router = RouterClient()
        worker = SummaryWorkerSkill(router)
        res = worker.run("Long text content", "structured")
        self.assertEqual(res["status"], "draft_completed")
        self.assertTrue(len(res["output_text"]) > 0)

    def test_content_worker(self):
        router = RouterClient()
        worker = ContentWorkerSkill(router)
        res = worker.run("Create short post", "blog", "friendly")
        self.assertEqual(res["status"], "draft_completed")
        self.assertTrue(len(res["output_text"]) > 0)

    def test_slide_worker(self):
        router = RouterClient()
        worker = SlideWorkerSkill(router)
        res = worker.create_outline("Content to summarize", 5)
        self.assertEqual(res["status"], "outline_completed")
        self.assertTrue(len(res["outline"]) > 0)

    def test_data_cleaning_worker_fallback(self):
        # We test using the native csv fallback
        worker = DataCleaningWorkerSkill()
        
        # Create a temp CSV file
        temp_csv = os.path.join(self.temp_dir, "test_dirty.csv")
        with open(temp_csv, "w", encoding="utf-8", newline="") as f:
            f.write("Header One , Header Two \n")
            f.write("Val 1, Val 2\n")
            f.write("Val 1, Val 2\n") # Duplicate
            f.write(" , \n") # Empty row
            f.write("Val 3, Val 4\n")

        # Load
        data = worker.load_csv(temp_csv)
        self.assertIsInstance(data, dict)
        self.assertIn("fieldnames", data)
        self.assertIn("rows", data)
        
        # Clean
        cleaned = worker.basic_clean(data)
        self.assertEqual(cleaned["fieldnames"], ["header_one", "header_two"])
        self.assertEqual(len(cleaned["rows"]), 2) # Deduplicated and cleaned empty
        self.assertEqual(cleaned["rows"][0]["header_one"], "Val 1")

        # Export
        out_csv = os.path.join(self.temp_dir, "test_clean.csv")
        worker.export_csv(cleaned, out_csv)
        self.assertTrue(os.path.exists(out_csv))

    def test_research_worker(self):
        router = RouterClient()
        worker = ResearchWorkerSkill(router)
        res = worker.run("Research info", "How does X work?")
        self.assertEqual(res["status"], "draft_completed")
        self.assertTrue(len(res["output_text"]) > 0)

    def test_quality_control(self):
        router = RouterClient()
        qc = QualityControlSkill(router)
        res = qc.check({"title": "Job title"}, "Job output content")
        self.assertEqual(res["pass_or_fail"], "pass")
        self.assertTrue(len(res["reasons"]) > 0)

    def test_delivery_packager(self):
        router = RouterClient()
        packager = DeliveryPackagerSkill(router)
        res = packager.create_message({"title": "Design job"}, ["report.pdf", "outline.txt"])
        self.assertEqual(res["status"], "ready_for_human_review")
        self.assertEqual(res["files"], ["report.pdf", "outline.txt"])
        self.assertTrue(len(res["delivery_message"]) > 0)

    def test_payment_tracker(self):
        tracker = PaymentTrackerSkill()
        rec = tracker.create_payment_record("job_123", "Freelancer", 150.0, "USD")
        self.assertEqual(rec["payment_status"], "pending")
        
        updated = tracker.update_status(rec, "delivered")
        self.assertEqual(updated["payment_status"], "delivered")
        self.assertTrue(tracker.should_follow_up(updated))

    def test_learning_memory(self):
        memory = LearningMemorySkill()
        rec = memory.record_job_result(
            {"job_id": "job_1", "platform": "Upwork", "task_type": "translation", "job_score": 85},
            {"status": "won", "earned_amount": 100.0, "revision_count": 0, "lesson": "Good fit"}
        )
        self.assertEqual(rec["result"], "won")
        self.assertEqual(rec["earned_amount"], 100.0)
        
        lesson = memory.generate_lesson({"job_id": "job_1"}, "disputed")
        self.assertIn("Avoid similar", lesson)

    def test_report_dashboard(self):
        # Insert test payments in db
        self.db.insert_job("Upwork", "http://example.com", "Job Title", "Desc", "100", "1 day")
        self.db.insert_proposal(1, "Proposal text", "approved")
        
        self.db.insert_payment(1, "Upwork", 120.0, "USD", "withdrawn")
        self.db.insert_payment(2, "Freelancer", 80.0, "USD", "available")
        self.db.insert_payment(3, "Upwork", 50.0, "USD", "pending") # shouldn't count in earnings
        
        dashboard = ReportDashboardSkill(self.db)
        report = dashboard.generate_summary_report()
        
        self.assertEqual(report["total_jobs"], 1)
        self.assertEqual(report["approved_proposals"], 1)
        self.assertEqual(report["total_earnings"], 200.0) # 120 + 80
        self.assertEqual(report["platform_earnings"]["Upwork"], 120.0)
        self.assertEqual(report["platform_earnings"]["Freelancer"], 80.0)
        self.assertIn("Total Earned (Cashout) : 200.00 USD", report["formatted_report"])

    def test_browser_controller_offline_fallback(self):
        from browser_controller import BrowserController
        
        # Use a mock policy guard that allows the proposal action
        class MockPolicyGuard:
            def check_action(self, action_type):
                return {"allowed": True, "human_approval_required": False}
        
        guard = MockPolicyGuard()
        # Create controller with an offline port to force fallback
        controller = BrowserController(guard, browser_url="http://127.0.0.1:9999")
        
        # Test open tab failure
        res = controller.open_job_tab("https://example.com/job")
        self.assertFalse(res["success"])
        self.assertIn("error", res)
        
        # Test proposal submission fallback
        sub_res = controller.submit_proposal(
            job_url="https://example.com/job",
            proposal_text="Hi, I would love to build this.",
            budget=200.0
        )
        self.assertEqual(sub_res["status"], "simulation_submitted")
        self.assertIn("[APEC OFFLINE]", sub_res["message"])

if __name__ == '__main__':
    unittest.main()
