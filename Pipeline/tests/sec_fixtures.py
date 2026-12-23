"""Real SEC company facts, downloaded unmodified on 2026-12-23 from
https://data.sec.gov/api/xbrl/companyfacts/CIK##########.json and gzipped."""
import gzip
import json
from pathlib import Path

FIXTURES = Path(__file__).parent / 'fixtures'

GOOG = 1652044
TSLA = 1318605
COST = 909832
JPM = 19617
AAPL = 320193


def company_facts(cik):
    return json.loads(gzip.decompress((FIXTURES / f'CIK{cik:010d}.json.gz').read_bytes()))
