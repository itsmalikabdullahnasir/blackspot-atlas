"""Open the database using DATABASE_URL_UNPOOLED, or web/.env.local when it is not set."""
import os
from pathlib import Path

import psycopg

ENV_FILE = Path(__file__).resolve().parents[1] / "web" / ".env.local"


def connect() -> psycopg.Connection:
    url = os.environ.get("DATABASE_URL_UNPOOLED")
    if not url:
        for line in ENV_FILE.read_text().splitlines():
            if line.startswith("DATABASE_URL_UNPOOLED="):
                url = line.split("=", 1)[1].strip().strip('"')
    return psycopg.connect(url)
