from sqlalchemy.orm import Session
from sqlalchemy import text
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
    """Create verification using sp_verify_damage_report stored procedure"""
    # Check if damage report exists
    damage_report = db.query(DamageReport).filter(DamageReport.damage_id == verification.damage_id).first()
    if not damage_report:
        return None
    
    try:
        # Use stored procedure for atomic transaction
        db.execute(
            text("CALL sp_verify_damage_report(:damage_id, :responder_id, :status, :notes)"),
            {
                "damage_id": verification.damage_id,
                "responder_id": responder_id,
                "status": verification.new_status.value if hasattr(verification.new_status, 'value') else verification.new_status,
                "notes": verification.verification_notes
            }
        )
        db.commit()
        # Get the newly created verification
        return db.query(Verification).filter(
            Verification.damage_id == verification.damage_id
        ).order_by(Verification.verification_id.desc()).first()
    except Exception as e:
        db.rollback()
        raise e

def delete_verification(db: Session, verification_id: int) -> bool:
    db_verification = get_verification(db, verification_id)
    if not db_verification:
        return False
    db.delete(db_verification)
    db.commit()
    return True
