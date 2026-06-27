# skills/skill_report_dashboard.py

class ReportDashboardSkill:
    def __init__(self, db):
        self.db = db

    def generate_summary_report(self) -> dict:
        stats = self.db.get_dashboard_stats()
        
        # Format a clean textual dashboard summary
        report_text = f"""
======================================
     AI JOB-TO-CASH ENGINE REPORT     
======================================
Total Jobs Extracted   : {stats['total_jobs']}
Approved Proposals     : {stats['approved_proposals']}
Total Earned (Cashout) : {stats['total_earnings']:.2f} USD

Breakdown by Platform:
"""
        if stats['platform_earnings']:
            for platform, amount in stats['platform_earnings'].items():
                report_text += f" - {platform}: {amount:.2f} USD\n"
        else:
            report_text += " - No earnings recorded yet.\n"
            
        report_text += "======================================\n"
        
        stats['formatted_report'] = report_text
        return stats
