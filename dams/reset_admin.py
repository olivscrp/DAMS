"""Reset admin password with simple SHA256 hash"""
import hashlib
import secrets
import psycopg2
import os
from dotenv import load_dotenv

load_dotenv()

# Generate hash
password = "password123"
salt = secrets.token_hex(16)
hash_value = hashlib.sha256((salt + password).encode()).hexdigest()
password_hash = f"sha256${salt}${hash_value}"

print(f"New password hash: {password_hash}")

# Connect and update
conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "localhost"),
    port=os.getenv("DB_PORT", "5432"),
    database=os.getenv("DB_NAME", "DAMS"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "")
)

cur = conn.cursor()
cur.execute("UPDATE users SET password_hash = %s WHERE username = 'admin'", (password_hash,))
conn.commit()
print("Admin password updated!")
print("Login with: admin / password123")
cur.close()
conn.close()
