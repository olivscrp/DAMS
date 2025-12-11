from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum

# Enums
class UserRole(str, Enum):
    Admin = "Admin"
    Encoder = "Encoder"
    Responder = "Responder"

class HouseholdStatus(str, Enum):
    served = "served"
    unserved = "unserved"
    partially_served = "partially_served"

class DamageLevel(str, Enum):
    Minor = "Minor"
    Moderate = "Moderate"
    Severe = "Severe"
    Total = "Total"

class VerificationStatus(str, Enum):
    Pending = "Pending"
    Verified = "Verified"
    Rejected = "Rejected"

# User Schemas
class UserBase(BaseModel):
    full_name: str = Field(..., max_length=100)
    username: str = Field(..., max_length=50)
    role: UserRole

class UserCreate(UserBase):
    password: str = Field(..., min_length=6)

class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=100)
    role: Optional[UserRole] = None

class UserResponse(UserBase):
    user_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None


# Household Schemas
class HouseholdBase(BaseModel):
    household_head: str = Field(..., max_length=100)
    barangay_location: str = Field(..., max_length=100)
    family_count: int = Field(..., gt=0)

class HouseholdCreate(HouseholdBase):
    pass

class HouseholdUpdate(BaseModel):
    household_head: Optional[str] = Field(None, max_length=100)
    barangay_location: Optional[str] = Field(None, max_length=100)
    family_count: Optional[int] = Field(None, gt=0)
    status: Optional[HouseholdStatus] = None

class HouseholdResponse(HouseholdBase):
    household_id: int
    status: HouseholdStatus
    priority_level: Optional[int] = 0
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Resident Schemas
class ResidentBase(BaseModel):
    full_name: str = Field(..., max_length=100)
    address: Optional[str] = Field(None, max_length=255)
    contact_number: Optional[str] = Field(None, max_length=20)

class ResidentCreate(ResidentBase):
    household_id: int

class ResidentUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=100)
    address: Optional[str] = Field(None, max_length=255)
    contact_number: Optional[str] = Field(None, max_length=20)
    household_id: Optional[int] = None

class ResidentResponse(ResidentBase):
    resident_id: int
    household_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

# Category Schemas
class CategoryBase(BaseModel):
    name: str = Field(..., max_length=50)
    description: Optional[str] = Field(None, max_length=255)

class CategoryCreate(CategoryBase):
    pass

class CategoryResponse(CategoryBase):
    category_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True


# Relief Item Schemas
class ReliefItemBase(BaseModel):
    item_name: str = Field(..., max_length=100)
    category_id: int
    stock_quantity: int = Field(default=0, ge=0)
    minimum_stock: Optional[int] = Field(default=10, ge=0)
    unit: Optional[str] = Field(default='piece', max_length=20)

class ReliefItemCreate(ReliefItemBase):
    pass

class ReliefItemUpdate(BaseModel):
    item_name: Optional[str] = Field(None, max_length=100)
    category_id: Optional[int] = None
    stock_quantity: Optional[int] = Field(None, ge=0)
    minimum_stock: Optional[int] = Field(None, ge=0)
    unit: Optional[str] = Field(None, max_length=20)

class ReliefItemResponse(ReliefItemBase):
    item_id: int
    category_name: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Damage Report Schemas
class DamageReportBase(BaseModel):
    household_id: int
    damage_level: DamageLevel
    description: Optional[str] = None

class DamageReportCreate(DamageReportBase):
    pass

class DamageReportUpdate(BaseModel):
    damage_level: Optional[DamageLevel] = None
    description: Optional[str] = None
    verification_status: Optional[VerificationStatus] = None

class DamageReportResponse(DamageReportBase):
    damage_id: int
    reporter_id: Optional[int]
    report_date: datetime
    verification_status: VerificationStatus
    
    class Config:
        from_attributes = True

# Verification Schemas
class VerificationBase(BaseModel):
    damage_id: int
    verification_notes: Optional[str] = None
    photo_evidence: Optional[str] = Field(None, max_length=500)

class VerificationCreate(VerificationBase):
    new_status: VerificationStatus = VerificationStatus.Verified

class VerificationResponse(VerificationBase):
    verification_id: int
    responder_id: Optional[int]
    verification_date: datetime
    
    class Config:
        from_attributes = True

# Distribution Schemas
class DistributionBase(BaseModel):
    household_id: int
    item_id: int
    quantity: int = Field(..., gt=0)

class DistributionCreate(DistributionBase):
    pass

class DistributionResponse(DistributionBase):
    distribution_id: int
    distribution_date: datetime
    encoded_by: Optional[int]
    
    class Config:
        from_attributes = True

# Dashboard/Report Schemas
class DashboardStats(BaseModel):
    total_households: int
    served_households: int
    unserved_households: int
    total_damage_reports: int
    pending_verifications: int
    total_distributions: int

class DamageSeveritySummary(BaseModel):
    damage_level: str
    count: int

class InventoryStatus(BaseModel):
    item_id: int
    item_name: str
    category_id: int
    category_name: Optional[str] = None
    stock_quantity: int
    distributed_quantity: int


# Barangay Schemas
class BarangayBase(BaseModel):
    name: str = Field(..., max_length=100)

class BarangayCreate(BarangayBase):
    municipality_id: int

class BarangayResponse(BarangayBase):
    barangay_id: int
    municipality_id: Optional[int] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


# Municipality Schemas
class MunicipalityBase(BaseModel):
    name: str = Field(..., max_length=100)

class MunicipalityCreate(MunicipalityBase):
    pass

class MunicipalityResponse(MunicipalityBase):
    municipality_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True
