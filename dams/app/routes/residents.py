from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..schemas import ResidentResponse, ResidentCreate, ResidentUpdate
from ..auth import get_current_user, require_roles
from ..models import User
from ..crud import residents as crud_residents

router = APIRouter(prefix="/residents", tags=["Residents"])

@router.get("/", response_model=List[ResidentResponse])
async def get_residents(
    skip: int = 0, 
    limit: int = 100,
    household_id: Optional[int] = Query(None, description="Filter by household"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return crud_residents.get_residents(db, skip=skip, limit=limit, household_id=household_id)

@router.get("/{resident_id}", response_model=ResidentResponse)
async def get_resident(resident_id: int, db: Session = Depends(get_db),
                       current_user: User = Depends(get_current_user)):
    resident = crud_residents.get_resident(db, resident_id)
    if not resident:
        raise HTTPException(status_code=404, detail="Resident not found")
    return resident

@router.post("/", response_model=ResidentResponse, status_code=status.HTTP_201_CREATED)
async def create_resident(resident: ResidentCreate, db: Session = Depends(get_db),
                          current_user: User = Depends(require_roles("Admin", "Encoder"))):
    return crud_residents.create_resident(db, resident)

@router.put("/{resident_id}", response_model=ResidentResponse)
async def update_resident(resident_id: int, resident: ResidentUpdate, 
                          db: Session = Depends(get_db),
                          current_user: User = Depends(require_roles("Admin", "Encoder"))):
    updated = crud_residents.update_resident(db, resident_id, resident)
    if not updated:
        raise HTTPException(status_code=404, detail="Resident not found")
    return updated

@router.delete("/{resident_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_resident(resident_id: int, db: Session = Depends(get_db),
                          current_user: User = Depends(require_roles("Admin"))):
    if not crud_residents.delete_resident(db, resident_id):
        raise HTTPException(status_code=404, detail="Resident not found")
