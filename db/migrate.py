#!/usr/bin/env python3
"""
Brings the database up to date with the SQL files beside this script.

PRAGMA user_version holds the number of the last file applied. Each file runs in
one transaction of its own, so it must not contain BEGIN or COMMIT.

Standard library only: the deploy runs this without the pipeline's venv.
"""
import argparse
import re
import sqlite3
import sys
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

MIGRATIONS_DIR = Path(__file__).resolve().parent
BUSY_TIMEOUT = 30  # seconds, in case a pipeline job is writing
BACKUPS_KEPT = 5


class MigrationError(Exception):
    pass


def read_migrations(directory):
    files = sorted(Path(directory).glob('[0-9][0-9][0-9]_*.sql'))

    if [int(e.name[:3]) for e in files] != list(range(1, len(files) + 1)):
        raise MigrationError(
            f'Migrations in {directory} must be numbered from 001 without gaps'
        )

    return files


def layout(connection):
    """Every table, index and trigger, with its SQL ignoring spacing and case."""
    def normalise(sql):
        tokens = re.findall(r"--[^\n]*|'[^']*'|\w+|\S", sql)
        return ' '.join(
            e if e.startswith("'") else e.lower()
            for e in tokens if not e.startswith('--')
        )

    rows = connection.execute(
        "SELECT type, name, sql FROM sqlite_master "
        "WHERE name NOT LIKE 'sqlite\\_%' ESCAPE '\\'"
    )
    return {f'{kind} {name}': normalise(sql) for kind, name, sql in rows}


def check_baseline(connection, baseline):
    """Refuses an unversioned database that isn't the one 001 would create."""
    with closing(sqlite3.connect(':memory:')) as reference:
        reference.executescript(baseline.read_text())
        expected = layout(reference)

    found = layout(connection)

    if found == expected:
        return

    differences = [
        f'{label}: {", ".join(sorted(names))}'
        for label, names in (
            ('missing', expected.keys() - found.keys()),
            ('unexpected', found.keys() - expected.keys()),
            ('defined differently',
             {e for e in expected.keys() & found.keys() if expected[e] != found[e]})
        )
        if names
    ]
    raise MigrationError(
        'The database has no version and its layout is not recognised. '
        f'Nothing was changed. {"; ".join(differences)}'
    )


def apply(connection, file, number):
    try:
        connection.executescript(
            f'BEGIN IMMEDIATE;\n{file.read_text()}\n;\n'
            f'PRAGMA user_version = {number};\nCOMMIT;'
        )

        # an unclosed comment swallows the COMMIT without raising an error
        if connection.in_transaction:
            raise sqlite3.OperationalError('the file did not reach COMMIT')
    except sqlite3.Error as e:
        connection.rollback()
        raise MigrationError(f'{file.name} failed and was rolled back: {e}') from e


def migrate(db_path, migrations_dir=MIGRATIONS_DIR):
    """
    Applies the migrations that the database doesn't have yet, creating it if it
    doesn't exist. A database with the baseline tables but no version is marked
    as version 1.

    Returns:
        [str]: names of the files applied

    Raises:
        MigrationError: the layout is not recognised, or a file failed
    """
    files = read_migrations(migrations_dir)

    with closing(sqlite3.connect(db_path, timeout=BUSY_TIMEOUT)) as connection:
        version = connection.execute('PRAGMA user_version').fetchone()[0]

        if version > len(files):
            raise MigrationError(
                f'The database is at version {version}, but the newest migration '
                f'here is {len(files)}. Nothing was changed.'
            )

        if version == 0 and layout(connection):
            check_baseline(connection, files[0])
            connection.execute('PRAGMA user_version = 1')
            version = 1

        for number, file in enumerate(files[version:], start=version + 1):
            apply(connection, file, number)

        return [e.name for e in files[version:]]


def backup(db_path, directory, keep=BACKUPS_KEPT):
    """
    Copies the database, including what is still in its -wal file, and removes all
    but the newest copies.
    """
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ')
    target = directory / f'ginzu-{stamp}.db'
    partial = target.with_suffix('.partial')
    # never create an empty database in place of a missing one
    uri = f'{Path(db_path).resolve().as_uri()}?mode=rw'

    try:
        with (
            closing(sqlite3.connect(uri, uri=True, timeout=BUSY_TIMEOUT)) as source,
            closing(sqlite3.connect(partial)) as copy
        ):
            source.backup(copy)

        partial.rename(target)
    finally:
        partial.unlink(missing_ok=True)

    for old in sorted(directory.glob('ginzu-*.db'))[:-keep]:
        old.unlink()

    return target


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('database', type=Path)
    parser.add_argument('--backup-dir', type=Path,
                        help='copy the database here before changing it')
    args = parser.parse_args(argv)

    try:
        if args.backup_dir:
            print(f'Backed up to {backup(args.database, args.backup_dir)}')

        applied = migrate(args.database)
    except (MigrationError, sqlite3.Error, OSError) as e:
        print(f'Migration failed: {e}', file=sys.stderr)
        return 1

    print(f'Applied: {", ".join(applied) or "nothing, already up to date"}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
