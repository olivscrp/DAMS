"""Script to create admin user with proper bcrypt password hash"""
from passlib.context import CryptContext
import psycopg2
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Generate proper bcrypt hash
password = "password123"
hashed = pwd_context.hash(password)

print(f"Creating admin user with password: {password}")
print(f"Bcrypt hash: {hashed[:20]}...")

# Connect to database using .env settings
conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "localhost"),
    port=os.getenv("DB_PORT", "5432"),
    database=os.getenv("DB_NAME", "DAMS"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "")
)

cur = conn.cursor()

# Delete existing admin if exists
cur.execute("DELETE FROM users WHERE username = 'admin'")

# Insert new admin with proper hash
cur.execute("""
    INSERT INTO users (full_name, username, password_hash, role)
    VALUES (%s, %s, %s, %s)
""", ('Admin User', 'admin', hashed, 'Admin'))

conn.commit()
cur.close()
conn.close()

print("Admin user created successfully!")
print("Username: admin")
print("Password: password123")
