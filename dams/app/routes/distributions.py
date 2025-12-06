from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..schemas import DistributionResponse, DistributionCreate, InventoryStatus
from ..auth import get_current_user, require_roles
from ..models import User
from ..crud import distributions as crud_distributions

router = APIRouter(prefix="/distributions", tags=["Distributions"])

@router.get("/", response_model=List[DistributionResponse])
async def get_distributions(
    skip: int = 0, 
    limit: int = 100,
    household_id: Optional[int] = Query(None, description="Filter by household"),
    item_id: Optional[int] = Query(None, description="Filter by item"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return crud_distributions.get_distributions(db, skip=skip, limit=limit, 
                                                household_id=household_id, item_id=item_id)

@router.get("/summary", response_model=List[InventoryStatus])
async def get_distribution_summary(db: Session = Depends(get_db),
                                   current_user: User = Depends(get_current_user)):
    return crud_distributions.get_distribution_summary(db)

@router.get("/{distribution_id}", response_model=DistributionResponse)
async def get_distribution(distribution_id: int, db: Session = Depends(get_db),
                           current_user: User = Depends(get_current_user)):
    distribution = crud_distributions.get_distribution(db, distribution_id)
    if not distribution:
        raise HTTPException(status_code=404, detail="Distribution not found")
    return distribution

@router.post("/", response_model=DistributionResponse, status_code=status.HTTP_201_CREATED)
async def create_distribution(
    distribution: DistributionCreate, 
    allow_duplicate: bool = Query(False, description="Allow duplicate distribution to same household"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Encoder"))
):
    result = crud_distributions.create_distribution(
        db, distribution, 
        encoded_by=current_user.user_id,
        allow_duplicate=allow_duplicate
    )
    if not result:
        raise HTTPException(
            status_code=400, 
            detail="Cannot create distribution (duplicate exists, insufficient stock, or invalid IDs)"
        )
    return result

@router.delete("/{distribution_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_distribution(distribution_id: int, db: Session = Depends(get_db),
                              current_user: User = Depends(require_roles("Admin"))):
    if not crud_distributions.delete_distribution(db, distribution_id):
        raise HTTPException(status_code=404, detail="Distribution not found")
