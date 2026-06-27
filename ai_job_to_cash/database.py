# database.py
import os
import sqlite3

class JobDatabase:
    def __init__(self, db_path="data/jobs.db"):
        db_dir = os.path.dirname(db_path)
        if db_dir and not os.path.exists(db_dir):
            os.makedirs(db_dir, exist_ok=True)
            
        self.conn = sqlite3.connect(db_path)
        self.create_tables()

    def create_tables(self):
        cursor = self.conn.cursor()

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS jobs (
            job_id INTEGER PRIMARY KEY AUTOINCREMENT,
            platform TEXT,
            url TEXT,
            title TEXT,
            description TEXT,
            budget TEXT,
            deadline TEXT,
            ai_allowed TEXT,
            risk_level TEXT,
            job_score INTEGER,
            status TEXT
        )
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS proposals (
            proposal_id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_id INTEGER,
            proposal_text TEXT,
            status TEXT
        )
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS payments (
            payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_id INTEGER,
            platform TEXT,
            amount REAL,
            currency TEXT,
            payment_status TEXT
        )
        """)

        self.conn.commit()

    def insert_job(self, platform, url, title, description, budget, deadline):
        cursor = self.conn.cursor()
        cursor.execute("""
        INSERT INTO jobs (
            platform, url, title, description, budget, deadline, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (platform, url, title, description, budget, deadline, "new"))

        self.conn.commit()
        return cursor.lastrowid

    def update_job_status(self, job_id, status):
        cursor = self.conn.cursor()
        cursor.execute("UPDATE jobs SET status = ? WHERE job_id = ?", (status, job_id))
        self.conn.commit()

    def insert_proposal(self, job_id, proposal_text, status):
        cursor = self.conn.cursor()
        cursor.execute("""
        INSERT INTO proposals (job_id, proposal_text, status)
        VALUES (?, ?, ?)
        """, (job_id, proposal_text, status))
        self.conn.commit()
        return cursor.lastrowid

    def update_proposal_status(self, proposal_id, status):
        cursor = self.conn.cursor()
        cursor.execute("UPDATE proposals SET status = ? WHERE proposal_id = ?", (status, proposal_id))
        self.conn.commit()

    def insert_payment(self, job_id, platform, amount, currency, payment_status):
        cursor = self.conn.cursor()
        cursor.execute("""
        INSERT INTO payments (job_id, platform, amount, currency, payment_status)
        VALUES (?, ?, ?, ?, ?)
        """, (job_id, platform, amount, currency, payment_status))
        self.conn.commit()
        return cursor.lastrowid

    def update_payment_status(self, payment_id, status):
        cursor = self.conn.cursor()
        cursor.execute("UPDATE payments SET payment_status = ? WHERE payment_id = ?", (status, payment_id))
        self.conn.commit()

    def get_dashboard_stats(self):
        cursor = self.conn.cursor()
        
        # Total jobs
        cursor.execute("SELECT COUNT(*) FROM jobs")
        total_jobs = cursor.fetchone()[0]
        
        # Approved proposals count
        cursor.execute("SELECT COUNT(*) FROM proposals WHERE status = 'approved'")
        approved_proposals = cursor.fetchone()[0]
        
        # Total earnings sum
        cursor.execute("SELECT SUM(amount) FROM payments WHERE payment_status IN ('withdrawn', 'available', 'approved', 'completed')")
        total_earnings = cursor.fetchone()[0] or 0.0
        
        # Earnings by platform
        cursor.execute("SELECT platform, SUM(amount) FROM payments WHERE payment_status IN ('withdrawn', 'available', 'approved', 'completed') GROUP BY platform")
        platform_earnings = dict(cursor.fetchall())
        
        return {
            "total_jobs": total_jobs,
            "approved_proposals": approved_proposals,
            "total_earnings": total_earnings,
            "platform_earnings": platform_earnings
        }

    def close(self):
        self.conn.close()
