from sqlalchemy.orm import Session
from typing import List, Optional
from ..models import ReliefItem
from ..schemas import ReliefItemCreate, ReliefItemUpdate

def get_relief_item(db: Session, item_id: int) -> Optional[ReliefItem]:
    return db.query(ReliefItem).filter(ReliefItem.item_id == item_id).first()

def get_relief_items(db: Session, skip: int = 0, limit: int = 100, category: str = None) -> List[ReliefItem]:
    query = db.query(ReliefItem)
    if category:
        query = query.filter(ReliefItem.category.ilike(f"%{category}%"))
    return query.offset(skip).limit(limit).all()

def get_low_stock_items(db: Session, threshold: int = 10) -> List[ReliefItem]:
    return db.query(ReliefItem).filter(ReliefItem.stock_quantity <= threshold).all()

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

def update_stock(db: Session, item_id: int, quantity_change: int) -> Optional[ReliefItem]:
    db_item = get_relief_item(db, item_id)
    if not db_item:
        return None
    new_quantity = db_item.stock_quantity + quantity_change
    if new_quantity < 0:
        return None
    db_item.stock_quantity = new_quantity
    db.commit()
    db.refresh(db_item)
    return db_item
