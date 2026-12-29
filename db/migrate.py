"""Apply the numbered .sql files in this folder that have not run yet."""
from pathlib import Path

from connect import connect

HERE = Path(__file__).resolve().parent


def main() -> None:
    with connect() as db:
        db.execute("create table if not exists public.migrations (name text primary key, applied_at timestamptz default now())")
        db.execute("alter table public.migrations enable row level security")
        done = {row[0] for row in db.execute("select name from public.migrations")}
        for path in sorted(HERE.glob("[0-9]*.sql")):
            if path.name not in done:
                db.execute(path.read_text(encoding="utf-8"))
                db.execute("insert into public.migrations (name) values (%s)", [path.name])
                print("applied", path.name)


if __name__ == "__main__":
    main()
