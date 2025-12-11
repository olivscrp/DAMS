"""Test login to debug auth issue"""
from passlib.context import CryptContext
import psycopg2
import os
from dotenv import load_dotenv

load_dotenv()

# Use pbkdf2_sha256 - more compatible
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

# Connect to database
conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "localhost"),
    port=os.getenv("DB_PORT", "5432"),
    database=os.getenv("DB_NAME", "DAMS"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "")
)

cur = conn.cursor()
cur.execute("SELECT username, password_hash FROM users WHERE username = 'admin'")
result = cur.fetchone()

if result:
    username, stored_hash = result
    print(f"Username: {username}")
    print(f"Stored hash: {stored_hash}")
    
    test_password = "password123"
    print(f"\nTesting password: {test_password}")
    
    try:
        is_valid = pwd_context.verify(test_password, stored_hash)
        print(f"Password valid: {is_valid}")
    except Exception as e:
        print(f"Verification error: {e}")
    
    # Generate a new hash and update
    new_hash = pwd_context.hash(test_password)
    print(f"\nNew hash generated: {new_hash}")
    
    cur.execute("UPDATE users SET password_hash = %s WHERE username = 'admin'", (new_hash,))
    conn.commit()
    print("Password hash updated!")
else:
    print("Admin user not found!")

cur.close()
conn.close()
