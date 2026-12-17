"""
Run once on a fresh deployment to create the super admin account.
Usage: python3 seed_admin.py
"""
import uuid
import datetime
import sqlite3
import bcrypt
from database import init_db, DB_PATH

ADMIN_MOBILE   = "9557924560"
ADMIN_EMAIL    = "aditi.sharma@amaralum.in"
ADMIN_PASSWORD = "AmarAlum@2024"   # change after first login

init_db()

conn = sqlite3.connect(DB_PATH)
conn.row_factory = sqlite3.Row

existing = conn.execute(
    "SELECT id FROM users WHERE role='super_admin' LIMIT 1"
).fetchone()

if existing:
    print("Super admin already exists — nothing to do.")
    conn.close()
else:
    now     = datetime.datetime.utcnow().isoformat()
    uid     = str(uuid.uuid4())
    hashed  = bcrypt.hashpw(ADMIN_PASSWORD.encode(), bcrypt.gensalt()).decode()

    conn.execute(
        """INSERT INTO users(id,mobile,email,password_hash,role,entity_type,
           is_active,created_at,updated_at)
           VALUES(?,?,?,?,'super_admin','admin',1,?,?)""",
        (uid, ADMIN_MOBILE, ADMIN_EMAIL, hashed, now, now)
    )
    conn.commit()
    print(f"Super admin created.")
    print(f"  Mobile : {ADMIN_MOBILE}")
    print(f"  Email  : {ADMIN_EMAIL}")
    print(f"  Password: {ADMIN_PASSWORD}  ← change this after first login")

conn.close()
