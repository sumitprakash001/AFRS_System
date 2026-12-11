import os
from celery import Celery
from dotenv import load_dotenv

# Load .env relative to this file's location (assuming .env is in backend/)
dotenv_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(dotenv_path=dotenv_path)

broker_url = os.getenv("CELERY_BROKER_URL")
result_backend = os.getenv("CELERY_RESULT_BACKEND")

# No Redis configured (e.g. free online hosting): jobs run inside the API
# process in a background thread instead of a separate Celery worker.
RUN_TASKS_INLINE = not broker_url or broker_url.startswith("memory://") or \
    os.getenv("RUN_TASKS_INLINE", "").lower() in ("1", "true", "yes")
if not broker_url:
    broker_url = "memory://"
if not result_backend:
    result_backend = "cache+memory://"

celery = Celery(
    __name__, 
    broker=broker_url,
    backend=result_backend,
    include=['backend.pipeline.tasks', 'backend.reports.report_gen'] # Tells Celery where task functions are
)

celery.conf.update(
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
)

# Optional: Add simple task for testing worker connection
@celery.task
def add(x, y):
    return x + y


# --- Running jobs ---
from concurrent.futures import ThreadPoolExecutor
import traceback

_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="afrs-task")


def run_task(task, **kwargs):
    """Start a background job: via the Celery worker if Redis is set up,
    otherwise in a background thread of the API (one job at a time)."""
    if not RUN_TASKS_INLINE:
        return task.delay(**kwargs)

    def _run():
        try:
            task(**kwargs)
        except Exception:
            print(f"Background job {task.name} failed:")
            traceback.print_exc()

    print(f"Running job {task.name} inside the API (no Redis configured).")
    return _executor.submit(_run)
