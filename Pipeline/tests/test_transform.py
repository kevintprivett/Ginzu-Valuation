import pytest

from sec_fixtures import AAPL, COST, GOOG, JPM, TSLA, company_facts
from sec_update_pipeline import transform


def test_company_whose_10k_is_its_latest_report_is_compared_to_the_year_before():
    aapl = transform(company_facts(AAPL))

    assert aapl.years10k == 1
    assert (aapl.revenues.K10, aapl.revenues.Q10) == (416_161, 478_834)
    assert (aapl.equity.K10, aapl.equity.Q10) == (73_733, 112_093)


def test_company_without_supported_revenue_is_refused():
    with pytest.raises(Exception, match='No Revenue found'):
        transform(company_facts(JPM))


# strict, so that fixing the bug fails this until the marker is removed
@pytest.mark.xfail(
    strict=True,
    raises=AssertionError,
    reason='Annual results attributed to a proxy statement are skipped'
)
@pytest.mark.parametrize('cik, years', [(GOOG, 0.75), (TSLA, 0.75), (COST, 0.25)])
def test_years_since_the_last_10k(cik, years):
    assert transform(company_facts(cik)).years10k == years
