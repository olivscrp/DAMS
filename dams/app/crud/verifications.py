from sqlalchemy.orm import Session
from typing import List, Optional
from ..models import Verification, DamageReport
from ..schemas import VerificationCreate

def get_verification(db: Session, verification_id: int) -> Optional[Verification]:
    return db.query(Verification).filter(Verification.verification_id == verification_id).first()

def get_verifications(db: Session, skip: int = 0, limit: int = 100, damage_id: int = None) -> List[Verification]:
    query = db.query(Verification)
    if damage_id:
        query = query.filter(Verification.damage_id == damage_id)
    return query.order_by(Verification.verification_date.desc()).offset(skip).limit(limit).all()

def create_verification(db: Session, verification: VerificationCreate, responder_id: int = None) -> Optional[Verification]:
    # Check if damage report exists
    damage_report = db.query(DamageReport).filter(DamageReport.damage_id == verification.damage_id).first()
    if not damage_report:
        return None
    
    # Create verification record
    db_verification = Verification(
        damage_id=verification.damage_id,
        responder_id=responder_id,
        verification_notes=verification.verification_notes,
        photo_evidence=verification.photo_evidence
    )
    db.add(db_verification)
    
    # Update damage report status
    damage_report.verification_status = verification.new_status.value
    
    db.commit()
    db.refresh(db_verification)
    return db_verification

def delete_verification(db: Session, verification_id: int) -> bool:
    db_verification = get_verification(db, verification_id)
    if not db_verification:
        return False
    db.delete(db_verification)
    db.commit()
    return True
