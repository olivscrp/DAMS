from sqlalchemy.orm import Session
from sqlalchemy import func, text
from typing import List, Optional, Dict
from ..models import DamageReport
from ..schemas import DamageReportCreate, DamageReportUpdate

def get_damage_report(db: Session, damage_id: int) -> Optional[DamageReport]:
    return db.query(DamageReport).filter(DamageReport.damage_id == damage_id).first()

def get_damage_reports(db: Session, skip: int = 0, limit: int = 100, 
                       status: str = None, damage_level: str = None,
                       household_id: int = None) -> List[DamageReport]:
    query = db.query(DamageReport)
    if status:
        query = query.filter(DamageReport.verification_status == status)
    if damage_level:
        query = query.filter(DamageReport.damage_level == damage_level)
    if household_id:
        query = query.filter(DamageReport.household_id == household_id)
    return query.order_by(DamageReport.report_date.desc()).offset(skip).limit(limit).all()

def get_unverified_reports(db: Session) -> List[DamageReport]:
    return db.query(DamageReport).filter(DamageReport.verification_status == 'Pending').all()

def get_damage_severity_summary(db: Session) -> List[Dict]:
    results = db.query(
        DamageReport.damage_level,
        func.count(DamageReport.damage_id).label('count')
    ).group_by(DamageReport.damage_level).all()
    return [{"damage_level": r[0], "count": r[1]} for r in results]

def create_damage_report(db: Session, report: DamageReportCreate, reporter_id: int = None) -> DamageReport:
    """Create damage report using sp_create_damage_report stored procedure"""
    try:
        db.execute(
            text("CALL sp_create_damage_report(:household_id, :reporter_id, :damage_level, :description)"),
            {
                "household_id": report.household_id,
                "reporter_id": reporter_id,
                "damage_level": report.damage_level.value if hasattr(report.damage_level, 'value') else report.damage_level,
                "description": report.description
            }
        )
        db.commit()
        # Get the newly created report
        return db.query(DamageReport).filter(
            DamageReport.household_id == report.household_id
        ).order_by(DamageReport.damage_id.desc()).first()
    except Exception as e:
        db.rollback()
        raise e

def update_damage_report(db: Session, damage_id: int, report: DamageReportUpdate) -> Optional[DamageReport]:
    db_report = get_damage_report(db, damage_id)
    if not db_report:
        return None
    update_data = report.model_dump(exclude_unset=True)
    if 'damage_level' in update_data and update_data['damage_level']:
        update_data['damage_level'] = update_data['damage_level'].value
    if 'verification_status' in update_data and update_data['verification_status']:
        update_data['verification_status'] = update_data['verification_status'].value
    for key, value in update_data.items():
        setattr(db_report, key, value)
    db.commit()
    db.refresh(db_report)
    return db_report

def delete_damage_report(db: Session, damage_id: int) -> bool:
    db_report = get_damage_report(db, damage_id)
    if not db_report:
        return False
    db.delete(db_report)
    db.commit()
    return True
