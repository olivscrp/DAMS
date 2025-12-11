"""Import seed data into the database"""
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
conn.autocommit = False
cur = conn.cursor()

try:
    print("Clearing existing data...")
    cur.execute("DELETE FROM assistance_distributions")
    cur.execute("DELETE FROM verifications")
    cur.execute("DELETE FROM damage_reports")
    cur.execute("DELETE FROM residents")
    cur.execute("DELETE FROM households")
    cur.execute("DELETE FROM relief_items")
    cur.execute("DELETE FROM barangays")
    cur.execute("DELETE FROM municipalities")
    conn.commit()

    print("Inserting municipalities...")
    cur.execute("INSERT INTO municipalities (name) VALUES ('Sample Municipality') RETURNING municipality_id")
    muni_id = cur.fetchone()[0]
    conn.commit()

    print("Inserting barangays...")
    barangays = ['San Jose', 'Poblacion', 'Mabini', 'Rizal', 'San Roque']
    for brgy in barangays:
        try:
            cur.execute("INSERT INTO barangays (name, municipality_id) VALUES (%s, %s)", (brgy, muni_id))
        except Exception:
            conn.rollback()
            cur.execute("INSERT INTO barangays (name) VALUES (%s)", (brgy,))
    conn.commit()

    print("Inserting households...")
    households = [
        ('Roberto Santos', 'San Jose', 5, 'unserved'),
        ('Elena Cruz', 'Poblacion', 3, 'unserved'),
        ('Miguel Reyes', 'San Jose', 4, 'unserved'),
        ('Carmen Garcia', 'Mabini', 6, 'served'),
        ('Antonio Lopez', 'Poblacion', 2, 'unserved'),
        ('Rosa Martinez', 'Rizal', 7, 'served'),
        ('Jose Fernandez', 'San Jose', 4, 'unserved'),
        ('Linda Ramos', 'Mabini', 3, 'unserved'),
        ('Pedro Dela Cruz', 'San Roque', 5, 'served'),
        ('Maria Santos', 'Rizal', 4, 'unserved'),
    ]
    hh_ids = []
    for hh in households:
        cur.execute("INSERT INTO households (household_head, barangay_location, family_count, status) VALUES (%s, %s, %s, %s) RETURNING household_id", hh)
        hh_ids.append(cur.fetchone()[0])
    conn.commit()

    print("Inserting residents...")
    for i, name in enumerate(['Roberto Santos', 'Elena Cruz', 'Miguel Reyes', 'Carmen Garcia', 'Antonio Lopez', 'Rosa Martinez', 'Jose Fernandez', 'Linda Ramos']):
        cur.execute("INSERT INTO residents (full_name, address, contact_number, household_id) VALUES (%s, %s, %s, %s)", 
                    (name, f'{100+i} Main St', f'0917123456{i}', hh_ids[i]))
    conn.commit()

    print("Inserting relief items...")
    items = [
        ('Rice (5kg bag)', 'Food', 150),
        ('Canned Goods Pack', 'Food', 200),
        ('Instant Noodles', 'Food', 300),
        ('Bottled Water (1L)', 'Water', 500),
        ('Water Container', 'Water', 50),
        ('Blanket', 'Shelter', 75),
        ('Sleeping Mat', 'Shelter', 60),
        ('Tarpaulin', 'Shelter', 40),
        ('First Aid Kit', 'Medical', 45),
        ('Medicine Pack', 'Medical', 80),
        ('Hygiene Kit', 'Hygiene', 100),
        ('Sanitary Napkins', 'Hygiene', 120),
    ]
    for item in items:
        cur.execute("INSERT INTO relief_items (item_name, category, stock_quantity) VALUES (%s, %s, %s)", item)
    conn.commit()

    print("Inserting damage reports...")
    damage_data = [
        (0, 'Severe', 'Roof destroyed', 'Verified'),
        (1, 'Moderate', 'Roof damaged', 'Verified'),
        (2, 'Total', 'House destroyed', 'Verified'),
        (3, 'Minor', 'Broken windows', 'Pending'),
        (4, 'Moderate', 'Roof damage', 'Pending'),
        (5, 'Severe', 'Major damage', 'Verified'),
        (6, 'Minor', 'Fence destroyed', 'Verified'),
        (7, 'Total', 'Complete failure', 'Verified'),
    ]
    for idx, level, desc, status in damage_data:
        cur.execute("INSERT INTO damage_reports (household_id, damage_level, description, verification_status) VALUES (%s, %s, %s, %s)", 
                    (hh_ids[idx], level, desc, status))
    conn.commit()

    # Get item IDs
    cur.execute("SELECT item_id FROM relief_items ORDER BY item_id")
    item_ids = [r[0] for r in cur.fetchall()]

    print("Inserting distributions...")
    dist_data = [
        (3, 0, 3),   # Carmen Garcia - Rice
        (3, 1, 5),   # Carmen Garcia - Canned Goods
        (3, 3, 10),  # Carmen Garcia - Water
        (5, 0, 4),   # Rosa Martinez - Rice
        (5, 5, 2),   # Rosa Martinez - Blanket
        (8, 0, 2),   # Pedro Dela Cruz - Rice
        (8, 3, 8),   # Pedro Dela Cruz - Water
    ]
    for hh_idx, item_idx, qty in dist_data:
        cur.execute("INSERT INTO assistance_distributions (household_id, item_id, quantity) VALUES (%s, %s, %s)", 
                    (hh_ids[hh_idx], item_ids[item_idx], qty))
    conn.commit()

    print("\n=== Summary ===")
    cur.execute("SELECT COUNT(*) FROM households")
    print(f"Households: {cur.fetchone()[0]}")
    cur.execute("SELECT COUNT(*) FROM damage_reports")
    print(f"Damage Reports: {cur.fetchone()[0]}")
    cur.execute("SELECT COUNT(*) FROM assistance_distributions")
    print(f"Distributions: {cur.fetchone()[0]}")
    cur.execute("SELECT COUNT(*) FROM relief_items")
    print(f"Relief Items: {cur.fetchone()[0]}")
    cur.execute("SELECT SUM(family_count) FROM households")
    print(f"Total Persons: {cur.fetchone()[0]}")
    print("\nDone! Restart server and refresh browser.")

except Exception as e:
    conn.rollback()
    print(f"Error: {e}")
finally:
    cur.close()
    conn.close()
