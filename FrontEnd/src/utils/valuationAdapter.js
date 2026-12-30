// Every number the calculations produce for one company, in the layout of the
// snapshots recorded before the math was separated from React
import * as calc from './financialCalculations';
import valueCompany from './valueCompany';
import marketData from './marketData';

export const valueCompanyAt = (company, riskFreeRate) => {
  const market = { ...marketData, riskFreeRate };
  const { projections, ...totals } = valueCompany(company, market);

  return {
    projections,
    totals,
    // figures the input panels show
    figures: {
      riskFreeRateLong: calc.calculateRiskFreeRateLong(company, market),
      revenueGrowthRate: calc.calculateRevenueGrowthRate(company),
      longRevenueGrowthRate: calc.calculateLongRevenueGrowthRate(
        company,
        market
      ),
      operatingMargin: calc.calculateOperatingMargin(company),
      salesCapRatio: calc.calculateSalesCapRatio(company),
      investedCapital: calc.calculateInvestedCapital(company),
      returnOnCapital: calc.calculateReturnOnCapital(company),
      returnOnCapitalLong: calc.calculateReturnOnCapitalLong(company, market),
      costOfCapital: calc.calculateCostOfCapital(company, market),
      costOfCapitalLong: calc.calculateCostOfCapitalLong(company, market),
      costOfEquity: calc.calculateCostOfEquity(company, market),
      costOfDebt: calc.calculateCostOfDebt(company, market),
      costOfPreferred: calc.calculateCostOfPreferred(company),
      valueOfEquity: calc.calculateValueOfEquity(company),
      valueOfDebt: calc.calculateValueOfDebt(company, market),
      valueOfPreferred: calc.calculateValueOfPreferred(company),
      unleveredBeta: calc.calculateUnleveredBeta(company, market),
      erp: calc.calculateErp(company, market),
      syntheticRating: calc.calculateSyntheticRating(company, market),
    },
  };
};
