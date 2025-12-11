from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import List, Optional
from ..models import Household
from ..schemas import HouseholdCreate, HouseholdUpdate

def get_household(db: Session, household_id: int) -> Optional[Household]:
    return db.query(Household).filter(Household.household_id == household_id).first()

def get_households(db: Session, skip: int = 0, limit: int = 100, status: str = None, barangay: str = None) -> List[Household]:
    query = db.query(Household)
    if status:
        query = query.filter(Household.status == status)
    if barangay:
        query = query.filter(Household.barangay_location.ilike(f"%{barangay}%"))
    return query.offset(skip).limit(limit).all()

def get_served_households(db: Session) -> List[Household]:
    return db.query(Household).filter(Household.status == 'served').all()

def get_unserved_households(db: Session) -> List[Household]:
    return db.query(Household).filter(Household.status == 'unserved').all()

def create_household(db: Session, household: HouseholdCreate, created_by: int = None) -> Household:
    """Create household using sp_add_household stored procedure"""
    try:
        db.execute(
            text("CALL sp_add_household(:head, :barangay, :count, :created_by)"),
            {
                "head": household.household_head,
                "barangay": household.barangay_location,
                "count": household.family_count,
                "created_by": created_by
            }
        )
        db.commit()
        # Get the newly created household
        return db.query(Household).filter(
            Household.household_head == household.household_head
        ).order_by(Household.household_id.desc()).first()
    except Exception as e:
        db.rollback()
        raise e

def update_household(db: Session, household_id: int, household: HouseholdUpdate) -> Optional[Household]:
    db_household = get_household(db, household_id)
    if not db_household:
        return None
    update_data = household.model_dump(exclude_unset=True)
    if 'status' in update_data and update_data['status']:
        update_data['status'] = update_data['status'].value
    for key, value in update_data.items():
        setattr(db_household, key, value)
    db.commit()
    db.refresh(db_household)
    return db_household

def delete_household(db: Session, household_id: int) -> bool:
    db_household = get_household(db, household_id)
    if not db_household:
        return False
    db.delete(db_household)
    db.commit()
    return True
