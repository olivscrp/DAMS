from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models import Municipality
from ..schemas import MunicipalityCreate


def get_municipalities(db: Session):
    return db.query(Municipality).order_by(Municipality.name).all()


def get_municipality(db: Session, municipality_id: int):
    return db.query(Municipality).filter(Municipality.municipality_id == municipality_id).first()


def get_municipality_by_name(db: Session, name: str):
    return db.query(Municipality).filter(func.lower(Municipality.name) == func.lower(name)).first()


def create_municipality(db: Session, municipality: MunicipalityCreate):
    db_municipality = Municipality(name=municipality.name.strip())
    db.add(db_municipality)
    db.commit()
    db.refresh(db_municipality)
    return db_municipality


def delete_municipality(db: Session, municipality_id: int):
    db_municipality = get_municipality(db, municipality_id)
    if db_municipality:
        db.delete(db_municipality)
        db.commit()
        return True
    return False
