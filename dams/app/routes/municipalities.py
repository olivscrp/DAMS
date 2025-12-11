from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..schemas import MunicipalityCreate, MunicipalityResponse
from ..crud import municipalities as crud
from ..auth import get_current_user

router = APIRouter(prefix="/municipalities", tags=["municipalities"])


@router.get("/", response_model=List[MunicipalityResponse])
def list_municipalities(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return crud.get_municipalities(db)


@router.post("/", response_model=MunicipalityResponse)
def create_municipality(municipality: MunicipalityCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    existing = crud.get_municipality_by_name(db, municipality.name)
    if existing:
        raise HTTPException(status_code=400, detail="Municipality already exists")
    return crud.create_municipality(db, municipality)


@router.delete("/{municipality_id}")
def delete_municipality(municipality_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="Admin only")
    if not crud.delete_municipality(db, municipality_id):
        raise HTTPException(status_code=404, detail="Municipality not found")
    return {"message": "Deleted"}
