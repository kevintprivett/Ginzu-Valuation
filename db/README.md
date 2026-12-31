## Database schema

The SQLite database's tables are defined by the numbered SQL files in this folder.
[migrate.py](migrate.py) applies the ones a database doesn't have yet and records
the last one in `PRAGMA user_version`. The deploy runs it before restarting the
backend, after saving a copy of the database.

```bash
python3 db/migrate.py BackEnd/data/ginzu.db
```

It creates the database if there is none. A database that has no version is marked
as version 1 only if its tables match `001_baseline.sql`.

To change the schema, add the next numbered file and leave the old ones as they
are. The tests are in `Pipeline/tests/test_migrate.py`. Each file runs in one transaction, so don't put `BEGIN` or `COMMIT` in it.
