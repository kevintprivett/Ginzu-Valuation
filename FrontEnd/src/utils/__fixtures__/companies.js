import goog from './goog.json';
import companyReducer, { updateTicker } from '../../reducers/companyReducer';

// The reducer's starting company, without the date that changes every day
const blank = {
  ...companyReducer(undefined, { type: 'init' }),
  valuationDate: '2026-01-07',
};

// eslint-disable-next-line no-unused-vars
const { _persist, ...google } = goog;

const manufacturer = {
  ...blank,
  name: 'Manufacturer',
  ticker: 'MFG',
  industry: 'Auto & Truck',
  stockPrice: 48.5,
  years10k: 0.5,
  revenues: { Q10: 8200, K10: 7600 },
  ebit: { Q10: 910, K10: 870 },
  interestExpense: { Q10: 145, K10: 130 },
  equity: { Q10: 5100, K10: 4900 },
  debt: { Q10: 2300, K10: 2100 },
  debtMaturity: 6,
  cash: { Q10: 640, K10: 600 },
  nonOperatingAssets: { Q10: 120, K10: 115 },
  minorityInterests: { Q10: 75, K10: 70 },
  taxRateEffective: 17.3,
  shares: 310,
  debtRating: 'Baa2/BBB',
  revenueGrowth: { next: 8, mid: 6, long: 2 },
  operatingMargin: { next: 11.5, mid: 12.5, long: 10 },
  salesCap: { next: 1.8, mid: 2.1, long: 1.6 },
};

// Options, preferred stock and past losses
const withOptions = {
  ...manufacturer,
  hasOptions: 'Yes',
  optionOutstanding: 22,
  optionStrike: 39,
  optionMaturity: 4.5,
  impliedVol: 42,
  preferredShares: 12,
  preferredPrice: 25,
  preferredDividend: 1.6,
  nol: 2500,
  failureChance: 12,
};

// R&D, a synthetic rating and figures averaged across businesses and countries
const withRd = {
  ...manufacturer,
  hasRdExpenses: 'Yes',
  rdExpenses: [620, 560, 510, 430],
  codApproach: 'Synthetic Credit Rating',
  codCompanyType: 'Small and Risky Company',
  betaApproach: 'Multiple Businesses',
  businesses: [
    { business: 'Auto & Truck', revenue: 6000 },
    { business: 'Auto Parts', revenue: 2200 },
  ],
  erpApproach: 'Operating Countries',
  countries: [
    { country: 'United States', revenue: 5000 },
    { country: 'Germany', revenue: 3200 },
  ],
};

const withOverrides = {
  ...withOptions,
  cocApproach: 'Industry Average',
  businesses: [
    { business: 'Advertising', revenue: 3000 },
    { business: 'Apparel', revenue: 5200 },
  ],
  erpApproach: 'Operating Regions',
  regions: [
    { region: 'North America', revenue: 5000 },
    { region: 'Asia', revenue: 3200 },
  ],
  revenueGrowth: { next: 14, mid: 12, long: 3.1 },
  cocLong: 8.4,
  rocLong: 14,
  taxRateEffectiveLong: 22,
  rfrLong: 3.2,
  failureChance: 8,
  overrides: {
    revenueGrowth: true,
    cocLong: true,
    rocLong: true,
    taxRateEffectiveLong: true,
    rfrLong: true,
    failureChance: true,
  },
};

const directInputs = {
  ...manufacturer,
  cocApproach: 'Direct Input',
  cocDirect: 9.25,
  betaApproach: 'Direct Input',
  betaDirect: 1.35,
  erpApproach: 'Direct Input',
  erpDirect: 5.5,
  codApproach: 'Direct Input',
  codDirect: 6.75,
};

// The API sends null for what it couldn't find in the SEC filings
const withMissingValues = {
  ...companyReducer(
    undefined,
    updateTicker({
      name: 'Gaps',
      ticker: 'GAP',
      industry: 'Advertising',
      stockPrice: 17,
      revenues: { Q10: 1200, K10: null },
      ebit: { Q10: 150, K10: null },
      interestExpense: { Q10: null, K10: null },
      equity: { Q10: 900, K10: 850 },
      debt: { Q10: null, K10: 300 },
      cash: { Q10: 210, K10: null },
      debtMaturity: null,
      taxRateEffective: null,
      shares: 60,
    })
  ),
  valuationDate: '2026-01-07',
};

export const companies = {
  google,
  withOptions,
  withRd,
  withOverrides,
  directInputs,
  withMissingValues,
  blank,
};

// Every company at a loaded rate, and two with no rate to go on
export const cases = [
  ...Object.entries(companies).map(([name, company]) => [name, company, 4.39]),
  ['google, rate not loaded', google, undefined],
  ['withOverrides, rate not loaded', withOverrides, undefined],
];
