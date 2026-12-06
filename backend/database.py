"""Konfigurasi koneksi database SQLAlchemy (PostgreSQL/Neon dengan fallback SQLite lokal)."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


BACKEND_DIR = Path(__file__).resolve().parent
ENV_FILE = BACKEND_DIR / ".env"

# Muat variabel environment dari backend/.env tanpa menimpa env yang sudah diset eksplisit (mis. saat test)
load_dotenv(dotenv_path=ENV_FILE, override=False)


def _resolve_database_config() -> tuple[str, Literal["postgresql", "sqlite"]]:
    """Menentukan URL database ter-normalisasi dan jenis engine aktif."""
    raw_url = os.getenv("DATABASE_URL", "").strip().strip('"').strip("'")

    if not raw_url:
        sqlite_path = (BACKEND_DIR / "vendor_ai.db").as_posix()
        return f"sqlite:///{sqlite_path}", "sqlite"

    if raw_url.startswith("postgres://"):
        normalized = "postgresql+psycopg://" + raw_url[len("postgres://") :]
        return normalized, "postgresql"

    if raw_url.startswith("postgresql://"):
        normalized = "postgresql+psycopg://" + raw_url[len("postgresql://") :]
        return normalized, "postgresql"

    if raw_url.startswith("postgresql+psycopg2://"):
        normalized = "postgresql+psycopg://" + raw_url[len("postgresql+psycopg2://") :]
        return normalized, "postgresql"

    if raw_url.startswith("postgresql+psycopg://"):
        return raw_url, "postgresql"

    if raw_url.startswith("sqlite"):
        return raw_url, "sqlite"

    # Fallback aman untuk URL PostgreSQL dialect lain jika ada
    if "postgres" in raw_url:
        return raw_url, "postgresql"

    return raw_url, "sqlite"


DATABASE_URL, DATABASE_TYPE = _resolve_database_config()

if DATABASE_TYPE == "postgresql":
    # pool_pre_ping & pool_recycle penting mencegah error SSL saat Neon auto-suspend
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_recycle=300,
    )
else:
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base declarative class untuk seluruh ORM model."""


def get_db() -> Generator[Session, None, None]:
    """Dependency FastAPI untuk menyediakan session database per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_db_info() -> dict[str, Literal["postgresql", "sqlite"]]:
    """Mengembalikan informasi jenis database aktif tanpa mengekspos kredensial."""
    return {"database_type": DATABASE_TYPE}
