import { describe, expect, test } from 'vitest';

import companyReducer, {
  update,
  updateAll,
  updateTicker,
} from './companyReducer';

const initial = companyReducer(undefined, { type: 'init' });

describe('Loading a company', () => {
  test('a missing value keeps the default, not the previous company', () => {
    const previous = companyReducer(
      initial,
      updateTicker({ shares: 100, taxRateEffective: 15, nol: 7 })
    );

    const company = companyReducer(
      previous,
      updateTicker({ shares: null, taxRateEffective: null, nol: null })
    );

    expect(company.shares).toBe(0);
    expect(company.taxRateEffective).toBe(21);
    expect(company.nol).toBe(0);
  });

  test('missing values are skipped per period', () => {
    const company = companyReducer(
      initial,
      updateTicker({
        debt: { Q10: null, K10: 5 },
        cash: { Q10: null, K10: null },
      })
    );

    expect(company.debt).toEqual({ Q10: 0, K10: 5 });
    expect(company.cash).toEqual({ Q10: 0, K10: 0 });
  });

  test('a real zero replaces the default', () => {
    const company = companyReducer(
      initial,
      updateTicker({ taxRateEffective: 0 })
    );

    expect(company.taxRateEffective).toBe(0);
  });
});

describe('Estimated EBIT', () => {
  const loaded = companyReducer(
    initial,
    updateTicker({
      ebit: { Q10: 10, K10: 8 },
      ebitEstimated: { Q10: true, K10: true },
    })
  );

  test('stops being estimated once the user edits that value', () => {
    const company = companyReducer(
      loaded,
      update({ key: 'ebit', value: { Q10: 12, K10: 8 } })
    );

    expect(company.ebitEstimated).toEqual({ Q10: false, K10: true });
  });

  test('can be edited in a valuation saved without the flag', () => {
    const { ebitEstimated: _, ...saved } = loaded;
    const imported = companyReducer(initial, updateAll(saved));

    const company = companyReducer(
      imported,
      update({ key: 'ebit', value: { Q10: 12, K10: 8 } })
    );

    expect(company.ebit.Q10).toBe(12);
  });
});
