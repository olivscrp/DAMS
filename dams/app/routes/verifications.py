from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..schemas import VerificationResponse, VerificationCreate
from ..auth import get_current_user, require_roles
from ..models import User
from ..crud import verifications as crud_verifications

router = APIRouter(prefix="/verifications", tags=["Verifications"])

@router.get("/", response_model=List[VerificationResponse])
async def get_verifications(
    skip: int = 0, 
    limit: int = 100,
    damage_id: Optional[int] = Query(None, description="Filter by damage report"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return crud_verifications.get_verifications(db, skip=skip, limit=limit, damage_id=damage_id)

@router.get("/{verification_id}", response_model=VerificationResponse)
async def get_verification(verification_id: int, db: Session = Depends(get_db),
                           current_user: User = Depends(get_current_user)):
    verification = crud_verifications.get_verification(db, verification_id)
    if not verification:
        raise HTTPException(status_code=404, detail="Verification not found")
    return verification

@router.post("/", response_model=VerificationResponse, status_code=status.HTTP_201_CREATED)
async def create_verification(verification: VerificationCreate, db: Session = Depends(get_db),
                              current_user: User = Depends(require_roles("Admin", "Responder"))):
    result = crud_verifications.create_verification(db, verification, responder_id=current_user.user_id)
    if not result:
        raise HTTPException(status_code=404, detail="Damage report not found")
    return result

@router.delete("/{verification_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_verification(verification_id: int, db: Session = Depends(get_db),
                              current_user: User = Depends(require_roles("Admin"))):
    if not crud_verifications.delete_verification(db, verification_id):
        raise HTTPException(status_code=404, detail="Verification not found")
