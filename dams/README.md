# DAMS - Damage and Assistance Management System

A centralized system for managing disaster-related data including households, damage reports, verifications, and relief distributions.

## Prerequisites

Before running this project, make sure you have:

1. **Python 3.9+** installed - [Download Python](https://www.python.org/downloads/)
2. **PostgreSQL** installed - [Download PostgreSQL](https://www.postgresql.org/download/)
3. **pgAdmin** (usually comes with PostgreSQL)

## Quick Setup

### Step 1: Clone the Repository

```bash
git clone <your-repo-url>
cd dams
```

### Step 2: Create Environment File

```bash
# Windows
copy .env.example .env

# Linux/Mac
cp .env.example .env
```

Then edit `.env` with your PostgreSQL password:
```
DB_NAME=DAMS
DB_USER=postgres
DB_PASSWORD=YOUR_PASSWORD_HERE
DB_HOST=localhost
DB_PORT=5432
```

### Step 3: Create Database and Run Schema

**Option A: Using pgAdmin**
1. Open pgAdmin → Create database named `DAMS`
2. Right-click `DAMS` → Query Tool
3. Open `database/dams_complete.sql`
4. Click Execute (F5)

**Option B: Using Command Line**
```bash
psql -U postgres -c "CREATE DATABASE DAMS;"
psql -U postgres -d DAMS -f database/dams_complete.sql
```

### Step 4: Install Python Dependencies

```bash
pip install -r requirements.txt
```

### Step 5: Run the Application

```bash
python -m uvicorn app.main:app --reload --port 8080
```

### Step 6: Access the Application

Open browser: **http://127.0.0.1:8080**

## Login Credentials

| Username | Role | Password |
|----------|------|----------|
| admin | Admin | password123 |
| encoder1 | Encoder | password123 |
| encoder2 | Encoder | password123 |
| responder1 | Responder | password123 |
| responder2 | Responder | password123 |

## Features

- **Dashboard** - Overview statistics
- **Households** - Register and manage affected households
- **Residents** - Manage residents linked to households
- **Damage Reports** - Submit and track damage reports
- **Inventory** - Manage relief items stock
- **Distributions** - Record aid distributions

## User Roles & Permissions

| Role | Permissions |
|------|-------------|
| Admin | Full access to all features, user management, audit logs |
| Encoder | Add households, residents, damage reports, distributions |
| Responder | Verify damage reports, view households |

## Security Features

- **BCRYPT Password Hashing** - Industry-standard password encryption
- **Role-Based Access Control (RBAC)** - Granular permissions per role
- **Row-Level Security (RLS)** - Database-level access control
- **Audit Logging** - Track all user actions
- **JWT Authentication** - Secure token-based auth

## Database Scripts

| File | Description |
|------|-------------|
| `database/dams_complete.sql` | Complete schema with security, functions, procedures, and seed data |
| `database/schema.sql` | Basic schema only |
| `database/seed_data.sql` | Sample data only |

## API Documentation

Once running, visit:
- Swagger UI: http://127.0.0.1:8080/docs
- ReDoc: http://127.0.0.1:8080/redoc

## Troubleshooting

### "Port already in use" error
```bash
python -m uvicorn app.main:app --reload --port 8081
```

### Database connection error
- Make sure PostgreSQL is running
- Check your password in `.env` file
- Verify the port number (default is 5432)

### "Invalid credentials" on login
Run the complete SQL script which includes users with bcrypt passwords.

## Project Structure

```
dams/
├── app/
│   ├── crud/           # Database operations
│   ├── routes/         # API endpoints
│   ├── static/         # CSS and JavaScript
│   ├── templates/      # HTML templates
│   ├── auth.py         # Authentication (BCRYPT)
│   ├── config.py       # Configuration
│   ├── database.py     # Database connection
│   ├── main.py         # Application entry point
│   ├── models.py       # Database models
│   └── schemas.py      # Data validation schemas
├── database/
│   ├── dams_complete.sql  # Full schema + security + seed data
│   ├── schema.sql         # Basic schema
│   └── seed_data.sql      # Sample data
├── .env.example        # Environment template (copy to .env)
├── requirements.txt    # Python dependencies
└── README.md           # This file
```
