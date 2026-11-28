from app.core.config import get_settings


def create_celery_app():
    settings = get_settings()
    try:
        from celery import Celery
    except ImportError:
        return None

    broker = settings.redis_url or "memory://"
    backend = settings.redis_url or "cache+memory://"
    app = Celery("assessment_workers", broker=broker, backend=backend)
    app.conf.task_always_eager = settings.queue_mode == "inline"
    app.conf.task_acks_late = True
    app.conf.worker_prefetch_multiplier = 1
    return app


celery_app = create_celery_app()
