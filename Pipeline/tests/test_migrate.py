import shutil
import sqlite3

import pytest

from migrate import MIGRATIONS_DIR, MigrationError, backup, main, migrate

# The tables as they were read from the live database, kept separate from
# 001_baseline.sql so that a change to that file can't hide a mismatch
LIVE_SCHEMA = """
CREATE TABLE risk_free_rates (
    id INTEGER PRIMARY KEY,
    created_at INTEGER DEFAULT (unixepoch()),
    rate REAL NOT NULL
);
CREATE INDEX idx_rfr_date ON risk_free_rates(created_at DESC);
CREATE TABLE tickers (
    cik INTEGER NOT NULL PRIMARY KEY,
    ticker TEXT NOT NULL,
    data_jsonb BLOB NOT NULL,
    created_on INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
    updated_on INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);
CREATE TRIGGER tickers_updated_on
AFTER UPDATE ON tickers
FOR EACH ROW
BEGIN
    UPDATE tickers
    SET updated_on = strftime('%s', 'now')
    WHERE rowid = OLD.rowid;
END;
"""


def query(path, sql):
    connection = sqlite3.connect(path)
    try:
        return connection.execute(sql).fetchall()
    finally:
        connection.close()


def run_script(path, sql):
    connection = sqlite3.connect(path)
    connection.executescript(sql)
    connection.close()


def version(path):
    return query(path, 'PRAGMA user_version')[0][0]


def schema(path):
    rows = query(path, 'SELECT type, name, sql FROM sqlite_master')
    return {(kind, name): ''.join((sql or '').split()) for kind, name, sql in rows}


def dump(path):
    connection = sqlite3.connect(path)
    try:
        return version(path), list(connection.iterdump())
    finally:
        connection.close()


@pytest.fixture
def live(tmp_path):
    path = tmp_path / 'live.db'
    run_script(path, f'PRAGMA journal_mode=WAL; {LIVE_SCHEMA}')
    run_script(path, """
        INSERT INTO tickers (cik, ticker, data_jsonb) VALUES (1, 'AAA', '{}');
        INSERT INTO risk_free_rates (rate) VALUES (4.5);
    """)
    return path


def migrations_with(tmp_path, name, sql):
    directory = tmp_path / 'migrations'
    shutil.copytree(MIGRATIONS_DIR, directory, ignore=shutil.ignore_patterns('*.py'))
    (directory / name).write_text(sql)
    return directory


def test_empty_database_and_live_layout_end_up_with_the_same_tables(tmp_path, live):
    empty = tmp_path / 'empty.db'

    migrate(empty)
    migrate(live)

    assert schema(empty) == schema(live)
    assert version(empty) == version(live) == 2
    assert {name for kind, name in schema(empty) if kind == 'table'} == {
        'tickers', 'risk_free_rates', 'market_data', 'ticker_cik'
    }


def test_live_data_is_kept(live):
    rows = 'SELECT * FROM tickers', 'SELECT * FROM risk_free_rates'
    before = [query(live, sql) for sql in rows]

    migrate(live)

    assert [query(live, sql) for sql in rows] == before


def test_running_twice_changes_nothing(live):
    migrate(live)
    before = dump(live)

    assert migrate(live) == []
    assert dump(live) == before


@pytest.mark.parametrize('change', [
    'CREATE TABLE extra (id INTEGER)',
    'DROP TRIGGER tickers_updated_on',
    'DROP INDEX idx_rfr_date',
    'ALTER TABLE tickers ADD COLUMN extra TEXT',
])
def test_unrecognised_layout_is_refused_and_left_alone(live, change):
    run_script(live, change)
    before = dump(live)

    with pytest.raises(MigrationError, match='not recognised'):
        migrate(live)

    assert dump(live) == before


def test_version_newer_than_the_migrations_is_refused(live):
    run_script(live, 'PRAGMA user_version = 9')

    with pytest.raises(MigrationError, match='version 9'):
        migrate(live)


@pytest.mark.parametrize('broken', [
    'CREATE TABLE half (id INTEGER); INSERT INTO missing VALUES (1);',
    'CREATE TABLE half (id INTEGER); SELEC 1;',
    # would swallow the COMMIT, so nothing would be saved
    'CREATE TABLE half (id INTEGER); /* never closed',
])
def test_broken_migration_changes_nothing(tmp_path, live, broken):
    migrate(live)
    before = dump(live)

    with pytest.raises(MigrationError, match='003_broken.sql'):
        migrate(live, migrations_with(tmp_path, '003_broken.sql', broken))

    assert dump(live) == before


def test_backup_holds_the_data_and_only_the_newest_are_kept(tmp_path, live):
    directory = tmp_path / 'backups'

    copies = [backup(live, directory, keep=2) for _ in range(3)]

    assert sorted(directory.iterdir()) == copies[1:]
    assert query(copies[-1], 'SELECT cik FROM tickers') == [(1,)]
    assert version(copies[-1]) == 0


def test_command_backs_up_before_migrating(tmp_path, live):
    directory = tmp_path / 'backups'

    assert main([str(live), '--backup-dir', str(directory)]) == 0

    [copy] = directory.iterdir()
    assert version(copy) == 0
    assert version(live) == 2


def test_command_reports_an_unrecognised_layout(live, capsys):
    run_script(live, 'CREATE TABLE extra (id INTEGER)')

    assert main([str(live)]) == 1
    assert 'table extra' in capsys.readouterr().err


def test_last_statement_of_a_migration_needs_no_semicolon(tmp_path, live):
    migrate(live, migrations_with(tmp_path, '003_more.sql', 'CREATE TABLE more (id)'))

    assert version(live) == 3


def test_failed_backup_leaves_no_partial_copy(tmp_path):
    damaged = tmp_path / 'damaged.db'
    damaged.write_text('not a database ' * 100)
    directory = tmp_path / 'backups'

    with pytest.raises(sqlite3.DatabaseError):
        backup(damaged, directory)

    assert list(directory.iterdir()) == []
