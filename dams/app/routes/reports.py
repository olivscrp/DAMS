from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..database import get_db
from ..schemas import DashboardStats
from ..auth import get_current_user
from ..models import User, Household, DamageReport, AssistanceDistribution

router = APIRouter(prefix="/reports", tags=["Reports & Dashboard"])

@router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats(db: Session = Depends(get_db),
                              current_user: User = Depends(get_current_user)):
    total_households = db.query(func.count(Household.household_id)).scalar()
    served = db.query(func.count(Household.household_id)).filter(Household.status == 'served').scalar()
    unserved = db.query(func.count(Household.household_id)).filter(Household.status == 'unserved').scalar()
    total_reports = db.query(func.count(DamageReport.damage_id)).scalar()
    pending = db.query(func.count(DamageReport.damage_id)).filter(DamageReport.verification_status == 'Pending').scalar()
    total_distributions = db.query(func.count(AssistanceDistribution.distribution_id)).scalar()
    
    return DashboardStats(
        total_households=total_households or 0,
        served_households=served or 0,
        unserved_households=unserved or 0,
        total_damage_reports=total_reports or 0,
        pending_verifications=pending or 0,
        total_distributions=total_distributions or 0
    )

@router.get("/households-not-assisted")
async def get_households_not_assisted(db: Session = Depends(get_db),
                                      current_user: User = Depends(get_current_user)):
    """Get households that have verified damage but haven't received any assistance"""
    from sqlalchemy import and_, not_, exists
    
    subquery = db.query(AssistanceDistribution.household_id).distinct()
    
    households = db.query(Household).join(
        DamageReport, Household.household_id == DamageReport.household_id
    ).filter(
        and_(
            DamageReport.verification_status == 'Verified',
            ~Household.household_id.in_(subquery)
        )
    ).distinct().all()
    
    return [{
        "household_id": h.household_id,
        "household_head": h.household_head,
        "barangay_location": h.barangay_location,
        "family_count": h.family_count
    } for h in households]

@router.get("/barangay-summary")
async def get_barangay_summary(db: Session = Depends(get_db),
                               current_user: User = Depends(get_current_user)):
    """Get summary statistics per barangay"""
    results = db.query(
        Household.barangay_location,
        func.count(Household.household_id).label('total_households'),
        func.sum(func.case((Household.status == 'served', 1), else_=0)).label('served'),
        func.sum(func.case((Household.status == 'unserved', 1), else_=0)).label('unserved')
    ).group_by(Household.barangay_location).all()
    
    return [{
        "barangay": r[0],
        "total_households": r[1],
        "served": int(r[2] or 0),
        "unserved": int(r[3] or 0)
    } for r in results]
