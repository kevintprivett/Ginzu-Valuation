// The whole valuation as a plain function: no React, and everything it reads
// comes in as an argument, so it can be run as many times as needed
import {
  projectRevenueGrowthRate,
  projectRevenue,
  projectOperatingMargin,
  projectEbit,
  projectTaxRate,
  projectTaxExpense,
  projectReinvestmentExpense,
  projectRoic,
  projectInvestedCapital,
  projectSalesCap,
  projectFcff,
  projectNol,
  projectCoc,
  projectDiscountFactor,
  projectPvFcff,
  calculateTerminalValue,
  calculatePvTerminalValue,
  calculatePvCf,
  calculateValueOfOptions,
} from './financialCalculations';

/*
 * Values a company.
 *
 * Accepts the company object and the market data: what's in marketData.json
 * plus riskFreeRate, the current rate as a percentage (4.5% as 4.5). The
 * company's own long term rate is used instead where it overrides it. Without
 * a rate, the figures that depend on it come out as undefined, NaN or 0.
 *
 * Returns the yearly projections and the figures leading to value per share.
 * Money is in millions, except for value per share. Neither argument is changed.
 */
const valueCompany = (company, market) => {
  const revenueGrowthRate = projectRevenueGrowthRate(company, market);
  const revenue = projectRevenue(company, revenueGrowthRate);
  const operatingMargin = projectOperatingMargin(company);
  const ebit = projectEbit(company, revenue, operatingMargin);
  const nol = projectNol(company, ebit);
  const taxRate = projectTaxRate(company, market);
  const taxExpense = projectTaxExpense(ebit, taxRate, nol);
  const reinvestmentExpense = projectReinvestmentExpense(
    company,
    market,
    revenueGrowthRate,
    revenue,
    ebit,
    taxExpense
  );
  const investedCapital = projectInvestedCapital(company, reinvestmentExpense);
  const roic = projectRoic(company, market, investedCapital, ebit, taxExpense);
  const salesCap = projectSalesCap(company);
  const fcff = projectFcff(ebit, taxExpense, reinvestmentExpense);
  const coc = projectCoc(company, market);
  const discountFactor = projectDiscountFactor(coc);
  const pvFcff = projectPvFcff(fcff, discountFactor);

  const terminalValue = calculateTerminalValue(fcff, coc, revenueGrowthRate);
  const pvTerminalValue = calculatePvTerminalValue(
    terminalValue,
    discountFactor
  );
  const pvCf = calculatePvCf(pvFcff);
  const sumOfPv = pvTerminalValue + pvCf;
  const failureProceeds = sumOfPv / 2;
  const valueOfOperatingAssets =
    sumOfPv * (1 - company.failureChance / 100) +
    (failureProceeds * company.failureChance) / 100;
  const valueOfEquity =
    valueOfOperatingAssets -
    company.debt['Q10'] -
    company.minorityInterests['Q10'] +
    company.cash['Q10'] +
    company.nonOperatingAssets['Q10'];
  const valueOfOptions = calculateValueOfOptions(company, market);
  const valueOfEquityCommon = valueOfEquity - valueOfOptions;
  const valuePerShare =
    company.shares === 0 ? 0 : valueOfEquityCommon / company.shares;
  const priceValue =
    valuePerShare === 0 ? 0 : (company.stockPrice / valuePerShare) * 100;

  return {
    projections: {
      revenueGrowthRate,
      revenue,
      operatingMargin,
      ebit,
      taxRate,
      taxExpense,
      reinvestmentExpense,
      fcff,
      nol,
      coc,
      discountFactor,
      pvFcff,
      salesCap,
      investedCapital,
      roic,
    },
    terminalValue,
    pvTerminalValue,
    pvCf,
    sumOfPv,
    failureProceeds,
    valueOfOperatingAssets,
    valueOfEquity,
    valueOfOptions,
    valueOfEquityCommon,
    valuePerShare,
    priceValue,
  };
};

export default valueCompany;
