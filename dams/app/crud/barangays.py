from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models import Barangay, Household
from ..schemas import BarangayCreate


def get_barangays(db: Session):
    return db.query(Barangay).order_by(Barangay.name).all()


def get_barangay(db: Session, barangay_id: int):
    return db.query(Barangay).filter(Barangay.barangay_id == barangay_id).first()


def get_barangay_by_name(db: Session, name: str):
    return db.query(Barangay).filter(func.lower(Barangay.name) == func.lower(name)).first()


def create_barangay(db: Session, barangay: BarangayCreate):
    db_barangay = Barangay(name=barangay.name.strip(), municipality_id=barangay.municipality_id)
    db.add(db_barangay)
    db.commit()
    db.refresh(db_barangay)
    return db_barangay


def delete_barangay(db: Session, barangay_id: int):
    db_barangay = get_barangay(db, barangay_id)
    if db_barangay:
        db.delete(db_barangay)
        db.commit()
        return True
    return False


def sync_barangays_from_households(db: Session):
    """Sync existing barangay names from households table"""
    from ..models import Municipality
    # Get or create default municipality
    default_muni = db.query(Municipality).first()
    if not default_muni:
        default_muni = Municipality(name="Default Municipality")
        db.add(default_muni)
        db.commit()
        db.refresh(default_muni)
    
    existing = db.query(Household.barangay_location).distinct().all()
    added = 0
    for (name,) in existing:
        if name and not get_barangay_by_name(db, name):
            db.add(Barangay(name=name.strip(), municipality_id=default_muni.municipality_id))
            added += 1
    if added:
        db.commit()
    return added
