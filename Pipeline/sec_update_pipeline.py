#!/home/ubuntu/portfolio/.venv/bin python3 
import json
import logging
import os
import sys
import sqlite3
import io
import zipfile
from datetime import date, timedelta
from pathlib import Path
import argparse

import requests
from dotenv import load_dotenv

from sec_models import Ticker, QuarterlyYearly
import sec_utils

REPO_DIR = Path(__file__).resolve().parent.parent
DB_FILE = REPO_DIR / 'BackEnd' / 'data' / 'ginzu.db'
COMPANY_FACTS_URL = 'https://www.sec.gov/Archives/edgar/daily-index/xbrl/companyfacts.zip'
TICKER_FILE = REPO_DIR / 'common' / 'ticker.txt'
TICKER_INDUSTRY_FILE = REPO_DIR / 'common' / 'ticker_industry_map.json'

logger = logging.getLogger(__name__)

# Companies that moved to a new CIK: (old, new). Until the new one has filed a
# 10-K, it needs the old one's history.
MOVED_CIKS = [
    ('34088', '2115436') # XOM, holding company reorganization on 2026-07-01
]

ticker_cik_map = {}
cik_ticker_map = {}

with open(TICKER_FILE, 'r') as f:
    for line in f:
        split = line.strip().split('\t')
        cik = split[1]
        ticker_cik_map[split[0]] = cik
        cik_ticker_map[cik] = split[0]

with open(TICKER_INDUSTRY_FILE, 'r') as f:
    ticker_ind_map = json.load(f)

"""
Gets the raw entries of a metric.

Args:
    raw_data: the parsed json object as it's received by the SEC
    metric: name of the us-gaap metric
    unit: unit of the metric

Returns:
    json list of entries, empty if the company doesn't report the metric
"""
def get_metric(raw_data, metric, unit='USD'):
    return raw_data.get('facts', {}) \
                   .get('us-gaap', {}) \
                   .get(metric, {}) \
                   .get('units', {}) \
                   .get(unit, [])

"""
Transforms an arbitrary field that needs to fit into a QuarterYearly field.

Args:
    raw_data: json list of the field to be transformed.
    periods: FiscalPeriods of the company
    handle_ttm=False: boolean, if true, then this function will need to calculate
        the TTM data.  E.g. Revenue needs to add previous 4 quarters together.
        If false, only reports the most recent data for the quarterly result.
        E.g. Equity.

Returns:
    (year_val: float, quarter_val: float): returns the relevant yearly and
        quarterly values. A value that could not be found is 0.
"""
def quarterly_yearly_transform(raw_data, periods, handle_ttm=False):
    records = sec_utils.parse_records(raw_data)

    if handle_ttm:
        year_val, quarter_val = sec_utils.calculate_ttm(records, periods)

        # one without the other can't be compared
        if year_val is None or quarter_val is None:
            logger.debug("Not enough data found, defaulting to zero")
            return 0, 0

        return year_val, quarter_val

    year_val, quarter_val = sec_utils.balance_sheet_values(records, periods)

    return year_val or 0, quarter_val or 0

"""
Picks the first (year, quarter) pair with both values. If there is none, prefers
one that has the latest quarter.
"""
def first_reported(pairs):
    return max(pairs, key=lambda pair: (pair[1] != 0, pair[0] != 0))

"""
Extracts the most recent datapoint from a raw field: a quarter, a full year or a
balance sheet item, but not a partial year.

Args:
    raw_data: JSON list to be extracted from
    periods: FiscalPeriods of the company

Returns:
    float: the most recent val from a valid entry.  If no valid entry can be found
        returns 0.
"""
def recent_transform(raw_data, periods):
    records = [
        e for e in sec_utils.parse_records(raw_data)
        if e.end.year >= periods.year_end.year - 2
        and e.days not in sec_utils.YEAR_TO_DATE_DAYS
    ]

    if not records:
        logger.debug("No valid records found, defaulting to zero")
        return 0

    return records[0].val

"""
Extracts the most recent n entries of yearly data.

Args:
    raw_data: JSON list of raw entries.
    years: number of years of data to be extracted.  If there are not enough
        entries available to extract, will return all that is available with
        a length less than years.
    periods: FiscalPeriods of the company

Returns:
    [float...]: a list of length at most years with the most recent yearly values
"""
def n_years_transform(raw_data, years, periods):
    records = sec_utils.annual_records(sec_utils.parse_records(raw_data))

    # half a year of slack, because 52 and 53 week years end on different days
    max_age = timedelta(days=365 * (years - 0.5))

    return [
        e.val for e in records if periods.year_end - e.end < max_age
    ][:years]

"""
Finds a company's debt from its loans, bonds and commercial paper, including the
part due within a year. Operating leases are not included.

Args:
    raw_data: the parsed json object as it's received by the SEC
    periods: FiscalPeriods of the company

Returns:
    (year_val: float, quarter_val: float)
"""
def borrowings_transform(raw_data, periods):
    def values(metric):
        return quarterly_yearly_transform(get_metric(raw_data, metric), periods)

    def add(a, b):
        return a[0] + b[0], a[1] + b[1]

    paper = values('CommercialPaper')
    long_term = values('LongTermDebt')
    long_term_current = values('LongTermDebtCurrent')
    # everything due within a year, so it already includes commercial paper
    debt_current = values('DebtCurrent')

    # LongTermDebt should include the current part, but some companies (e.g. TSLA)
    # leave it out. The carrying amount of all debt shows which one it is.
    total = add(long_term, paper)
    carrying_amount = values('DebtInstrumentCarryingAmount')[1]
    with_current = add(long_term, debt_current)

    if long_term[1] and debt_current[1] and carrying_amount \
            and abs(with_current[1] - carrying_amount) < 0.01 * carrying_amount:
        total = with_current

    if any(long_term_current):
        current = first_reported([add(long_term_current, paper), debt_current])
    else:
        current = first_reported([debt_current, paper])

    noncurrent = first_reported([
        values('LongTermDebtNoncurrent'),
        values('LongTermDebtAndCapitalLeaseObligations')
    ])
    fair_value = values('LongTermDebtFairValue')

    # each option needs long-term debt, or else it's only a part of the total
    options = [
        option for part, option in (
            (long_term, total),
            (noncurrent, add(current, noncurrent)),
            (fair_value, add(fair_value, paper))
        )
        if part[1]
    ]

    return first_reported(options or [total, current])

"""
Transform step of pipeline.

Args:
    raw_data: the parsed json object as it's received by the SEC
    today: date to judge whether the company still reports, defaults to today

Returns:
    An instance of Ticker with all available fields added

Raises:
    Exception: if the company can't be published
"""
def transform(raw_data, today=None):
    name = raw_data['entityName']
    if type(raw_data['cik']) == str:
        cik = str(int(raw_data['cik']))
    else:
        cik = str(raw_data['cik'])
    ticker = cik_ticker_map[cik].upper()

    logger.info("Processing name: %s, cik: %s, ticker: %s", name, cik, ticker)

    periods = sec_utils.find_fiscal_periods(
        sec_utils.parse_records([
            entry
            for metric in sec_utils.NET_INCOME_METRICS
            for entry in get_metric(raw_data, metric)
        ])
    )
    quarters_since_10k = periods.quarters_since_10k

    oldest_year = (today or date.today()).year - 2
    if periods.year_end.year < oldest_year:
        raise ValueError(f"No annual report since {periods.year_end}, cannot process")

    logger.debug("quarters_since_10k: %s", quarters_since_10k)

    rev_try = [
        'RevenueFromContractWithCustomerExcludingAssessedTax',
        'Revenues',
        'RevenueFromContractWithCustomerIncludingAssessedTax'
    ]

    rev_year, rev_quarter = 0, 0

    for metric in rev_try:
        rev_year, rev_quarter = quarterly_yearly_transform(
            get_metric(raw_data, metric),
            periods,
            handle_ttm=True
        )

        if rev_year != 0 and rev_quarter != 0:
            break
    else:
        rev_year, rev_quarter = sec_utils.calculate_ttm_after_metric_change(
            [sec_utils.parse_records(get_metric(raw_data, e)) for e in rev_try],
            periods
        )

    if not rev_year or not rev_quarter:
        raise Exception("No Revenue found, cannot process")

    # final numbers should be in millions
    rev_year /= 1_000_000
    rev_quarter /= 1_000_000

    logger.debug('rev 10k: %s', rev_year)
    logger.debug('rev 10q: %s', rev_quarter)

    ebit_year, ebit_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'OperatingIncomeLoss'),
        periods,
        handle_ttm=True
    )

    # final numbers should be in millions
    ebit_year /= 1_000_000
    ebit_quarter /= 1_000_000

    logger.debug('ebit 10k: %s', ebit_year)
    logger.debug('ebit 10q: %s', ebit_quarter)

    intexp_try = [
        'InterestExpense',
        'InterestExpenseNonoperating'
    ]

    intexp_year, intexp_quarter = 0, 0

    for metric in intexp_try:
        intexp_year, intexp_quarter = quarterly_yearly_transform(
            get_metric(raw_data, metric),
            periods,
            handle_ttm=True
        )

        if intexp_year != 0 and intexp_quarter != 0:
            break

    # final numbers should be in millions
    intexp_year /= 1_000_000
    intexp_quarter /= 1_000_000

    logger.debug('intexp 10k: %s', intexp_year)
    logger.debug('intexp 10q: %s', intexp_quarter)

    equity_year, equity_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'StockholdersEquity'),
        periods
    )

    # final numbers should be in millions
    equity_year /= 1_000_000
    equity_quarter /= 1_000_000

    logger.debug("equity 10k: %s", equity_year)
    logger.debug("equity 10q: %s", equity_quarter)

    borrowings_year, borrowings_quarter = borrowings_transform(raw_data, periods)

    debt_lease_nc_year, debt_lease_nc_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'OperatingLeaseLiabilityNoncurrent'),
        periods
    )

    debt_lease_year, debt_lease_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'OperatingLeaseLiabilityCurrent'),
        periods
    )

    debt_year = borrowings_year + debt_lease_year + debt_lease_nc_year
    debt_quarter = borrowings_quarter + debt_lease_quarter + debt_lease_nc_quarter

    # final numbers should be in millions
    debt_year /= 1_000_000
    debt_quarter /= 1_000_000

    logger.debug("debt 10k: %s", debt_year)
    logger.debug("debt 10q: %s", debt_quarter)

    cash_year, cash_quarter = first_reported([
        quarterly_yearly_transform(get_metric(raw_data, metric), periods)
        for metric in (
            'CashAndCashEquivalentsAtCarryingValue',
            'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents',
            'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations'
        )
    ])

    sec_cur_year, sec_cur_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'MarketableSecuritiesCurrent'),
        periods
    )

    sec_noncur_year, sec_noncur_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'MarketableSecuritiesNoncurrent'),
        periods
    )

    sec_inv_year, sec_inv_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'ShortTermInvestments'),
        periods
    )

    cash_sec_year = cash_year + sec_cur_year + sec_noncur_year + sec_inv_year
    cash_sec_quarter = cash_quarter + sec_cur_quarter + sec_inv_quarter \
                       + sec_noncur_quarter

    # final numbers should be in millions
    cash_sec_year /= 1_000_000
    cash_sec_quarter /= 1_000_000

    logger.debug("cash & sec 10k: %s", cash_sec_year)
    logger.debug("cash & sec 10q: %s", cash_sec_quarter)

    minority_year, minority_quarter = quarterly_yearly_transform(
        get_metric(raw_data, 'MinorityInterest'),
        periods
    )

    # final numbers should be in millions
    minority_year /= 1_000_000
    minority_quarter /= 1_000_000

    logger.debug("minority 10k: %s", minority_year)
    logger.debug("minority 10q: %s", minority_quarter)

    tax_rate = recent_transform(
        get_metric(raw_data, 'EffectiveIncomeTaxRateContinuingOperations', 'pure'),
        periods
    )

    # final numbers are in percentage points
    tax_rate *= 100

    logger.debug("effective tax rate: %s", tax_rate)

    shares = 0

    # some companies without dilution (e.g. XOM) only report the basic count
    for metric in (
        'WeightedAverageNumberOfDilutedSharesOutstanding',
        'WeightedAverageNumberOfSharesOutstandingBasic'
    ):
        shares = recent_transform(get_metric(raw_data, metric, 'shares'), periods)

        if shares != 0:
            break

    # final numbers should be in millions
    shares /= 1_000_000

    logger.debug("share count: %s", shares)

    nol = recent_transform(
        get_metric(raw_data, 'DeferredTaxAssetsOperatingLossCarryforwards'),
        periods
    )

    # final numbers should be in millions
    nol /= 1_000_000

    logger.debug("nol: %s", nol)

    rnd = n_years_transform(
        get_metric(raw_data, 'ResearchAndDevelopmentExpense'),
        5,
        periods
    )

    # final numbers should be in millions
    rnd = [e/1_000_000 for e in rnd]

    logger.debug("R&D: %s", rnd)

    ticker = Ticker(
        name=name,
        ticker=ticker,
        cik=cik,
        industry=ticker_ind_map.get(ticker, 'Choose an Industry'),
        years10k= 1.0 if quarters_since_10k == 0 else quarters_since_10k/4.0,
        taxRateEffective=tax_rate,
        shares=shares,
        nol=nol,
        revenues=QuarterlyYearly(
            Q10=rev_quarter,
            K10=rev_year
        ),
        ebit=QuarterlyYearly(
            Q10=ebit_quarter,
            K10=ebit_year
        ),
        interestExpense=QuarterlyYearly(
            Q10=intexp_quarter,
            K10=intexp_year
        ),
        equity=QuarterlyYearly(
            Q10=equity_quarter,
            K10=equity_year
        ),
        debt=QuarterlyYearly(
            Q10=debt_quarter,
            K10=debt_year
        ),
        cash=QuarterlyYearly(
            Q10=cash_sec_quarter,
            K10=cash_sec_year
        ),
        nonOperatingAssets=QuarterlyYearly(
            Q10=0,
            K10=0
        ),
        minorityInterests=QuarterlyYearly(
            Q10=minority_quarter,
            K10=minority_year
        ),
        hasRdExpenses="Yes" if len(rnd) > 0 else "No",
        rdExpenses=rnd
    )

    logger.debug(ticker.model_dump_json(indent=2))

    return ticker

"""
Load step of pipeline.  Loads a Ticker instance into the sqlite db.

Args:
    ticker: an instance of the Ticker class
    cursor: an instance of the sqlite cursor object

Returns:
    None.  Executes the insert command onto the cursor instance.  The cursor
    instance will need to handle the eventual commit.
"""
def load(ticker, cursor):
    # Insert a row of data
    cursor.execute(
        """
            INSERT INTO tickers 
            (cik, ticker, data_jsonb)
            VALUES (?, ?, ?)
            ON CONFLICT(cik) DO UPDATE SET
            ticker = excluded.ticker,
            data_jsonb = excluded.data_jsonb;
        """,
        (
            int(ticker.cik),
            ticker.ticker,
            ticker.model_dump_json()
        )
    )

"""
Merges company facts filed under two CIKs into the newer company's.
"""
def merge_company_facts(older, newer):
    merged = {**newer, 'facts': {}}

    for raw_data in (older, newer):
        for taxonomy, metrics in raw_data['facts'].items():
            for metric, details in metrics.items():
                units = merged['facts'].setdefault(taxonomy, {}) \
                                       .setdefault(metric, {'units': {}})['units']

                for unit, entries in details['units'].items():
                    units[unit] = units.get(unit, []) + entries

    return merged

"""
Reads a company's facts from the SEC zip, including those filed under another CIK
of the same company.

Args:
    zf: ZipFile of company facts
    cik: string of the CIK that the company is published under
    names: set of the file names in the zip

Returns:
    The parsed json object as it's received by the SEC
"""
def read_company_facts(zf, cik, names):
    ciks = next((pair for pair in MOVED_CIKS if cik in pair), (cik,))
    facts = [
        json.loads(zf.read(facts_file_name(e)))
        for e in ciks if facts_file_name(e) in names
    ]

    raw_data = facts[0] if len(facts) == 1 else merge_company_facts(*facts)

    return {**raw_data, 'cik': cik}

def facts_file_name(cik):
    return f"CIK{int(cik):010d}.json"

"""
Transforms and loads every company in the SEC zip that has a ticker.

A company that wasn't published is removed from the db, because its old data can't
be trusted either. All changes are committed together at the end.

Args:
    zf: ZipFile of company facts
    connection: sqlite connection
    today: date to judge whether a company still reports, defaults to today

Returns:
    (successes: int, errors: {str: str}): the number of companies published, and
        the reason that each of the others was not

Raises:
    RuntimeError: if no company could be published, or if more than half would be
        removed. That is more likely to be a change in the SEC data than real. The
        db is left as it was.
"""
def publish(zf, connection, today=None):
    cursor = connection.cursor()
    names = set(zf.namelist())
    old_ciks = {row[0] for row in cursor.execute("SELECT cik FROM tickers;")}
    published = set()
    errors = {}

    try:
        for cik in cik_ticker_map:
            name = facts_file_name(cik)

            if name not in names:
                continue

            logger.debug("processing %s", name)

            try:
                ticker = transform(read_company_facts(zf, cik, names), today)
            except Exception as e:
                zf_cik = name.split('.')[0]
                logger.error('Error with transform step - cik: %s', zf_cik)
                logger.error('Transform step error: %s', e)
                errors[zf_cik] = str(e)
                continue

            load(ticker, cursor)
            published.add(int(cik))

        if not published:
            raise RuntimeError("No company could be published")

        remove_unpublished(published, old_ciks, cursor)

        connection.commit()
    except Exception:
        connection.rollback()
        raise

    return len(published), errors

def remove_unpublished(published, old_ciks, cursor):
    removed = old_ciks - published

    if len(removed) > len(old_ciks) / 2:
        raise RuntimeError(
            f"Only {len(old_ciks) - len(removed)} of {len(old_ciks)} companies in the db "
            "could be published again"
        )

    cursor.executemany(
        "DELETE FROM tickers WHERE cik = ?;",
        [(cik,) for cik in removed]
    )
    logger.info("Removed: %s", len(removed))

"""
ETL Pipeline to process full sec data daily and update sqlite db with latest financial info.

Pipeline will
    EXTRACT:
        - Download the full sec zip from 
            https://www.sec.gov/Archives/edgar/daily-index/xbrl/companyfacts.zip
        - Unzip each company json file one by one into memory for processing
    TRANSFORM
        - Process specific fields of interest from the json object
        - Process each entry of the field into an SecRecord object
        - Aggregate the extracted data into the required company data
        - Dump this data into a Ticker object
    LOAD
        - Load these Ticker objects into SQLite db
"""
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--debug", action="store_true", help="Logger Debug Mode")
    args = parser.parse_args()

    load_dotenv()

    logging.basicConfig(
        level=logging.DEBUG if args.debug else logging.INFO,
        format='%(asctime)s - %(levelname)s - %(funcName)s:%(lineno)s - %(message)s',
        handlers=[
            logging.FileHandler(os.getenv('SEC_LOG')),
            logging.StreamHandler(sys.stdout)
        ]
    )

    try:
        # SEC is freely available, requires a User-Agent header to declare who
        # is accessing the data
        cf_response = requests.get(
            COMPANY_FACTS_URL,
            headers={
                'User-Agent': os.getenv('USER_AGENT'),
                'Accept-Encoding': 'gzip, deflate',
                'Host': 'www.sec.gov'
            }
        )

        cf_response.raise_for_status()

        cf_zip_bytes = cf_response.content

        with (
            zipfile.ZipFile(io.BytesIO(cf_zip_bytes)) as zf,
            sqlite3.connect(f'{DB_FILE.as_uri()}?mode=rw', uri=True) as connection
        ):
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("PRAGMA synchronous=NORMAL")

            successes, errors = publish(zf, connection)

    except Exception:
        logger.exception('SEC update failed, no company data was changed')
        sys.exit(1)

    logger.info("Successes: %s", successes)
    logger.info("Errors: %s", len(errors))

    with open(os.getenv('SEC_ERROR_LOG'), 'w') as f:
        json.dump(errors, f)
        logger.info("Errors saved to %s", os.getenv('SEC_ERROR_LOG'))

    # TODO: append to a special log file that reports success and error count
    with open(os.getenv('SEC_SUMMARY_LOG'), 'a') as f:
        f.write(f"Date: {date.today().strftime("%Y-%m-%d")}\n")
        f.write(f"Successes: {successes}\n")
        f.write(f"Errors: {len(errors)}\n")
    
if __name__ == "__main__":
    main()