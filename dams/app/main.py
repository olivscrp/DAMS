from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base, SessionLocal
from .models import User, Barangay, Municipality
from .auth import get_password_hash
from .routes import (
    auth_router, users_router, households_router, residents_router,
    relief_items_router, damage_reports_router, verifications_router,
    distributions_router, reports_router, barangays_router, municipalities_router
)
from .routes.categories import router as categories_router

# Create tables
Base.metadata.create_all(bind=engine)

# Create default admin user if not exists
def create_default_admin():
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin = User(
                full_name="Admin User",
                username="admin",
                password_hash=get_password_hash("password123"),
                role="Admin"
            )
            db.add(admin)
            db.commit()
            print("Default admin user created: admin / password123")
    finally:
        db.close()

create_default_admin()

# Sync barangays and municipalities from existing household data
def clean_barangay_name(name):
    """Remove 'Barangay ' or 'Brgy. ' prefix"""
    if not name:
        return None
    name = name.strip()
    for prefix in ['Barangay ', 'barangay ', 'Brgy. ', 'brgy. ', 'Brgy ', 'brgy ']:
        if name.startswith(prefix):
            name = name[len(prefix):]
            break
    return name.strip() if name.strip() else None

def seed_locations():
    db = SessionLocal()
    try:
        from .models import Household
        import re
        
        # First, clean up existing barangays table - remove "Barangay " prefix and duplicates
        all_barangays = db.query(Barangay).all()
        seen_names = set()
        for brgy in all_barangays:
            clean_name = clean_barangay_name(brgy.name)
            if clean_name:
                lower_name = clean_name.lower()
                if lower_name in seen_names:
                    # Duplicate, delete it
                    db.delete(brgy)
                else:
                    seen_names.add(lower_name)
                    if brgy.name != clean_name:
                        brgy.name = clean_name
            else:
                db.delete(brgy)
        
        db.commit()
        
        # Clean up household barangay_location field (remove "Barangay " prefix)
        all_households = db.query(Household).all()
        for hh in all_households:
            clean_name = clean_barangay_name(hh.barangay_location)
            if clean_name and hh.barangay_location != clean_name:
                hh.barangay_location = clean_name
        db.commit()
        
        # Sync barangays from existing households
        added_brgy = 0
        existing_brgys = db.query(Household.barangay_location).distinct().all()
        for (brgy_name,) in existing_brgys:
            if brgy_name and brgy_name.strip():
                exists = db.query(Barangay).filter(Barangay.name.ilike(brgy_name.strip())).first()
                if not exists:
                    db.add(Barangay(name=brgy_name.strip()))
                    added_brgy += 1
        
        # Add default municipality if none exist
        added_muni = 0
        if db.query(Municipality).count() == 0:
            db.add(Municipality(name="Sample Municipality"))
            added_muni += 1
        
        if added_brgy or added_muni:
            db.commit()
            print(f"Synced {added_brgy} barangays, added {added_muni} municipalities")
    finally:
        db.close()

seed_locations()

app = FastAPI(
    title="DAMS - Damage and Assistance Management System",
    description="A centralized system for managing disaster-related data",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files and templates
app.mount("/static", StaticFiles(directory="app/static"), name="static")
templates = Jinja2Templates(directory="app/templates")

# Include API routers
app.include_router(auth_router, prefix="/api")
app.include_router(users_router, prefix="/api")
app.include_router(households_router, prefix="/api")
app.include_router(residents_router, prefix="/api")
app.include_router(relief_items_router, prefix="/api")
app.include_router(damage_reports_router, prefix="/api")
app.include_router(verifications_router, prefix="/api")
app.include_router(distributions_router, prefix="/api")
app.include_router(reports_router, prefix="/api")
app.include_router(barangays_router, prefix="/api")
app.include_router(municipalities_router, prefix="/api")
app.include_router(categories_router, prefix="/api")

@app.get("/")
async def root(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "DAMS"}
