import io
import sqlite3
import subprocess
import sys
import zipfile

import pytest

import sec_update_pipeline
from migrate import migrate
from sec_fixtures import GOOG, TSLA, fixture_name, read_fixture
from ticker_cik import TICKER_FILE, refill


@pytest.fixture
def path(tmp_path):
    path = tmp_path / 'ginzu.db'
    migrate(path)
    return path


@pytest.fixture
def db(path):
    connection = sqlite3.connect(path)
    yield connection
    connection.close()


def rows(connection):
    return dict(connection.execute('SELECT ticker, cik FROM ticker_cik'))


def ticker_file(tmp_path, text):
    file = tmp_path / 'ticker.txt'
    file.write_text(text)
    return file


def listed():
    lines = TICKER_FILE.read_text().splitlines()
    return {t.lower(): int(cik) for t, cik in (e.split('\t') for e in lines)}


def test_has_every_entry_of_the_ticker_list(db):
    assert refill(db) == len(listed())
    assert rows(db) == listed()


def test_stores_tickers_in_lower_case_and_replaces_old_rows(tmp_path, db):
    refill(db, ticker_file(tmp_path, 'OLD\t1\n'))

    refill(db, ticker_file(tmp_path, 'BRK-B\t1067983\n\naapl\t320193'))

    assert rows(db) == {'brk-b': 1067983, 'aapl': 320193}


@pytest.mark.parametrize('text', ['', '\n', 'aapl\t320193\nmsft\n', 'aapl\tx\n', '\t5\n'])
def test_bad_ticker_list_keeps_the_old_rows(tmp_path, db, text):
    refill(db, ticker_file(tmp_path, 'old\t1\n'))

    with pytest.raises(ValueError):
        refill(db, ticker_file(tmp_path, text))

    assert rows(db) == {'old': 1}


def test_failure_part_way_keeps_the_old_rows(tmp_path, db):
    refill(db, ticker_file(tmp_path, 'old\t1\n'))
    db.execute("""
        CREATE TRIGGER refuse BEFORE INSERT ON ticker_cik WHEN NEW.ticker = 'bad'
        BEGIN SELECT RAISE(ABORT, 'refused'); END
    """)

    with pytest.raises(sqlite3.IntegrityError):
        refill(db, ticker_file(tmp_path, 'good\t2\nbad\t3\n'))

    assert rows(db) == {'old': 1}


def test_command_fills_the_table_without_a_sec_run(path, db):
    subprocess.run(
        [sys.executable, '-I', sys.modules['ticker_cik'].__file__, str(path)],
        check=True
    )

    assert rows(db) == listed()


def sec_run(monkeypatch, tmp_path, path):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as zf:
        for cik in (GOOG, TSLA):
            zf.writestr(fixture_name(cik), read_fixture(cik))

    class Response:
        content = buffer.getvalue()

        def raise_for_status(self):
            pass

    for name in ('SEC_LOG', 'SEC_ERROR_LOG', 'SEC_SUMMARY_LOG'):
        monkeypatch.setenv(name, str(tmp_path / name))
    monkeypatch.setenv('USER_AGENT', 'test')
    monkeypatch.setattr(sec_update_pipeline, 'DB_FILE', path)
    monkeypatch.setattr(sec_update_pipeline.requests, 'get', lambda *a, **k: Response())
    monkeypatch.setattr(sys, 'argv', ['sec_update_pipeline.py'])

    sec_update_pipeline.main()


def test_sec_run_fills_the_table(monkeypatch, tmp_path, path, db):
    sec_run(monkeypatch, tmp_path, path)

    assert rows(db) == listed()


def test_sec_run_still_publishes_if_the_table_cannot_be_filled(
    monkeypatch, tmp_path, path, db
):
    db.execute('DROP TABLE ticker_cik')

    with pytest.raises(SystemExit):
        sec_run(monkeypatch, tmp_path, path)

    assert db.execute('SELECT count(*) FROM tickers').fetchone() == (2,)
