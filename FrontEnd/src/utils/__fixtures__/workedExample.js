// A company simple enough to value by hand: it never grows, so it reinvests
// nothing and is worth its after-tax operating income for ever
import companyReducer from '../../reducers/companyReducer';

export const noGrowth = {
  ...companyReducer(undefined, { type: 'init' }),
  industry: 'Advertising',
  stockPrice: 25.4,
  revenues: { Q10: 1000, K10: 1000 },
  ebit: { Q10: 200, K10: 200 },
  equity: { Q10: 800, K10: 800 },
  debt: { Q10: 300, K10: 300 },
  cash: { Q10: 100, K10: 100 },
  minorityInterests: { Q10: 50, K10: 50 },
  nonOperatingAssets: { Q10: 20, K10: 20 },
  taxRateEffective: 25,
  shares: 100,
  cocApproach: 'Direct Input',
  cocDirect: 10,
  revenueGrowth: { next: 0, mid: 0, long: 0 },
  operatingMargin: { next: 20, mid: 20, long: 20 },
  salesCap: { next: 2, mid: 2, long: 2 },
  cocLong: 10,
  rocLong: 15,
  overrides: {
    revenueGrowth: true,
    cocLong: true,
    rocLong: true,
    taxRateEffectiveLong: false,
    rfrLong: false,
    failureChance: false,
  },
};

export const market = { riskFreeRate: 4, taxRate: 25 };
