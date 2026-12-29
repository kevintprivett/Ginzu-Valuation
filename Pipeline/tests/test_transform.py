import json
from datetime import date

import pytest

import sec_update_pipeline
from sec_fixtures import (
    AAPL,
    COST,
    DOWNLOADED,
    GOOG,
    JPM,
    META,
    SCCO,
    SWX,
    TSLA,
    company_facts,
    company_facts_filed_by,
)


def transform(raw_data, today=DOWNLOADED):
    return sec_update_pipeline.transform(raw_data, today=today)


def remove_periods(raw_data, metric, end):
    for unit, entries in raw_data['facts']['us-gaap'][metric]['units'].items():
        raw_data['facts']['us-gaap'][metric]['units'][unit] = [
            e for e in entries if e['end'] != end
        ]


def report(raw_data, metric, end, val):
    entry = {'end': end, 'val': val, 'form': '10-K', 'filed': '2026-02-05'}
    raw_data['facts']['us-gaap'][metric] = {'units': {'USD': [entry]}}


def test_company_without_supported_revenue_is_refused():
    with pytest.raises(Exception, match='No Revenue found'):
        transform(company_facts(JPM))


@pytest.mark.parametrize('cik, years', [(GOOG, 0.75), (TSLA, 0.75), (COST, 0.25)])
def test_years_since_the_last_10k(cik, years):
    assert transform(company_facts(cik)).years10k == years


# Total stockholders' equity, debt including operating leases, and cash including
# marketable securities, in millions, from the balance sheet and debt note of each
# company's 10-Q for the quarter ended 2026-09-30
def test_goog_balance_sheet_matches_its_latest_10q():
    goog = transform(company_facts(GOOG))

    assert goog.equity.Q10 == 677_549
    assert goog.debt.Q10 == 1_016 + 125_102 + 3_693 + 16_815
    assert goog.cash.Q10 == 56_334 + 208_764


def test_tsla_balance_sheet_matches_its_latest_10q():
    tsla = transform(company_facts(TSLA))

    assert tsla.equity.Q10 == 89_289
    assert tsla.debt.Q10 == 1_311 + 7_956 + 1_075 + 5_847
    assert tsla.cash.Q10 == 17_853 + 27_594


def test_quarters_are_counted_when_only_total_profit_is_reported_quarterly():
    # Southern Copper's 10-Qs tag net income as ProfitLoss, not NetIncomeLoss
    assert transform(company_facts(SCCO)).years10k == 0.75


def test_trailing_twelve_months_are_not_mistaken_for_a_fiscal_year():
    # Southwest Gas repeated its last twelve months in each 10-Q until late 2023
    as_of_third_quarter = company_facts_filed_by(SWX, '2023-11-08')

    assert transform(as_of_third_quarter, today=date(2023, 11, 8)).years10k == 0.75


def test_new_filer_with_only_trailing_twelve_months_is_refused():
    # Southwest Gas moved to a new CIK in 2017. Until its first 10-K, the only
    # twelve month periods there were trailing ones
    first_year = company_facts_filed_by(SWX, '2017-11-08')

    with pytest.raises(ValueError, match='No annual net income found'):
        transform(first_year, today=date(2017, 11, 8))


def test_revenue_is_found_when_a_company_changes_metric_after_its_10k():
    # Alphabet's 2024 10-K has RevenueFromContractWithCustomerExcludingAssessedTax,
    # and its 2025 10-Qs have Revenues
    goog = transform(company_facts_filed_by(GOOG, '2025-10-30'), today=date(2025, 10, 30))

    assert goog.revenues.K10 == 350_018
    assert goog.revenues.Q10 == 350_018 + 289_007 - 253_549


def test_tax_rate_is_not_taken_from_a_partial_year():
    # Meta's latest rate is 2% for nine months; its last full year was 29.6%
    assert transform(company_facts(META)).taxRateEffective == pytest.approx(29.6)


def test_costco_is_one_quarter_past_its_10k():
    # Costco has 12 and 16 week quarters, so the SEC can't place them all in a
    # calendar quarter
    cost = transform(company_facts(COST))

    assert cost.years10k == 0.25
    assert cost.revenues.K10 == 303_154
    assert cost.equity.Q10 == 23_866


def test_company_whose_10k_is_its_latest_report_is_compared_to_the_year_before():
    aapl = transform(company_facts(AAPL))

    assert aapl.years10k == 1
    assert (aapl.revenues.K10, aapl.revenues.Q10) == (416_161, 478_834)
    assert (aapl.equity.K10, aapl.equity.Q10) == (73_733, 112_093)


def test_trailing_twelve_months_replace_last_years_quarters_with_this_years():
    # Alphabet's 10-K, plus the first nine months of 2026, less those of 2025
    goog = transform(company_facts(GOOG))

    assert goog.revenues.K10 == 402_836
    assert goog.revenues.Q10 == 402_836 + 357_269 - 289_007


def test_company_more_than_three_quarters_past_its_10k_is_refused():
    missing_10k = company_facts(GOOG)
    for metric in missing_10k['facts']['us-gaap'].values():
        for unit, entries in metric['units'].items():
            metric['units'][unit] = [
                e for e in entries
                if not (e.get('start') == '2025-01-01' and e['end'] == '2025-12-31')
            ]

    with pytest.raises(ValueError, match='7 quarters since the last annual report'):
        transform(missing_10k)


def test_company_that_stopped_reporting_is_refused():
    with pytest.raises(ValueError, match='No annual report since'):
        transform(company_facts(GOOG), today=date(2029, 1, 1))


def test_figure_no_longer_reported_is_missing():
    # Apple last tagged its interest expense in 2023
    aapl = transform(company_facts(AAPL))

    assert (aapl.interestExpense.K10, aapl.interestExpense.Q10) == (None, None)


def test_figure_a_company_has_none_of_is_zero():
    # Apple has no minority interest, so never tags it
    aapl = transform(company_facts(AAPL))

    assert (aapl.minorityInterests.K10, aapl.minorityInterests.Q10) == (0, 0)


def test_figures_the_pipeline_never_computes_are_missing():
    aapl = transform(company_facts(AAPL))

    assert aapl.nonOperatingAssets.model_dump() == {'Q10': None, 'K10': None}


def test_missing_and_estimated_values_are_explicit_in_the_json():
    aapl = json.loads(transform(company_facts(AAPL)).model_dump_json())

    assert aapl['interestExpense'] == {'Q10': None, 'K10': None}
    assert aapl['nol'] is None
    assert aapl['ebitEstimated'] == {'Q10': False, 'K10': False}


def test_trailing_and_annual_values_are_missing_separately():
    goog = company_facts(GOOG)
    remove_periods(goog, 'StockholdersEquity', end='2026-09-30')

    equity = transform(goog).equity

    assert equity.Q10 is None
    assert equity.K10 is not None


@pytest.mark.parametrize('metric, field', [
    ('WeightedAverageNumberOfDilutedSharesOutstanding', 'shares'),
    ('EffectiveIncomeTaxRateContinuingOperations', 'taxRateEffective'),
])
def test_unreported_single_figure_is_missing(metric, field):
    goog = company_facts(GOOG)
    goog['facts']['us-gaap'].pop(metric, None)
    if field == 'shares':
        goog['facts']['us-gaap'].pop('WeightedAverageNumberOfSharesOutstandingBasic', None)

    assert getattr(transform(goog), field) is None


def test_sum_with_nothing_reported_is_missing():
    goog = company_facts(GOOG)
    for name in list(goog['facts']['us-gaap']):
        if 'Debt' in name or name.startswith(('CommercialPaper', 'OperatingLeaseLiability')):
            del goog['facts']['us-gaap'][name]

    assert transform(goog).debt.model_dump() == {'Q10': None, 'K10': None}


def test_nol_is_the_gross_loss():
    goog = company_facts(GOOG)
    report(goog, 'OperatingLossCarryforwards', end='2025-12-31', val=20_000_000_000)

    assert transform(goog).nol == 20_000


def test_nol_is_missing_when_only_the_tax_asset_is_reported():
    assert transform(company_facts(GOOG)).nol is None


def test_ebit_is_reported_operating_income_where_there_is_one():
    goog = transform(company_facts(GOOG))

    assert goog.ebitEstimated.model_dump() == {'Q10': False, 'K10': False}


def test_ebit_is_not_estimated_without_interest_expense():
    goog = company_facts(GOOG)
    for name in ('OperatingIncomeLoss', 'InterestExpense', 'InterestExpenseNonoperating'):
        del goog['facts']['us-gaap'][name]

    goog = transform(goog)

    assert goog.ebit.model_dump() == {'Q10': None, 'K10': None}
    assert goog.ebitEstimated.model_dump() == {'Q10': False, 'K10': False}


def test_figure_last_reported_before_the_fiscal_year_end_is_missing():
    goog = company_facts(GOOG)
    report(goog, 'OperatingLossCarryforwards', end='2024-12-31', val=20_000_000_000)

    assert transform(goog).nol is None


def only_debt_and_cash(raw_data, balances):
    """Replaces every debt and cash figure with these (metric, end, value)s."""
    gaap = raw_data['facts']['us-gaap']
    for name in list(gaap):
        if any(part in name for part in (
            'Debt', 'CommercialPaper', 'OperatingLeaseLiability', 'Cash',
            'MarketableSecurities', 'ShortTermInvestments'
        )):
            del gaap[name]

    for metric, end, val in balances:
        entries = gaap.setdefault(metric, {'units': {'USD': []}})['units']['USD']
        entries.append({'end': end, 'val': val, 'form': '10-Q', 'filed': '2026-10-30'})


def test_debt_reported_only_at_the_year_end_is_kept():
    goog = company_facts(GOOG)
    only_debt_and_cash(goog, [
        ('LongTermDebtNoncurrent', '2025-12-31', 100_000_000),
        ('DebtCurrent', '2025-12-31', 0),
        ('DebtCurrent', '2026-09-30', 0),
    ])

    assert transform(goog).debt.model_dump() == {'K10': 100, 'Q10': 0}


def test_cash_is_filled_from_another_metric_for_each_period():
    goog = company_facts(GOOG)
    only_debt_and_cash(goog, [
        ('CashAndCashEquivalentsAtCarryingValue', '2026-09-30', 100_000_000),
        ('CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents',
         '2025-12-31', 50_000_000),
    ])

    assert transform(goog).cash.model_dump() == {'K10': 50, 'Q10': 100}


def test_zero_cash_is_not_lost_to_a_metric_without_that_period():
    goog = company_facts(GOOG)
    only_debt_and_cash(goog, [
        ('CashAndCashEquivalentsAtCarryingValue', '2025-12-31', 0),
        ('CashAndCashEquivalentsAtCarryingValue', '2026-09-30', 0),
        ('CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents',
         '2025-12-31', 50_000_000),
    ])

    assert transform(goog).cash.model_dump() == {'K10': 50, 'Q10': 0}
