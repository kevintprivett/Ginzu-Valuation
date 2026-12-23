from datetime import date

from sec_models import SecRecord
from sec_update_pipeline import n_years_transform
from sec_utils import FiscalPeriods, balance_sheet_values


def test_five_years_of_rd_are_kept_when_a_53_week_year_ends_in_january():
    ends = ['2021-12-31', '2022-12-30', '2023-12-29', '2025-01-03', '2026-01-02']
    starts = ['2021-01-02', '2022-01-01', '2022-12-31', '2023-12-30', '2025-01-04']
    entries = [
        {'start': start, 'end': end, 'val': val, 'form': '10-K', 'filed': '2026-02-20'}
        for val, (start, end) in enumerate(zip(starts, ends), 1)
    ]
    periods = FiscalPeriods(date(2025, 1, 4), date(2026, 1, 2), date(2026, 1, 2), 0)

    assert n_years_transform(entries, 5, periods) == [5, 4, 3, 2, 1]


def test_previous_year_end_is_exact_after_a_leap_year():
    records = [
        SecRecord(end=end, val=val, form='10-K', filed='2025-02-20')
        for end, val in [('2024-12-31', 20), ('2024-01-01', 99), ('2023-12-31', 10)]
    ]
    periods = FiscalPeriods(date(2024, 1, 1), date(2024, 12, 31), date(2024, 12, 31), 0)

    assert balance_sheet_values(records, periods) == (10, 20)
