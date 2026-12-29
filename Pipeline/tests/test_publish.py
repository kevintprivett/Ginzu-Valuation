import io
import json
import sqlite3
import zipfile

import pytest

from sec_fixtures import (
    DOWNLOADED,
    GOOG,
    JPM,
    SCCO,
    TSLA,
    XOM,
    XOM_BEFORE_REORGANIZATION,
    fixture_name,
    read_fixture,
)
from sec_update_pipeline import publish


@pytest.fixture
def db():
    connection = sqlite3.connect(':memory:')
    connection.execute(
        'CREATE TABLE tickers (cik INTEGER PRIMARY KEY, ticker TEXT, data_jsonb BLOB)'
    )
    yield connection
    connection.close()


def sec_zip(*ciks):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as zf:
        for cik in ciks:
            zf.writestr(fixture_name(cik), read_fixture(cik))
    return zipfile.ZipFile(buffer)


def published(db):
    rows = db.execute('SELECT cik, data_jsonb FROM tickers')
    return {cik: json.loads(data) for cik, data in rows}


def add_old_row(db, cik):
    db.execute('INSERT INTO tickers VALUES (?, ?, ?)', (cik, 'OLD', '{"years10k": 4.5}'))
    db.commit()


def test_publishes_each_company_under_its_own_cik(db):
    publish(sec_zip(GOOG, TSLA), db, today=DOWNLOADED)

    assert {cik: row['name'] for cik, row in published(db).items()} == {
        GOOG: 'Alphabet Inc.',
        TSLA: 'Tesla, Inc.',
    }


def test_refused_company_is_removed_and_the_others_are_still_published(db):
    # JPMorgan can't be published: it doesn't report revenue in a supported metric
    add_old_row(db, JPM)
    add_old_row(db, GOOG)

    successes, errors = publish(sec_zip(GOOG, JPM, TSLA), db, today=DOWNLOADED)

    assert set(published(db)) == {GOOG, TSLA}
    assert successes == 2
    assert list(errors) == [f'CIK{JPM:010d}']


def test_nothing_changes_when_no_company_can_be_published(db):
    add_old_row(db, JPM)

    with pytest.raises(RuntimeError, match='No company could be published'):
        publish(sec_zip(JPM), db, today=DOWNLOADED)

    assert set(published(db)) == {JPM}


def test_company_missing_from_the_sec_data_is_removed(db):
    add_old_row(db, JPM)
    add_old_row(db, GOOG)

    publish(sec_zip(GOOG, TSLA), db, today=DOWNLOADED)

    assert set(published(db)) == {GOOG, TSLA}


def test_nothing_changes_when_most_companies_would_be_removed(db):
    old_ciks = {GOOG, SCCO, XOM_BEFORE_REORGANIZATION}
    for cik in old_ciks:
        add_old_row(db, cik)

    with pytest.raises(RuntimeError, match='1 of 3'):
        publish(sec_zip(GOOG), db, today=DOWNLOADED)

    assert set(published(db)) == old_ciks


def test_company_that_moved_to_a_new_cik_keeps_its_history(db):
    # Exxon Mobil's 10-K is under its old CIK, and its latest 10-Qs are under the
    # CIK of the holding company that replaced it on 2026-07-01
    publish(sec_zip(XOM_BEFORE_REORGANIZATION, XOM), db, today=DOWNLOADED)

    xom = published(db)[XOM_BEFORE_REORGANIZATION]
    assert xom['years10k'] == 0.75
    assert xom['revenues'] == {'K10': 332_238, 'Q10': 332_238 + 314_319 - 249_930}
    assert xom['equity']['Q10'] == 265_789
    # Notes and loans payable (which include commercial paper) and long-term debt.
    # Only the 10-K reports operating lease liabilities separately
    assert xom['debt'] == {
        'K10': 9_296 + 34_241 + 1_942 + 4_892,
        'Q10': 4_523 + 29_727,
    }
    assert xom['shares'] == 4_140
    # Exxon Mobil doesn't report operating income: pre-tax income plus interest
    assert xom['ebitEstimated'] == {'K10': True, 'Q10': True}
    assert xom['ebit'] == {'K10': 41_268 + 603,
                           'Q10': 41_268 + 47_627 - 33_237 + 603 + 705 - 440}
