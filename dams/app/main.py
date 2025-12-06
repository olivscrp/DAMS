from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routes import (
    auth_router, users_router, households_router, residents_router,
    relief_items_router, damage_reports_router, verifications_router,
    distributions_router, reports_router
)

# Create tables
Base.metadata.create_all(bind=engine)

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

@app.get("/")
async def root(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "DAMS"}
