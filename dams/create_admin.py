"""Script to create admin user with proper password hash"""
from passlib.context import CryptContext
import psycopg2

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Generate proper hash
password = "password123"
hashed = pwd_context.hash(password)

print(f"Creating admin user with password: {password}")

# Connect to database
conn = psycopg2.connect(
    host="localhost",
    port=5433,
    database="DAMS",
    user="postgres",
    password="5432"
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
