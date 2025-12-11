"""Check if data exists in database"""
import psycopg2
import os
from dotenv import load_dotenv

load_dotenv()

conn = psycopg2.connect(
    host=os.getenv("DB_HOST", "localhost"),
    port=os.getenv("DB_PORT", "5432"),
    database=os.getenv("DB_NAME", "DAMS"),
    user=os.getenv("DB_USER", "postgres"),
    password=os.getenv("DB_PASSWORD", "")
)

cur = conn.cursor()

# Check households
cur.execute("SELECT COUNT(*) FROM households")
print(f"Households: {cur.fetchone()[0]}")

# Check damage reports
cur.execute("SELECT COUNT(*) FROM damage_reports")
print(f"Damage Reports: {cur.fetchone()[0]}")

# Check distributions
cur.execute("SELECT COUNT(*) FROM assistance_distributions")
print(f"Distributions: {cur.fetchone()[0]}")

# Check relief items
cur.execute("SELECT COUNT(*) FROM relief_items")
print(f"Relief Items: {cur.fetchone()[0]}")

# Check barangays
cur.execute("SELECT COUNT(*) FROM barangays")
print(f"Barangays: {cur.fetchone()[0]}")

# Sample household data
cur.execute("SELECT household_id, household_head, barangay_location, status FROM households LIMIT 5")
print("\nSample Households:")
for row in cur.fetchall():
    print(f"  {row}")

cur.close()
conn.close()
