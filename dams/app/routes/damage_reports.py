from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..schemas import DamageReportResponse, DamageReportCreate, DamageReportUpdate, DamageSeveritySummary
from ..auth import get_current_user, require_roles
from ..models import User
from ..crud import damage_reports as crud_reports

router = APIRouter(prefix="/damage-reports", tags=["Damage Reports"])

@router.get("/", response_model=List[DamageReportResponse])
async def get_damage_reports(
    skip: int = 0, 
    limit: int = 100,
    status: Optional[str] = Query(None, description="Filter by verification status"),
    damage_level: Optional[str] = Query(None, description="Filter by damage level"),
    household_id: Optional[int] = Query(None, description="Filter by household"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return crud_reports.get_damage_reports(db, skip=skip, limit=limit, 
                                           status=status, damage_level=damage_level,
                                           household_id=household_id)

@router.get("/unverified", response_model=List[DamageReportResponse])
async def get_unverified_reports(db: Session = Depends(get_db),
                                 current_user: User = Depends(get_current_user)):
    return crud_reports.get_unverified_reports(db)

@router.get("/severity-summary", response_model=List[DamageSeveritySummary])
async def get_severity_summary(db: Session = Depends(get_db),
                               current_user: User = Depends(get_current_user)):
    return crud_reports.get_damage_severity_summary(db)

@router.get("/{damage_id}", response_model=DamageReportResponse)
async def get_damage_report(damage_id: int, db: Session = Depends(get_db),
                            current_user: User = Depends(get_current_user)):
    report = crud_reports.get_damage_report(db, damage_id)
    if not report:
        raise HTTPException(status_code=404, detail="Damage report not found")
    return report

@router.post("/", response_model=DamageReportResponse, status_code=status.HTTP_201_CREATED)
async def create_damage_report(report: DamageReportCreate, db: Session = Depends(get_db),
                               current_user: User = Depends(require_roles("Admin", "Encoder"))):
    return crud_reports.create_damage_report(db, report, reporter_id=current_user.user_id)

@router.put("/{damage_id}", response_model=DamageReportResponse)
async def update_damage_report(damage_id: int, report: DamageReportUpdate, 
                               db: Session = Depends(get_db),
                               current_user: User = Depends(require_roles("Admin", "Encoder", "Responder"))):
    updated = crud_reports.update_damage_report(db, damage_id, report)
    if not updated:
        raise HTTPException(status_code=404, detail="Damage report not found")
    return updated

@router.delete("/{damage_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_damage_report(damage_id: int, db: Session = Depends(get_db),
                               current_user: User = Depends(require_roles("Admin"))):
    if not crud_reports.delete_damage_report(db, damage_id):
        raise HTTPException(status_code=404, detail="Damage report not found")
