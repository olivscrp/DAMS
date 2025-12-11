from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..schemas import BarangayCreate, BarangayResponse
from ..crud import barangays as crud
from ..auth import get_current_user

router = APIRouter(prefix="/barangays", tags=["barangays"])


@router.get("/", response_model=List[BarangayResponse])
def list_barangays(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return crud.get_barangays(db)


@router.post("/", response_model=BarangayResponse)
def create_barangay(barangay: BarangayCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    existing = crud.get_barangay_by_name(db, barangay.name)
    if existing:
        raise HTTPException(status_code=400, detail="Barangay already exists")
    return crud.create_barangay(db, barangay)


@router.delete("/{barangay_id}")
def delete_barangay(barangay_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="Admin only")
    if not crud.delete_barangay(db, barangay_id):
        raise HTTPException(status_code=404, detail="Barangay not found")
    return {"message": "Deleted"}


@router.post("/sync")
def sync_barangays(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Sync barangays from existing household data"""
    added = crud.sync_barangays_from_households(db)
    return {"message": f"Synced {added} barangays"}
