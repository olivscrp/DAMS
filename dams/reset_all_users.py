"""Reset all user passwords with SHA256 hash"""
import hashlib
import secrets
import psycopg2
import os
from dotenv import load_dotenv

load_dotenv()

def get_password_hash(password):
    salt = secrets.token_hex(16)
    hash_value = hashlib.sha256((salt + password).encode()).hexdigest()
    return f"sha256${salt}${hash_value}"

# Connect
conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "localhost"),
    port=os.getenv("DB_PORT", "5432"),
    database=os.getenv("DB_NAME", "DAMS"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "")
)

cur = conn.cursor()

# Get all users
cur.execute("SELECT user_id, username FROM users")
users = cur.fetchall()

# Update each user with password = password123
for user_id, username in users:
    new_hash = get_password_hash("password123")
    cur.execute("UPDATE users SET password_hash = %s WHERE user_id = %s", (new_hash, user_id))
    print(f"Updated: {username}")

conn.commit()
print("\nAll users updated! Password for all: password123")
cur.close()
conn.close()
