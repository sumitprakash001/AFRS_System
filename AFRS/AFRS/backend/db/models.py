from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, ForeignKey, JSON, DateTime
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = 'users'
    id = Column(String(255), primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    products = relationship("Product", back_populates="owner", cascade="all, delete-orphan")

class Product(Base):
    __tablename__ = 'products'
    __table_args__ = {'sqlite_autoincrement': True}  # never reuse IDs of deleted products
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), index=True, nullable=False)
    owner_id = Column(String(255), ForeignKey('users.id'), nullable=False, index=True)
    owner = relationship("User", back_populates="products")
    config = relationship("ScraperConfig", uselist=False, back_populates="product", cascade="all, delete-orphan")
    reports = relationship("Report", back_populates="product", cascade="all, delete-orphan")

class ScraperConfig(Base):
    __tablename__ = 'scraper_configs'
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey('products.id'))
    search_query = Column(String(512))
    youtube_keywords = Column(JSON)
    reddit_subreddits = Column(JSON)
    product = relationship("Product", back_populates="config")


class Report(Base):
    """An AI report for a product, saved so it can be viewed on the website."""
    __tablename__ = 'reports'
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey('products.id'), nullable=False, index=True)
    status = Column(String(20), nullable=False, default="generating")  # generating | ready | failed
    sections = Column(JSON)          # {"Overall Summary": "markdown text", ...}
    error = Column(String(1000))
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    product = relationship("Product", back_populates="reports")
