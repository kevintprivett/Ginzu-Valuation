-- The tables the live database already has. migrate.py compares an unversioned
-- database with this file, so never edit it: add a new migration instead.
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
