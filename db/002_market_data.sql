-- A row is added only when a dataset changes, and the newest one per dataset wins
CREATE TABLE market_data (
    id          INTEGER PRIMARY KEY,
    dataset     TEXT NOT NULL CHECK (dataset IN ('us_erp', 'yearly')),
    source_date TEXT NOT NULL,
    data        TEXT NOT NULL CHECK (json_valid(data)),
    created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Refilled from common/ticker.txt by the SEC job, in lower case
CREATE TABLE ticker_cik (
    ticker TEXT    PRIMARY KEY,
    cik    INTEGER NOT NULL
);
