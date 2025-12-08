# DAMS - Damage and Assistance Management System

A centralized system for managing disaster-related data including households, damage reports, verifications, and relief distributions.

## Prerequisites

Before running this project, make sure you have:

1. **Python 3.9+** installed - [Download Python](https://www.python.org/downloads/)
2. **PostgreSQL** installed - [Download PostgreSQL](https://www.postgresql.org/download/)
3. **pgAdmin** (usually comes with PostgreSQL)

## Setup Instructions

### Step 1: Clone the Repository

```bash
git clone <your-repo-url>
cd dams
```

### Step 2: Create PostgreSQL Database

1. Open **pgAdmin**
2. Connect to your PostgreSQL server
3. Right-click on "Databases" → "Create" → "Database"
4. Name it: `DAMS`
5. Click "Save"

### Step 3: Run Database Schema

1. In pgAdmin, right-click on `DAMS` database → "Query Tool"
2. Open the file `database/schema.sql`
3. Click "Execute" (or press F5)
4. This creates all the required tables

### Step 4: Configure Database Connection

1. Open the file `dams/.env`
2. Update the DATABASE_URL with your PostgreSQL password:

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/DAMS
SECRET_KEY=dams-secret-key-change-in-production
```

**Note:** Replace `YOUR_PASSWORD` with your actual PostgreSQL password. If your PostgreSQL runs on a different port (like 5433), update that too:
```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5433/DAMS
```

### Step 5: Install Python Dependencies

Open terminal/command prompt in the `dams` folder:

```bash
pip install -r requirements.txt
```

If you get errors with pydantic, try:
```bash
pip install pydantic --only-binary :all:
pip install -r requirements.txt
```

### Step 6: Run the Application

```bash
python -m uvicorn app.main:app --reload --port 8080
```

### Step 7: Access the Application

Open your browser and go to: **http://127.0.0.1:8080**

## Login Credentials

The system auto-creates an admin user on first run:
- **Username:** `admin`
- **Password:** `password123`

## Features

- **Dashboard** - Overview statistics
- **Households** - Register and manage affected households
- **Residents** - Manage residents linked to households
- **Damage Reports** - Submit and track damage reports
- **Inventory** - Manage relief items stock
- **Distributions** - Record aid distributions

## User Roles

- **Admin** - Full access to all features
- **Encoder** - Can add/edit data
- **Responder** - Can verify damage reports

## API Documentation

Once running, visit:
- Swagger UI: http://127.0.0.1:8080/docs
- ReDoc: http://127.0.0.1:8080/redoc

## Troubleshooting

### "Port already in use" error
Try a different port:
```bash
python -m uvicorn app.main:app --reload --port 8081
```

### Database connection error
- Make sure PostgreSQL is running
- Check your password in `.env` file
- Verify the port number (default is 5432)

### "Invalid credentials" on login
The admin user is created automatically. If it doesn't work:
1. Open pgAdmin Query Tool on DAMS database
2. Run: `SELECT * FROM users;` to check if admin exists
3. If not, restart the server - it creates admin on startup

## Project Structure

```
dams/
├── app/
│   ├── crud/           # Database operations
│   ├── routes/         # API endpoints
│   ├── static/         # CSS and JavaScript
│   ├── templates/      # HTML templates
│   ├── auth.py         # Authentication
│   ├── config.py       # Configuration
│   ├── database.py     # Database connection
│   ├── main.py         # Application entry point
│   ├── models.py       # Database models
│   └── schemas.py      # Data validation schemas
├── database/
│   ├── schema.sql      # Database tables
│   └── seed_data.sql   # Sample data (optional)
├── .env                # Environment variables
├── requirements.txt    # Python dependencies
└── README.md           # This file
```
