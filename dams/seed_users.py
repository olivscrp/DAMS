"""
Script to seed users with proper BCRYPT password hashes
Run this AFTER running the dams_complete.sql schema script

BCRYPT Security Features:
- Automatic unique salt per password
- Configurable work factor (cost = 12 rounds by default)
- Resistant to rainbow table attacks
- Industry standard for password storage
"""
from passlib.context import CryptContext
import psycopg2
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Bcrypt password context
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    """Generate bcrypt hash for password"""
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    """Verify password against hash"""
    return pwd_context.verify(plain, hashed)

# Default password for all seed users
DEFAULT_PASSWORD = "password123"

# Users to create
USERS = [
    ("System Administrator", "admin", "Admin"),
    ("Juan Dela Cruz", "encoder1", "Encoder"),
    ("Maria Santos", "encoder2", "Encoder"),
    ("Pedro Reyes", "responder1", "Responder"),
    ("Ana Garcia", "responder2", "Responder"),
]

def main():
    print("=" * 60)
    print("DAMS User Seeding Script with BCRYPT Password Hashing")
    print("=" * 60)
    
    # Connect to database
    try:
        conn = psycopg2.connect(
            host=os.getenv("DB_HOST", "localhost"),
            port=os.getenv("DB_PORT", "5432"),
            database=os.getenv("DB_NAME", "DAMS"),
            user=os.getenv("DB_USER", "postgres"),
            password=os.getenv("DB_PASSWORD", "")
        )
        print(f"Connected to database: {os.getenv('DB_NAME', 'DAMS')}")
    except Exception as e:
        print(f"Database connection failed: {e}")
        return
    
    cur = conn.cursor()
    
    # Clear existing users
    print("\nClearing existing users...")
    cur.execute("DELETE FROM users")
    
    # Insert users with bcrypt hashes
    print("\nCreating users with BCRYPT password hashes:")
    print("-" * 60)
    
    for full_name, username, role in USERS:
        # Generate unique bcrypt hash for each user
        hashed = hash_password(DEFAULT_PASSWORD)
        
        cur.execute("""
            INSERT INTO users (full_name, username, password_hash, role, is_active)
            VALUES (%s, %s, %s, %s, TRUE)
        """, (full_name, username, hashed, role))
        
        print(f"  {role:10} | {username:12} | {full_name}")
        print(f"            | Hash: {hashed[:30]}...")
    
    conn.commit()
    
    # Verify passwords work
    print("\n" + "-" * 60)
    print("Verifying password hashes...")
    cur.execute("SELECT username, password_hash FROM users")
    for username, stored_hash in cur.fetchall():
        is_valid = verify_password(DEFAULT_PASSWORD, stored_hash)
        status = "✓ VALID" if is_valid else "✗ INVALID"
        print(f"  {username:12} | {status}")
    
    cur.close()
    conn.close()
    
    print("\n" + "=" * 60)
    print("User seeding complete!")
    print(f"Default password for all users: {DEFAULT_PASSWORD}")
    print("=" * 60)

if __name__ == "__main__":
    main()
