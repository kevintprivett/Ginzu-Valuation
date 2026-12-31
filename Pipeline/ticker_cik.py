#!/usr/bin/env python3
"""
Refills the ticker_cik table from common/ticker.txt. The SEC job does this on each
run; run this file to do it without waiting.

Standard library only, so it also runs without the pipeline's venv.
"""
import argparse
import sqlite3
from contextlib import closing
from pathlib import Path

REPO_DIR = Path(__file__).resolve().parent.parent
DB_FILE = REPO_DIR / 'BackEnd' / 'data' / 'ginzu.db'
TICKER_FILE = REPO_DIR / 'common' / 'ticker.txt'


def read_tickers(path):
    """
    Returns:
        {str: int}: CIK of each lower case ticker

    Raises:
        ValueError: a line isn't "ticker<tab>cik", or there are none
    """
    tickers = {}

    for number, line in enumerate(path.read_text().splitlines(), start=1):
        if not line.strip():
            continue

        try:
            ticker, cik = line.split('\t')
            ticker = ticker.strip().lower()
            if not ticker:
                raise ValueError('no ticker')
            tickers[ticker] = int(cik)
        except ValueError:
            raise ValueError(f'{path.name} line {number} is not "ticker<tab>cik"')

    if not tickers:
        raise ValueError(f'{path.name} has no tickers')

    return tickers


def refill(connection, path=TICKER_FILE):
    """
    Replaces every row in one transaction, so a failure keeps the old ones.

    Returns:
        int: number of tickers stored
    """
    tickers = read_tickers(path)

    # commits, or rolls back on an exception
    with connection:
        connection.execute('DELETE FROM ticker_cik')
        connection.executemany(
            'INSERT INTO ticker_cik (ticker, cik) VALUES (?, ?)', tickers.items()
        )

    return len(tickers)


def connect(db_path):
    """Opens the database, but never creates an empty one."""
    uri = f'{db_path.resolve().as_uri()}?mode=rw'
    return sqlite3.connect(uri, uri=True, timeout=30)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('database', type=Path, nargs='?', default=DB_FILE)
    args = parser.parse_args()

    with closing(connect(args.database)) as connection:
        print(f'ticker_cik now has {refill(connection)} tickers')


if __name__ == '__main__':
    main()
