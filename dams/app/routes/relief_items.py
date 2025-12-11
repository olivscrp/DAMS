from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from ..schemas import ReliefItemResponse, ReliefItemCreate, ReliefItemUpdate
from ..auth import get_current_user, require_roles
from ..models import User
from ..crud import relief_items as crud_items

router = APIRouter(prefix="/relief-items", tags=["Relief Items"])

@router.get("/", response_model=List[ReliefItemResponse])
async def get_relief_items(
    skip: int = 0, 
    limit: int = 100,
    category_id: Optional[int] = Query(None, description="Filter by category ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    items = crud_items.get_relief_items(db, skip=skip, limit=limit, category_id=category_id)
    # Add category_name to response
    result = []
    for item in items:
        item_dict = {
            "item_id": item.item_id,
            "item_name": item.item_name,
            "category_id": item.category_id,
            "category_name": item.category.name if item.category else None,
            "stock_quantity": item.stock_quantity,
            "minimum_stock": item.minimum_stock,
            "unit": item.unit,
            "created_at": item.created_at,
            "updated_at": item.updated_at
        }
        result.append(item_dict)
    return result

@router.get("/low-stock", response_model=List[ReliefItemResponse])
async def get_low_stock_items(
    threshold: int = Query(10, description="Stock threshold"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return crud_items.get_low_stock_items(db, threshold=threshold)

@router.get("/{item_id}", response_model=ReliefItemResponse)
async def get_relief_item(item_id: int, db: Session = Depends(get_db),
                          current_user: User = Depends(get_current_user)):
    item = crud_items.get_relief_item(db, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Relief item not found")
    return item

@router.post("/", response_model=ReliefItemResponse, status_code=status.HTTP_201_CREATED)
async def create_relief_item(item: ReliefItemCreate, db: Session = Depends(get_db),
                             current_user: User = Depends(require_roles("Admin", "Encoder"))):
    return crud_items.create_relief_item(db, item)

@router.put("/{item_id}", response_model=ReliefItemResponse)
async def update_relief_item(item_id: int, item: ReliefItemUpdate, 
                             db: Session = Depends(get_db),
                             current_user: User = Depends(require_roles("Admin", "Encoder"))):
    updated = crud_items.update_relief_item(db, item_id, item)
    if not updated:
        raise HTTPException(status_code=404, detail="Relief item not found")
    return updated

@router.patch("/{item_id}/stock", response_model=ReliefItemResponse)
async def update_stock(item_id: int, quantity_change: int, 
                       db: Session = Depends(get_db),
                       current_user: User = Depends(require_roles("Admin", "Encoder"))):
    updated = crud_items.update_stock(db, item_id, quantity_change)
    if not updated:
        raise HTTPException(status_code=400, detail="Cannot update stock (item not found or insufficient quantity)")
    return updated

@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_relief_item(item_id: int, db: Session = Depends(get_db),
                             current_user: User = Depends(require_roles("Admin"))):
    if not crud_items.delete_relief_item(db, item_id):
        raise HTTPException(status_code=404, detail="Relief item not found")
