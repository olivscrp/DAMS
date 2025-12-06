from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..schemas import UserResponse, UserUpdate
from ..auth import get_current_user, require_roles
from ..models import User
from ..crud import users as crud_users

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("/", response_model=List[UserResponse])
async def get_users(skip: int = 0, limit: int = 100, 
                    db: Session = Depends(get_db),
                    current_user: User = Depends(require_roles("Admin"))):
    return crud_users.get_users(db, skip=skip, limit=limit)

@router.get("/me", response_model=UserResponse)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    return current_user

@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: int, db: Session = Depends(get_db),
                   current_user: User = Depends(require_roles("Admin"))):
    user = crud_users.get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@router.put("/{user_id}", response_model=UserResponse)
async def update_user(user_id: int, user: UserUpdate, db: Session = Depends(get_db),
                      current_user: User = Depends(require_roles("Admin"))):
    updated = crud_users.update_user(db, user_id, user)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return updated

@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(user_id: int, db: Session = Depends(get_db),
                      current_user: User = Depends(require_roles("Admin"))):
    if not crud_users.delete_user(db, user_id):
        raise HTTPException(status_code=404, detail="User not found")
