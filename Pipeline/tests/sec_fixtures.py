"""Real SEC company facts, downloaded unmodified on 2026-12-23 from
https://data.sec.gov/api/xbrl/companyfacts/CIK##########.json and gzipped."""
import gzip
import json
from datetime import date
from pathlib import Path

FIXTURES = Path(__file__).parent / 'fixtures'
DOWNLOADED = date(2026, 12, 23)

GOOG = 1652044
TSLA = 1318605
COST = 909832
XOM_BEFORE_REORGANIZATION = 34088
XOM = 2115436
JPM = 19617
AAPL = 320193
META = 1326801
SCCO = 1001838
SWX = 1692115


def fixture_name(cik):
    return f'CIK{cik:010d}.json'


def read_fixture(cik):
    return gzip.decompress((FIXTURES / f'{fixture_name(cik)}.gz').read_bytes())


def company_facts(cik):
    return json.loads(read_fixture(cik))


def company_facts_filed_by(cik, filed):
    """The company's facts as they were on an earlier ISO date."""
    facts = company_facts(cik)
    for metrics in facts['facts'].values():
        for metric in metrics.values():
            for unit, entries in metric['units'].items():
                metric['units'][unit] = [e for e in entries if e['filed'] <= filed]
    return facts
