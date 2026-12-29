"""Check who can see and change what. Everything here is rolled back."""
import psycopg
import pytest

from connect import connect

INSIDE = (74.35, 31.52)


@pytest.fixture(scope="module")
def connection():
    with connect() as db:
        yield db
        db.rollback()


@pytest.fixture()
def db(connection):
    with connection.transaction(force_rollback=True):
        connection.execute("insert into admins values ('boss')")
        yield connection


def act(db, user):
    db.execute("reset role")
    db.execute("select set_config('app.user_id', %s, true)", [user])
    db.execute("set local role app_user")


def send(db, user, at=INSIDE, status="waiting"):
    act(db, user)
    db.execute("insert into reports (user_id, lon, lat, problem, details, status) values (%s, %s, %s, 'no lights', 'Dark bend by the canal', %s)", [user, *at, status])


def rows(db):
    return db.execute("select status from reports").fetchall()


def test_report_waits_and_is_private(db):
    send(db, "ali", status="shown")  # nobody can approve their own report
    assert rows(db) == [("waiting",)]
    act(db, "sara")
    assert rows(db) == []
    act(db, "")
    assert rows(db) == []


def test_only_moderators_decide(db):
    send(db, "ali")
    act(db, "ali")
    assert db.execute("update reports set status = 'shown'").rowcount == 0
    act(db, "boss")
    assert db.execute("update reports set status = 'shown'").rowcount == 1
    act(db, "")
    assert rows(db) == [("shown",)]


def test_cannot_send_or_remove_for_others(db):
    send(db, "ali")
    act(db, "sara")
    assert db.execute("delete from reports").rowcount == 0
    with pytest.raises(psycopg.errors.InsufficientPrivilege), db.transaction():
        db.execute("insert into reports (user_id, lon, lat, problem, details) values ('ali', 74, 31.5, 'other', 'pretending to be ali')")


def test_must_be_in_pakistan(db):
    with pytest.raises(psycopg.Error) as e, db.transaction():
        send(db, "ali", at=(77.2, 28.6))
    assert e.value.sqlstate == "P0002"


def test_five_a_day(db):
    for _ in range(5):
        send(db, "ali")
    with pytest.raises(psycopg.Error) as e, db.transaction():
        send(db, "ali")
    assert e.value.sqlstate == "P0001"


def test_public_data_is_read_only(db):
    act(db, "ali")
    assert db.execute("select count(*) from crashes").fetchone()[0] > 0
    for table in ("crashes", "roads", "admins"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege), db.transaction():
            db.execute(f"delete from {table}")


def test_every_table_has_row_rules(db):
    db.execute("reset role")
    assert db.execute("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where nspname = 'public' and relkind = 'r' and not relrowsecurity and relname <> 'spatial_ref_sys'").fetchall() == []
