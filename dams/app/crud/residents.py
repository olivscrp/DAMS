from sqlalchemy.orm import Session
from typing import List, Optional
from ..models import Resident
from ..schemas import ResidentCreate, ResidentUpdate

def get_resident(db: Session, resident_id: int) -> Optional[Resident]:
    return db.query(Resident).filter(Resident.resident_id == resident_id).first()

def get_residents(db: Session, skip: int = 0, limit: int = 100, household_id: int = None) -> List[Resident]:
    query = db.query(Resident)
    if household_id:
        query = query.filter(Resident.household_id == household_id)
    return query.offset(skip).limit(limit).all()

def create_resident(db: Session, resident: ResidentCreate) -> Resident:
    db_resident = Resident(**resident.model_dump())
    db.add(db_resident)
    db.commit()
    db.refresh(db_resident)
    return db_resident

def update_resident(db: Session, resident_id: int, resident: ResidentUpdate) -> Optional[Resident]:
    db_resident = get_resident(db, resident_id)
    if not db_resident:
        return None
    update_data = resident.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_resident, key, value)
    db.commit()
    db.refresh(db_resident)
    return db_resident

def delete_resident(db: Session, resident_id: int) -> bool:
    db_resident = get_resident(db, resident_id)
    if not db_resident:
        return False
    db.delete(db_resident)
    db.commit()
    return True
