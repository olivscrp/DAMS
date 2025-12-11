from sqlalchemy.orm import Session
from sqlalchemy import func, text
from typing import List, Optional
from ..models import AssistanceDistribution, ReliefItem, Household
from ..schemas import DistributionCreate

def get_distribution(db: Session, distribution_id: int) -> Optional[AssistanceDistribution]:
    return db.query(AssistanceDistribution).filter(AssistanceDistribution.distribution_id == distribution_id).first()

def get_distributions(db: Session, skip: int = 0, limit: int = 100, 
                      household_id: int = None, item_id: int = None) -> List[AssistanceDistribution]:
    query = db.query(AssistanceDistribution)
    if household_id:
        query = query.filter(AssistanceDistribution.household_id == household_id)
    if item_id:
        query = query.filter(AssistanceDistribution.item_id == item_id)
    return query.order_by(AssistanceDistribution.distribution_date.desc()).offset(skip).limit(limit).all()

def check_duplicate_distribution(db: Session, household_id: int, item_id: int) -> bool:
    """Check if household already received this item type"""
    existing = db.query(AssistanceDistribution).filter(
        AssistanceDistribution.household_id == household_id,
        AssistanceDistribution.item_id == item_id
    ).first()
    return existing is not None

def create_distribution(db: Session, distribution: DistributionCreate, 
                        encoded_by: int = None, allow_duplicate: bool = False) -> Optional[AssistanceDistribution]:
    """Create distribution using sp_distribute_relief stored procedure"""
    # Check for duplicate unless explicitly allowed
    if not allow_duplicate and check_duplicate_distribution(db, distribution.household_id, distribution.item_id):
        return None
    
    try:
        db.execute(
            text("CALL sp_distribute_relief(:household_id, :item_id, :quantity, :encoded_by)"),
            {
                "household_id": distribution.household_id,
                "item_id": distribution.item_id,
                "quantity": distribution.quantity,
                "encoded_by": encoded_by
            }
        )
        db.commit()
        # Get the newly created distribution
        return db.query(AssistanceDistribution).filter(
            AssistanceDistribution.household_id == distribution.household_id,
            AssistanceDistribution.item_id == distribution.item_id
        ).order_by(AssistanceDistribution.distribution_id.desc()).first()
    except Exception as e:
        db.rollback()
        return None

def get_distribution_summary(db: Session) -> List[dict]:
    """Get total distributed quantity per item"""
    from ..models import Category
    
    results = db.query(
        ReliefItem.item_id,
        ReliefItem.item_name,
        ReliefItem.category_id,
        Category.name.label('category_name'),
        ReliefItem.stock_quantity,
        func.coalesce(func.sum(AssistanceDistribution.quantity), 0).label('distributed')
    ).join(Category, ReliefItem.category_id == Category.category_id
    ).outerjoin(AssistanceDistribution).group_by(
        ReliefItem.item_id, ReliefItem.item_name, ReliefItem.category_id, Category.name, ReliefItem.stock_quantity
    ).all()
    
    return [{
        "item_id": r[0],
        "item_name": r[1],
        "category_id": r[2],
        "category_name": r[3],
        "stock_quantity": r[4],
        "distributed_quantity": int(r[5])
    } for r in results]

def delete_distribution(db: Session, distribution_id: int) -> bool:
    db_distribution = get_distribution(db, distribution_id)
    if not db_distribution:
        return False
    
    # Restore stock
    item = db.query(ReliefItem).filter(ReliefItem.item_id == db_distribution.item_id).first()
    if item:
        item.stock_quantity += db_distribution.quantity
    
    db.delete(db_distribution)
    db.commit()
    return True
