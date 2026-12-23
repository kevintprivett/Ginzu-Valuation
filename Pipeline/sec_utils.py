import logging
from dataclasses import dataclass
from datetime import date, timedelta

from sec_models import SecRecord

logger = logging.getLogger(__name__)

DAYS_PER_QUARTER = 365.25 / 4

# 52 and 53 week fiscal years are 364 and 371 days
ANNUAL_DAYS = range(350, 381)
# two or three quarters, for companies with 12 to 17 week quarters
YEAR_TO_DATE_DAYS = range(150, 300)

# 52 and 53 week years move a period's dates by up to a week from year to year
TOLERANCE = timedelta(days=10)

# Proxy statements repeat annual results, but rounded or on a different basis
PERIODIC_REPORTS = ('10-K', '10-Q', '20-F', '40-F')

# Some companies use one of these for annual results and another for quarterly
NET_INCOME_METRICS = ('NetIncomeLoss', 'ProfitLoss')

"""
The fiscal dates that a company's data is read from.

quarters_since_10k: number of quarters reported since the last fiscal year end.
    At most 3, because the fourth quarter is reported in the next 10-K.
"""
@dataclass(frozen=True)
class FiscalPeriods:
    year_start: date
    year_end: date
    latest_end: date
    quarters_since_10k: int

def is_near(a, b):
    return abs(a - b) <= TOLERANCE

def one_year_before(day):
    try:
        return day.replace(year=day.year - 1)
    except ValueError: # February 29
        return day - timedelta(days=366)

"""
Parses raw SEC entries, keeping one record for each period. Periodic reports win
over other filings, then the latest filing wins.

Args:
    raw_data: json list of entries for one metric

Returns:
    list of SecRecords, latest end date first
"""
def parse_records(raw_data):
    best = {}

    for entry in raw_data:
        try:
            record = SecRecord(**entry)
        except ValueError:
            logger.debug("Unable to parse entry: %s", entry)
            continue

        rank = (record.form.startswith(PERIODIC_REPORTS), record.filed)
        period = (record.start, record.end)

        if period not in best or rank >= best[period][0]:
            best[period] = (rank, record)

    return sorted(
        (record for _, record in best.values()),
        key=lambda e: e.end,
        reverse=True
    )

"""
Checks if two periods share days, ignoring the few that 52 and 53 week years can.
"""
def overlaps(a, b):
    return min(a.end, b.end) - max(a.start, b.start) > TOLERANCE

def starts_inside(part, year):
    return year.start + TOLERANCE < part.start < year.end - TOLERANCE

"""
Finds the full fiscal years in a list of records, by their dates.

Some companies also report the last twelve months in each 10-Q, or calendar years
in their proxy statement. Those are as long as a fiscal year, but overlap one that
is confirmed by a year to date period starting on the same day. A new company may
have no confirmed year yet, but a year to date starts partway through its last
twelve months.

Args:
    records: list of SecRecords, latest end date first

Returns:
    list of SecRecords, latest first
"""
def annual_records(records):
    years = [e for e in records if e.days in ANNUAL_DAYS]
    years_to_date = [e for e in records if e.days in YEAR_TO_DATE_DAYS]

    confirmed = [
        e for e in years
        if any(is_near(e.start, part.start) for part in years_to_date)
    ]

    return [
        e for e in years
        if e in confirmed or not (
            any(overlaps(e, year) for year in confirmed)
            or any(starts_inside(part, e) for part in years_to_date)
        )
    ]

"""
Works out a company's current fiscal periods from the dates of its net income.

Args:
    records: list of net income SecRecords, latest end date first

Returns:
    FiscalPeriods

Raises:
    ValueError: if there is no full fiscal year, or more than 3 quarters since it
"""
def find_fiscal_periods(records):
    records = [e for e in records if e.start]
    years = annual_records(records)

    if not years:
        raise ValueError("No annual net income found, cannot process")

    year = years[0]
    latest_end = records[0].end
    quarters = round((latest_end - year.end).days / DAYS_PER_QUARTER)

    if quarters > 3:
        raise ValueError(
            f"{quarters} quarters since the last annual report, expected at most 3"
        )

    return FiscalPeriods(
        year_start=year.start,
        year_end=year.end,
        latest_end=latest_end if quarters else year.end,
        quarters_since_10k=quarters
    )

"""
Finds a value for an exact period, allowing for 52 and 53 week years.

Args:
    records: list of SecRecords
    start: start date, or None for a balance sheet item
    end: end date

Returns:
    float, or None if the period was not reported
"""
def value_for_period(records, start, end):
    matches = [
        e for e in records
        if is_near(e.end, end)
        and (is_near(e.start, start) if e.start and start else e.start == start)
    ]

    if not matches:
        return None

    return min(matches, key=lambda e: abs(e.end - end)).val

"""
Calculates the last full fiscal year and the trailing twelve months of an income
statement item.

The trailing twelve months are the last fiscal year, plus this year to date,
minus the same part of last year.

Returns:
    (year, ttm): None for a value that was not reported.

NB: if the 10-K is the latest report, then "year" is the previous fiscal year and
"ttm" is the latest one.
"""
def calculate_ttm(records, periods):
    last_year = value_for_period(records, periods.year_start, periods.year_end)

    if periods.quarters_since_10k == 0:
        previous_year = value_for_period(
            records,
            one_year_before(periods.year_start),
            one_year_before(periods.year_end)
        )
        return previous_year, last_year

    this_year_to_date, last_year_to_date = year_to_date_values(records, periods)

    if None in (last_year, this_year_to_date, last_year_to_date):
        return last_year, None

    return last_year, last_year + this_year_to_date - last_year_to_date

"""
Reads an income statement item for this year to date and the same part of last year.

Returns:
    (this_year, last_year): None for a value that was not reported.
"""
def year_to_date_values(records, periods):
    return (
        value_for_period(
            records,
            periods.year_end + timedelta(days=1),
            periods.latest_end
        ),
        value_for_period(
            records,
            periods.year_start,
            one_year_before(periods.latest_end)
        )
    )

"""
Calculates the trailing twelve months for a company that changed metrics after its
10-K. Only combines two metrics that agree on the same part of last year.

Args:
    metrics: list with the SecRecords of each metric, in order of preference
    periods: FiscalPeriods of the company

Returns:
    (year, ttm), or (None, None) if no two metrics can be combined
"""
def calculate_ttm_after_metric_change(metrics, periods):
    if periods.quarters_since_10k == 0:
        return None, None

    for old in metrics:
        last_year = value_for_period(old, periods.year_start, periods.year_end)
        _, old_part = year_to_date_values(old, periods)

        if last_year is None or old_part is None:
            continue

        for new in metrics:
            this_part, last_part = year_to_date_values(new, periods)

            if None not in (this_part, last_part) and old_part == last_part:
                return last_year, last_year + this_part - last_part

    return None, None

"""
Reads a balance sheet item at the last fiscal year end and at the latest report.

Returns:
    (year, latest): None for a value that was not reported.

NB: if the 10-K is the latest report, then "year" is the previous fiscal year end.
"""
def balance_sheet_values(records, periods):
    year_end = periods.year_end

    if periods.quarters_since_10k == 0:
        year_end = one_year_before(year_end)

    return (
        value_for_period(records, None, year_end),
        value_for_period(records, None, periods.latest_end)
    )
