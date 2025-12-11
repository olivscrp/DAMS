from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..schemas import HouseholdResponse, HouseholdCreate, HouseholdUpdate
from ..auth import get_current_user, require_roles
from ..models import User
from ..crud import households as crud_households

router = APIRouter(prefix="/households", tags=["Households"])

@router.get("/", response_model=List[HouseholdResponse])
async def get_households(
    skip: int = 0, 
    limit: int = 100,
    status: Optional[str] = Query(None, description="Filter by status: served/unserved"),
    barangay: Optional[str] = Query(None, description="Filter by barangay"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return crud_households.get_households(db, skip=skip, limit=limit, status=status, barangay=barangay)

@router.get("/served", response_model=List[HouseholdResponse])
async def get_served_households(db: Session = Depends(get_db),
                                current_user: User = Depends(get_current_user)):
    return crud_households.get_served_households(db)

@router.get("/unserved", response_model=List[HouseholdResponse])
async def get_unserved_households(db: Session = Depends(get_db),
                                  current_user: User = Depends(get_current_user)):
    return crud_households.get_unserved_households(db)

@router.get("/{household_id}", response_model=HouseholdResponse)
async def get_household(household_id: int, db: Session = Depends(get_db),
                        current_user: User = Depends(get_current_user)):
    household = crud_households.get_household(db, household_id)
    if not household:
        raise HTTPException(status_code=404, detail="Household not found")
    return household

@router.post("/", response_model=HouseholdResponse, status_code=status.HTTP_201_CREATED)
async def create_household(household: HouseholdCreate, db: Session = Depends(get_db),
                           current_user: User = Depends(require_roles("Admin", "Encoder"))):
    return crud_households.create_household(db, household, created_by=current_user.user_id)

@router.put("/{household_id}", response_model=HouseholdResponse)
async def update_household(household_id: int, household: HouseholdUpdate, 
                           db: Session = Depends(get_db),
                           current_user: User = Depends(require_roles("Admin", "Encoder"))):
    updated = crud_households.update_household(db, household_id, household)
    if not updated:
        raise HTTPException(status_code=404, detail="Household not found")
    return updated

@router.delete("/{household_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_household(household_id: int, db: Session = Depends(get_db),
                           current_user: User = Depends(require_roles("Admin"))):
    if not crud_households.delete_household(db, household_id):
        raise HTTPException(status_code=404, detail="Household not found")
