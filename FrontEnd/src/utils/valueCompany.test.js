import valueCompany from './valueCompany';
import { noGrowth, market } from './__fixtures__/workedExample';

// Grows 5% a year for ever, at a 10% cost of capital
const steadyGrowth = {
  ...noGrowth,
  revenues: { Q10: 1000, K10: 1000 / 1.05 },
  revenueGrowth: { next: 5, mid: 5, long: 5 },
};

describe('valueCompany, no growth', () => {
  // EBIT 1000 * 20% = 200, after 25% tax 150, all of it free cash flow
  const result = valueCompany(noGrowth, market);

  test('values the operations as a perpetuity', () => {
    // 150 / 10%, however it splits between the ten years and after
    expect(result.sumOfPv).toBeCloseTo(1500, 6);
    expect(result.terminalValue).toBeCloseTo(1500, 6);
    expect(result.pvTerminalValue).toBeCloseTo(1500 / 1.1 ** 10, 6);
    expect(result.pvCf).toBeCloseTo(1500 - 1500 / 1.1 ** 10, 6);
  });

  test('gets from operating assets to value per share', () => {
    // 1500 - 300 debt - 50 minority interests + 100 cash + 20 other assets
    expect(result.valueOfEquity).toBeCloseTo(1270, 6);
    expect(result.valueOfEquityCommon).toBeCloseTo(1270, 6);
    expect(result.valuePerShare).toBeCloseTo(12.7, 6);
    // a price of 25.40 is twice that
    expect(result.priceValue).toBeCloseTo(200, 6);
  });
});

describe('valueCompany, steady growth', () => {
  const result = valueCompany(steadyGrowth, market);
  // one year's growth over one year's discounting
  const q = 1.05 / 1.1;

  test('takes reinvestment out of each year', () => {
    // revenue 1000 * 1.05^t, of which 15% is after-tax EBIT and
    // 5% growth / 2 sales to capital = 2.5% is reinvested
    expect(result.projections.fcff[1]).toBeCloseTo(125 * 1.05, 6);
    expect(result.projections.fcff[10]).toBeCloseTo(125 * 1.05 ** 10, 6);
    // afterwards it reinvests growth / return on capital = a third
    expect(result.projections.fcff[11]).toBeCloseTo(100 * 1.05 ** 11, 6);
  });

  test('discounts the cash flows and the terminal value', () => {
    // 125 * (q + q^2 + ... + q^10) = 2625 * (1 - q^10)
    expect(result.pvCf).toBeCloseTo(2625 * (1 - q ** 10), 6);
    // year 11 cash flow / (10% - 5%)
    expect(result.terminalValue).toBeCloseTo(2000 * 1.05 ** 11, 6);
    expect(result.pvTerminalValue).toBeCloseTo(2100 * q ** 10, 6);
  });
});

describe('valueCompany, adjustments', () => {
  test('weighs in the chance of failure at half of the value', () => {
    const result = valueCompany({ ...noGrowth, failureChance: 20 }, market);

    // 80% of 1500 + 20% of 750
    expect(result.valueOfOperatingAssets).toBeCloseTo(1350, 6);
    expect(result.valuePerShare).toBeCloseTo(11.2, 6);
  });

  test('takes the options out before dividing by the shares', () => {
    const company = {
      ...noGrowth,
      hasOptions: 'Yes',
      stockPrice: 100,
      optionStrike: 80,
      optionMaturity: 3,
      impliedVol: 20,
      optionOutstanding: 10,
    };

    const result = valueCompany(company, market);

    // Black-Scholes at the 4% rate: 31.498 an option
    expect(result.valueOfOptions).toBeCloseTo(314.98, 1);
    expect(result.valuePerShare).toBeCloseTo((1270 - 314.98) / 100, 2);
  });

  test('no shares give no value per share', () => {
    const result = valueCompany({ ...noGrowth, shares: 0 }, market);

    expect(result.valuePerShare).toBe(0);
    expect(result.priceValue).toBe(0);
  });
});

describe('valueCompany, long term rates', () => {
  const followsRate = {
    ...noGrowth,
    overrides: {
      ...noGrowth.overrides,
      revenueGrowth: false,
      cocLong: false,
    },
  };

  test('follow the risk-free rate passed in', () => {
    const { projections } = valueCompany(followsRate, market);

    expect(projections.revenueGrowthRate.at(-1)).toBe(4);
    expect(projections.coc.at(-1)).toBe(8.5);
  });

  test("follow the company's own rate where it overrides it", () => {
    const company = {
      ...followsRate,
      rfrLong: 3,
      overrides: { ...followsRate.overrides, rfrLong: true },
    };

    const { projections } = valueCompany(company, market);

    expect(projections.revenueGrowthRate.at(-1)).toBe(3);
    expect(projections.coc.at(-1)).toBe(7.5);
  });
});
