import os
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '..', '.env')
load_dotenv(dotenv_path=dotenv_path)
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, Depends, HTTPException, status, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from qdrant_client import models as models_qdrant
from typing import List, Optional

from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from backend.db.models import Product as DBProduct
from backend.db.models import ScraperConfig as DBScraperConfig
from backend.db import models
from backend.db.database import SessionLocal, engine
from backend.llm.engine import InsightEngine
from backend.pipeline.tasks import run_full_ingest_task
from backend.reports.report_gen import generate_and_email_report_task
from backend.api import schemas
from backend.celery_app import run_task
from backend.api.auth import get_current_user_id, get_user_email

REDIS_URL = os.getenv("CELERY_BROKER_URL")
if not REDIS_URL:
    print("Warning: CELERY_BROKER_URL not set. Rate limiting will use in-memory storage.")
    
# Use the user's IP address as the key for the limiter
_limiter_storage = REDIS_URL if REDIS_URL and not REDIS_URL.startswith("memory") else "memory://"
limiter = Limiter(key_func=get_remote_address, storage_uri=_limiter_storage, default_limits=["100/minute"])

# Create database tables if they don't exist
models.Base.metadata.create_all(bind=engine)

# Create a single instance of the InsightEngine
insight_engine = InsightEngine()

# Website addresses allowed to call this API.
# Online: set FRONTEND_URL, e.g. https://afrs-system.vercel.app (comma-separate several)
origins = [
    "http://localhost:3000", # Default Next.js port
    "http://localhost:3001", # Port currently in use
] + [u.strip().rstrip("/") for u in os.getenv("FRONTEND_URL", "").split(",") if u.strip()]

# Initialize FastAPI app
app = FastAPI(
    title="AFRS_System API",
    description="API for scraping, analyzing, and reporting on customer feedback.",
    version="1.0.0"
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler) #type: ignore

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins, # Allows requests from these frontend origins
    allow_credentials=True, # Allows cookies/auth headers
    allow_methods=["*"],    # Allows all methods (GET, POST, OPTIONS, etc.)
    allow_headers=["*"],    # Allows all headers (like Authorization)
)

# --- Pydantic Models ---
class QuestionRequest(BaseModel):
    question: str

# --- FastAPI Dependencies ---
def get_db():
    """Dependency to get a DB session for a single request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# --- API Endpoints ---
@app.get("/")
@limiter.limit("100/minute")
async def read_root(request: Request):
    """Root endpoint for basic API check."""
    return {"message": "Welcome to AFRS_System API"}

# --- Product CRUD Endpoints ---

@app.post("/products", response_model=schemas.Product, status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
async def create_product(
    request: Request,
    product_data: schemas.ProductCreate,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    
    # --- START: Check if user exists, create if not ---
    db_user = db.query(models.User).filter(models.User.id == owner_id).first()
    if not db_user:
        print(f"User {owner_id} not found in DB, creating...")
        # In a real app, you'd fetch email from Clerk using the owner_id
        # For now, use a placeholder email or derive from user_id
        placeholder_email = f"{owner_id}@example.com"
        # Use a placeholder password hash (not used for Clerk OAuth anyway)
        placeholder_hash = "placeholder_password_hash"
        
        new_db_user = models.User(
            id=owner_id,
            email=placeholder_email,
            hashed_password=placeholder_hash
        )
        db.add(new_db_user)
        # No commit/flush here yet, let the product creation handle it
    # --- END: User check/create ---
    """Creates a new product and its associated scraper configuration."""
    new_product = models.Product(
        name=product_data.name,
        owner_id=owner_id
    )
    db.add(new_product)
    db.flush()

    new_config = models.ScraperConfig(
        product_id=new_product.id,
        search_query=product_data.config.search_query,
        youtube_keywords=product_data.config.youtube_keywords,
        reddit_subreddits=product_data.config.reddit_subreddits
    )
    db.add(new_config)
    db.commit()
    db.refresh(new_product)
    return new_product

@app.get("/health")
async def health():
    """Simple check used by the hosting service to see the API is up."""
    return {"status": "ok"}


@app.get("/stats")
@limiter.limit("60/minute")
async def get_stats(
    request: Request,
    db: Session = Depends(get_db),
    owner_id: str = Depends(get_current_user_id)
):
    """Numbers for the dashboard: products, saved comments and reports."""
    product_ids = [p.id for p in db.query(models.Product.id).filter(models.Product.owner_id == owner_id).all()]

    reports_q = db.query(models.Report).filter(models.Report.product_id.in_(product_ids)) if product_ids else None
    reports_count = reports_q.count() if reports_q is not None else 0
    last_report = reports_q.order_by(models.Report.id.desc()).first() if reports_q is not None else None

    comments = 0
    if product_ids:
        try:
            comments = insight_engine.qdrant_client.count(
                collection_name=insight_engine.collection_name,
                count_filter=models_qdrant.Filter(must=[
                    models_qdrant.FieldCondition(key="product_id", match=models_qdrant.MatchAny(any=product_ids))
                ]),
                exact=True,
            ).count
        except Exception as e:
            print(f"Could not count comments in Qdrant: {e}")
            comments = None  # shown as "—" on the website

    return {
        "products": len(product_ids),
        "comments": comments,
        "reports": reports_count,
        "last_report_at": last_report.created_at if last_report else None,
    }


@app.get("/products", response_model=List[schemas.Product])
@limiter.limit("60/minute")
async def read_products(
    request: Request,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    """Retrieves a list of products owned by the user."""
    products = db.query(models.Product).filter(
        models.Product.owner_id == owner_id
    ).offset(skip).limit(limit).all()
    return products

@app.get("/products/{product_id}", response_model=schemas.Product)
@limiter.limit("60/minute")
async def read_product(
    request: Request,
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    """Retrieves a specific product by ID."""
    product = db.query(models.Product).filter(
        models.Product.id == product_id,
        models.Product.owner_id == owner_id
    ).first()
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found or access denied")
    return product

@app.put("/products/{product_id}", response_model=schemas.Product)
@limiter.limit("30/minute")
async def update_product(
    request: Request,
    product_id: int,
    product_update: schemas.ProductUpdate,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    """Updates a specific product's details and/or configuration."""
    db_product: Optional[DBProduct] = db.query(DBProduct).filter(
        DBProduct.id == product_id,
        DBProduct.owner_id == owner_id
    ).first()

    if db_product is None:
        raise HTTPException(status_code=404, detail="Product not found or access denied")

    # Update product name if provided
    if product_update.name is not None:
        setattr(db_product, 'name', product_update.name)

    # Update config if provided
    if product_update.config is not None:
        db_config: Optional[DBScraperConfig] = db_product.config

        if db_config:
            # Use model_dump() for Pydantic v2 or dict() for v1
            try:
                update_data = product_update.config.model_dump(exclude_unset=True)
            except AttributeError:
                update_data = product_update.config.dict(exclude_unset=True)
            
            for key, value in update_data.items():
                if hasattr(db_config, key):
                    setattr(db_config, key, value)
        else:
            # Create new config if it doesn't exist
            print(f"Warning: Config not found for product {product_id}, creating new one.")
            try:
                new_config_data = product_update.config.model_dump()
            except AttributeError:
                new_config_data = product_update.config.dict()
            
            new_config = DBScraperConfig(product_id=db_product.id, **new_config_data)
            db.add(new_config)
            db_product.config = new_config

    db.commit()
    db.refresh(db_product)
    return db_product

@app.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("30/minute")
async def delete_product(
    request: Request,
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    """Deletes a specific product and its config."""
    db_product = db.query(models.Product).filter(
        models.Product.id == product_id,
        models.Product.owner_id == owner_id
    ).first()

    if db_product is None:
        raise HTTPException(status_code=404, detail="Product not found or access denied")

    # Also remove this product's scraped comments, so a new product that
    # later gets the same ID does not show this product's data.
    try:
        insight_engine.qdrant_client.delete(
            collection_name=insight_engine.collection_name,
            points_selector=models_qdrant.FilterSelector(
                filter=models_qdrant.Filter(must=[
                    models_qdrant.FieldCondition(
                        key="product_id",
                        match=models_qdrant.MatchValue(value=product_id)
                    )
                ])
            ),
        )
    except Exception as e:
        print(f"Could not delete Qdrant data for product {product_id}: {e}")
        raise HTTPException(
            status_code=503,
            detail="Could not reach the feedback database to delete this product's data. Check your internet and try again."
        )

    db.delete(db_product)
    db.commit()
    return None

# --- Task Trigger Endpoints ---

@app.post("/products/{product_id}/ingest", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("10/minute")
async def trigger_ingestion(
    request: Request,
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    """Queues the data ingestion task for a specific product."""
    product = db.query(models.Product).filter(
        models.Product.id == product_id,
        models.Product.owner_id == owner_id
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found or access denied")

    run_task(run_full_ingest_task, product_id=product_id)
    return {
        "status": "queued",
        "message": f"Ingestion task for product {product_id} has been queued."
    }

@app.post("/products/{product_id}/ask")
@limiter.limit("10/minute")
async def ask_question(
    request: Request,
    product_id: int,
    question_request: QuestionRequest,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    """Streams an AI-generated answer based on feedback for a specific product."""
    product = db.query(models.Product).filter(
        models.Product.id == product_id,
        models.Product.owner_id == owner_id
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found or access denied")

    product_name = str(product.name)

    try:
        generator = insight_engine.answer_question(
            question=question_request.question,
            product_id=product_id,
            product_name=product_name
        )
        return StreamingResponse(generator, media_type="text/event-stream")
    except Exception as e:
        print(f"Error during /ask endpoint: {e}")
        return StreamingResponse(
            iter(["An unexpected error occurred while generating the answer."]),
            media_type="text/event-stream",
            status_code=500
        )

@app.post("/products/{product_id}/email-report", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("5/minute")
async def email_product_report(
    request: Request,
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: int = Depends(get_current_user_id)
):
    """Queues the PDF report generation and emailing task."""
    product = db.query(models.Product).filter(
        models.Product.id == product_id,
        models.Product.owner_id == owner_id
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found or access denied")

    recipient = get_user_email(str(owner_id))
    if not recipient:
        raise HTTPException(status_code=500, detail="Server recipient email not configured.")

    report = models.Report(product_id=product_id, status="generating")
    db.add(report)
    db.commit()
    db.refresh(report)

    run_task(generate_and_email_report_task, 
        product_id=product_id,
        recipient_email=recipient,
        product_name=str(product.name),
        report_id=report.id
    )

    return {
        "status": "queued",
        "report_id": report.id,
        "message": "Report generation started. You can view it on the website or wait for the email."
    }


# --- Report Viewing Endpoints ---

def _get_owned_product(db: Session, product_id: int, owner_id: str):
    product = db.query(models.Product).filter(
        models.Product.id == product_id,
        models.Product.owner_id == owner_id
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found or access denied")
    return product

def _report_out(report: models.Report, product_name: str) -> schemas.Report:
    return schemas.Report(
        id=report.id,
        product_id=report.product_id,
        status=report.status,
        created_at=report.created_at,
        product_name=product_name,
        sections=report.sections,
        error=report.error,
    )

@app.get("/products/{product_id}/reports", response_model=List[schemas.ReportSummary])
@limiter.limit("60/minute")
async def list_reports(
    request: Request,
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: str = Depends(get_current_user_id)
):
    """Lists a product's saved reports, newest first."""
    _get_owned_product(db, product_id, owner_id)
    return db.query(models.Report).filter(
        models.Report.product_id == product_id
    ).order_by(models.Report.id.desc()).limit(20).all()

@app.get("/products/{product_id}/reports/latest", response_model=schemas.Report)
@limiter.limit("60/minute")
async def latest_report(
    request: Request,
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: str = Depends(get_current_user_id)
):
    """Returns the newest report for a product."""
    product = _get_owned_product(db, product_id, owner_id)
    report = db.query(models.Report).filter(
        models.Report.product_id == product_id
    ).order_by(models.Report.id.desc()).first()
    if not report:
        raise HTTPException(status_code=404, detail="No report yet. Click 'Generate & Email Report' first.")
    return _report_out(report, str(product.name))

@app.get("/products/{product_id}/reports/{report_id}", response_model=schemas.Report)
@limiter.limit("60/minute")
async def get_report(
    request: Request,
    product_id: int,
    report_id: int,
    db: Session = Depends(get_db),
    owner_id: str = Depends(get_current_user_id)
):
    """Returns one saved report."""
    product = _get_owned_product(db, product_id, owner_id)
    report = db.query(models.Report).filter(
        models.Report.id == report_id,
        models.Report.product_id == product_id
    ).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return _report_out(report, str(product.name))