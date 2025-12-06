# DAMS - Damage and Assistance Management System

A centralized system for managing disaster-related data including households, damage reports, verifications, and relief distributions.

## Prerequisites

- Python 3.9+
- PostgreSQL (with pgAdmin)

## Setup Instructions

### 1. Create PostgreSQL Database

Open pgAdmin and create a new database:
```sql
CREATE DATABASE dams_db;
```

Then run the schema file to create tables:
- Open `database/schema.sql` in pgAdmin Query Tool
- Execute the entire script
- Optionally run `database/seed_data.sql` for sample data

### 2. Configure Environment

Create a `.env` file in the `dams` folder:
```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/dams_db
SECRET_KEY=your-secret-key-change-this
```

### 3. Install Dependencies

```bash
cd dams
pip install -r requirements.txt
```

### 4. Run the Application

```bash
cd dams
uvicorn app.main:app --reload
```

The app will be available at: http://localhost:8000

## Default Login

After running seed data:
- Username: `admin`
- Password: `password123`

Or register a new user via API.

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/login` | POST | Login and get token |
| `/api/auth/register` | POST | Register new user |
| `/api/households/` | GET/POST | List/Create households |
| `/api/households/served` | GET | Get served households |
| `/api/households/unserved` | GET | Get unserved households |
| `/api/residents/` | GET/POST | List/Create residents |
| `/api/damage-reports/` | GET/POST | List/Create damage reports |
| `/api/damage-reports/unverified` | GET | Get pending reports |
| `/api/verifications/` | GET/POST | List/Create verifications |
| `/api/relief-items/` | GET/POST | List/Create relief items |
| `/api/distributions/` | GET/POST | List/Create distributions |
| `/api/reports/dashboard` | GET | Dashboard statistics |

## Sample JSON Payloads

### Create Household
```json
{
  "household_head": "Juan Dela Cruz",
  "barangay_location": "Barangay 1",
  "family_count": 4
}
```

### Create Damage Report
```json
{
  "household_id": 1,
  "damage_level": "Severe",
  "description": "Roof destroyed by typhoon"
}
```

### Create Distribution
```json
{
  "household_id": 1,
  "item_id": 1,
  "quantity": 2
}
```

## System Flow

1. **Register Households** - Encode affected household information
2. **Add Residents** - Link residents to their households
3. **Submit Damage Reports** - Record damage with severity levels
4. **Verify Reports** - Responders verify and approve reports
5. **Manage Inventory** - Track relief items and stock
6. **Distribute Aid** - Record distributions (auto-updates household status)
7. **Monitor Dashboard** - View real-time statistics
