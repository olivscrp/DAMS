from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from ..models import ReliefItem, Category
from ..schemas import ReliefItemCreate, ReliefItemUpdate


def get_relief_item(db: Session, item_id: int) -> Optional[ReliefItem]:
    return db.query(ReliefItem).options(joinedload(ReliefItem.category)).filter(ReliefItem.item_id == item_id).first()


def get_relief_items(db: Session, skip: int = 0, limit: int = 100, category_id: int = None) -> List[ReliefItem]:
    query = db.query(ReliefItem).options(joinedload(ReliefItem.category))
    if category_id:
        query = query.filter(ReliefItem.category_id == category_id)
    return query.offset(skip).limit(limit).all()

def get_low_stock_items(db: Session, threshold: int = 10) -> List[ReliefItem]:
    return db.query(ReliefItem).options(joinedload(ReliefItem.category)).filter(ReliefItem.stock_quantity <= threshold).all()

def create_relief_item(db: Session, item: ReliefItemCreate) -> ReliefItem:
    db_item = ReliefItem(**item.model_dump())
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    return db_item

def update_relief_item(db: Session, item_id: int, item: ReliefItemUpdate) -> Optional[ReliefItem]:
    db_item = get_relief_item(db, item_id)
    if not db_item:
        return None
    update_data = item.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_item, key, value)
    db.commit()
    db.refresh(db_item)
    return db_item

def delete_relief_item(db: Session, item_id: int) -> bool:
    db_item = get_relief_item(db, item_id)
    if not db_item:
        return False
    db.delete(db_item)
    db.commit()
    return True

def update_stock(db: Session, item_id: int, quantity_change: int, adjusted_by: int = None) -> Optional[ReliefItem]:
    """Update stock using sp_update_stock stored procedure"""
    from sqlalchemy import text
    
    db_item = get_relief_item(db, item_id)
    if not db_item:
        return None
    
    try:
        # Determine operation type
        operation = 'ADD' if quantity_change > 0 else 'SUBTRACT'
        quantity = abs(quantity_change)
        
        db.execute(
            text("CALL sp_update_stock(:item_id, :quantity, :operation)"),
            {
                "item_id": item_id,
                "quantity": quantity,
                "operation": operation
            }
        )
        db.commit()
        db.refresh(db_item)
        return db_item
    except Exception as e:
        db.rollback()
        return None
