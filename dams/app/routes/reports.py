from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..database import get_db
from ..schemas import DashboardStats
from ..auth import get_current_user
from ..models import User, Household, DamageReport, AssistanceDistribution, ReliefItem
import csv
import io
from datetime import datetime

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
    # Get all households and compute summary in Python (simpler, avoids SQLAlchemy version issues)
    households = db.query(Household).all()
    
    barangay_data = {}
    for h in households:
        brgy = h.barangay_location
        if brgy not in barangay_data:
            barangay_data[brgy] = {"total": 0, "served": 0, "unserved": 0}
        barangay_data[brgy]["total"] += 1
        if h.status == "served":
            barangay_data[brgy]["served"] += 1
        else:
            barangay_data[brgy]["unserved"] += 1
    
    return [{
        "barangay": brgy,
        "total_households": data["total"],
        "served": data["served"],
        "unserved": data["unserved"]
    } for brgy, data in barangay_data.items()]


@router.get("/export/households")
async def export_households_csv(db: Session = Depends(get_db),
                                current_user: User = Depends(get_current_user)):
    """Export all households data as CSV"""
    households = db.query(Household).order_by(Household.household_id.desc()).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow(['Household ID', 'Household Head', 'Barangay', 'Family Count', 
                     'Status', 'Created At'])
    
    # Data rows
    for h in households:
        writer.writerow([
            h.household_id,
            h.household_head,
            h.barangay_location,
            h.family_count,
            h.status,
            h.created_at.strftime('%Y-%m-%d %H:%M') if h.created_at else ''
        ])
    
    output.seek(0)
    filename = f"households_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/export/distributions")
async def export_distributions_csv(db: Session = Depends(get_db),
                                   current_user: User = Depends(get_current_user)):
    """Export all distributions data as CSV"""
    distributions = db.query(
        AssistanceDistribution,
        Household.household_head,
        Household.barangay_location,
        ReliefItem.item_name
    ).join(
        Household, AssistanceDistribution.household_id == Household.household_id
    ).join(
        ReliefItem, AssistanceDistribution.item_id == ReliefItem.item_id
    ).order_by(AssistanceDistribution.distribution_date.desc()).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow(['Distribution ID', 'Household Head', 'Barangay', 'Item', 
                     'Quantity', 'Distribution Date'])
    
    # Data rows
    for d, head, barangay, item in distributions:
        writer.writerow([
            d.distribution_id,
            head,
            barangay,
            item,
            d.quantity,
            d.distribution_date.strftime('%Y-%m-%d %H:%M') if d.distribution_date else ''
        ])
    
    output.seek(0)
    filename = f"distributions_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/export/damage-reports")
async def export_damage_reports_csv(db: Session = Depends(get_db),
                                    current_user: User = Depends(get_current_user)):
    """Export all damage reports as CSV"""
    reports = db.query(
        DamageReport,
        Household.household_head,
        Household.barangay_location
    ).join(
        Household, DamageReport.household_id == Household.household_id
    ).order_by(DamageReport.report_date.desc()).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow(['Report ID', 'Household Head', 'Barangay', 'Damage Level', 
                     'Description', 'Verification Status', 'Report Date'])
    
    # Data rows
    for r, head, barangay in reports:
        writer.writerow([
            r.damage_id,
            head,
            barangay,
            r.damage_level,
            r.description or '',
            r.verification_status,
            r.report_date.strftime('%Y-%m-%d %H:%M') if r.report_date else ''
        ])
    
    output.seek(0)
    filename = f"damage_reports_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/export/inventory")
async def export_inventory_csv(db: Session = Depends(get_db),
                               current_user: User = Depends(get_current_user)):
    """Export inventory/relief items as CSV"""
    from ..models import Category
    
    items = db.query(
        ReliefItem,
        Category.name.label('category_name')
    ).join(
        Category, ReliefItem.category_id == Category.category_id
    ).order_by(Category.name, ReliefItem.item_name).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow(['Item ID', 'Item Name', 'Category', 'Stock Quantity', 'Last Updated'])
    
    # Data rows
    for item, category_name in items:
        writer.writerow([
            item.item_id,
            item.item_name,
            category_name,
            item.stock_quantity,
            item.updated_at.strftime('%Y-%m-%d %H:%M') if item.updated_at else ''
        ])
    
    output.seek(0)
    filename = f"inventory_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
