from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime, CheckConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base


class Municipality(Base):
    __tablename__ = "municipalities"
    
    municipality_id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    created_at = Column(DateTime, server_default=func.now())
    
    barangays = relationship("Barangay", back_populates="municipality")


class Barangay(Base):
    __tablename__ = "barangays"
    
    barangay_id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, index=True)
    municipality_id = Column(Integer, ForeignKey("municipalities.municipality_id"), nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    
    municipality = relationship("Municipality", back_populates="barangays")


class User(Base):
    __tablename__ = "users"
    
    user_id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False)
    is_active = Column(Integer, default=True)
    last_login = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    
    __table_args__ = (
        CheckConstraint(role.in_(['Admin', 'Encoder', 'Responder']), name='check_user_role'),
    )
    
    damage_reports = relationship("DamageReport", back_populates="reporter")
    verifications = relationship("Verification", back_populates="responder")
    distributions = relationship("AssistanceDistribution", back_populates="encoder")

class Household(Base):
    __tablename__ = "households"
    
    household_id = Column(Integer, primary_key=True, index=True)
    household_head = Column(String(100), nullable=False)
    barangay_location = Column(String(100), nullable=False, index=True)
    family_count = Column(Integer, nullable=False)
    status = Column(String(20), default='unserved', index=True)
    priority_level = Column(Integer, default=0)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"))
    
    __table_args__ = (
        CheckConstraint(status.in_(['served', 'unserved', 'partially_served']), name='check_household_status'),
        CheckConstraint('family_count > 0', name='check_family_count'),
        CheckConstraint('priority_level >= 0 AND priority_level <= 5', name='check_priority_level'),
    )
    
    residents = relationship("Resident", back_populates="household", cascade="all, delete-orphan")
    damage_reports = relationship("DamageReport", back_populates="household", cascade="all, delete-orphan")
    distributions = relationship("AssistanceDistribution", back_populates="household", cascade="all, delete-orphan")
    creator = relationship("User", foreign_keys=[created_by])


class Resident(Base):
    __tablename__ = "residents"
    
    resident_id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    address = Column(String(255))
    contact_number = Column(String(20))
    age = Column(Integer)
    is_pwd = Column(Integer, default=False)
    is_senior = Column(Integer, default=False)
    household_id = Column(Integer, ForeignKey("households.household_id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    
    household = relationship("Household", back_populates="residents")

class Category(Base):
    __tablename__ = "categories"
    
    category_id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False, index=True)
    description = Column(String(255))
    created_at = Column(DateTime, server_default=func.now())
    
    relief_items = relationship("ReliefItem", back_populates="category")


class ReliefItem(Base):
    __tablename__ = "relief_items"
    
    item_id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String(100), nullable=False)
    category_id = Column(Integer, ForeignKey("categories.category_id"), nullable=False)
    stock_quantity = Column(Integer, default=0)
    minimum_stock = Column(Integer, default=10)
    unit = Column(String(20), default='piece')
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    
    __table_args__ = (
        CheckConstraint('stock_quantity >= 0', name='check_stock_quantity'),
    )
    
    category = relationship("Category", back_populates="relief_items")
    distributions = relationship("AssistanceDistribution", back_populates="item")

class DamageReport(Base):
    __tablename__ = "damage_reports"
    
    damage_id = Column(Integer, primary_key=True, index=True)
    household_id = Column(Integer, ForeignKey("households.household_id", ondelete="CASCADE"), nullable=False)
    reporter_id = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"))
    damage_level = Column(String(20), nullable=False, index=True)
    description = Column(Text)
    estimated_cost = Column(Integer)
    report_date = Column(DateTime, server_default=func.now())
    verification_status = Column(String(20), default='Pending', index=True)
    
    __table_args__ = (
        CheckConstraint(damage_level.in_(['Minor', 'Moderate', 'Severe', 'Total']), name='check_damage_level'),
        CheckConstraint(verification_status.in_(['Pending', 'Verified', 'Rejected']), name='check_verification_status'),
    )
    
    household = relationship("Household", back_populates="damage_reports")
    reporter = relationship("User", back_populates="damage_reports")
    verifications = relationship("Verification", back_populates="damage_report", cascade="all, delete-orphan")

class Verification(Base):
    __tablename__ = "verifications"
    
    verification_id = Column(Integer, primary_key=True, index=True)
    damage_id = Column(Integer, ForeignKey("damage_reports.damage_id", ondelete="CASCADE"), nullable=False)
    responder_id = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"))
    verification_notes = Column(Text)
    verification_date = Column(DateTime, server_default=func.now())
    photo_evidence = Column(String(500))
    is_approved = Column(Integer, default=False)
    
    damage_report = relationship("DamageReport", back_populates="verifications")
    responder = relationship("User", back_populates="verifications")

class AssistanceDistribution(Base):
    __tablename__ = "assistance_distributions"
    
    distribution_id = Column(Integer, primary_key=True, index=True)
    household_id = Column(Integer, ForeignKey("households.household_id", ondelete="CASCADE"), nullable=False)
    item_id = Column(Integer, ForeignKey("relief_items.item_id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Integer, nullable=False)
    distribution_date = Column(DateTime, server_default=func.now())
    encoded_by = Column(Integer, ForeignKey("users.user_id", ondelete="SET NULL"))
    remarks = Column(Text)
    
    __table_args__ = (
        CheckConstraint('quantity > 0', name='check_distribution_quantity'),
    )
    
    household = relationship("Household", back_populates="distributions")
    item = relationship("ReliefItem", back_populates="distributions")
    encoder = relationship("User", back_populates="distributions")
