// The snapshots here were recorded from the code as it was before the math was
// separated from React. They must not change unless the math is meant to
import { vi } from 'vitest';
import { valueCompanyAt } from './__fixtures__/valuationAdapter';
import { cases } from './__fixtures__/companies';

vi.mock(
  './marketData',
  async () => await import('./__fixtures__/marketData.frozen.json')
);

describe('full valuation results', () => {
  test.each(cases)('%s', (_name, company, rfr) => {
    expect(valueCompanyAt(company, rfr)).toMatchSnapshot();
  });
});
