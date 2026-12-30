// Every number the calculations produce for one company. Written against the
// code as it was before ticket 21, to record what that code returned
import * as calc from './financialCalculations';
import { rfrApi } from '../services/apiService';

export const valueCompany = (company, rfr) => {
  rfrApi.endpoints.getRfr.useQuery.mockReturnValue({ data: rfr });

  const revenueGrowthRate = calc.projectRevenueGrowthRate(company);
  const revenue = calc.projectRevenue(company, revenueGrowthRate);
  const operatingMargin = calc.projectOperatingMargin(company);
  const ebit = calc.projectEbit(company, revenue, operatingMargin);
  const nol = calc.projectNol(company, ebit);
  const taxRate = calc.projectTaxRate(company);
  const taxExpense = calc.projectTaxExpense(ebit, taxRate, nol);
  const reinvestmentExpense = calc.projectReinvestmentExpense(
    company,
    revenueGrowthRate,
    revenue,
    ebit,
    taxExpense
  );
  const investedCapital = calc.projectInvestedCapital(
    company,
    reinvestmentExpense
  );
  const roic = calc.projectRoic(company, investedCapital, ebit, taxExpense);
  const salesCap = calc.projectSalesCap(company);
  const fcff = calc.projectFcff(ebit, taxExpense, reinvestmentExpense);
  const coc = calc.projectCoc(company);
  const discountFactor = calc.projectDiscountFactor(coc);
  const pvFcff = calc.projectPvFcff(fcff, discountFactor);
  const terminalValue = calc.calculateTerminalValue(
    fcff,
    coc,
    revenueGrowthRate
  );
  const pvTerminalValue = calc.calculatePvTerminalValue(
    terminalValue,
    discountFactor
  );
  const pvCf = calc.calculatePvCf(pvFcff);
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
  const valueOfOptions = calc.calculateValueOfOptions(company);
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
    totals: {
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
    },
    // figures the input panels show
    figures: {
      riskFreeRateLong: calc.calculateRiskFreeRateLong(company),
      revenueGrowthRate: calc.calculateRevenueGrowthRate(company),
      longRevenueGrowthRate: calc.calculateLongRevenueGrowthRate(company),
      operatingMargin: calc.calculateOperatingMargin(company),
      salesCapRatio: calc.calculateSalesCapRatio(company),
      investedCapital: calc.calculateInvestedCapital(company),
      returnOnCapital: calc.calculateReturnOnCapital(company),
      returnOnCapitalLong: calc.calculateReturnOnCapitalLong(company),
      costOfCapital: calc.calculateCostOfCapital(company),
      costOfCapitalLong: calc.calculateCostOfCapitalLong(company),
      costOfEquity: calc.calculateCostOfEquity(company),
      costOfDebt: calc.calculateCostOfDebt(company),
      costOfPreferred: calc.calculateCostOfPreferred(company),
      valueOfEquity: calc.calculateValueOfEquity(company),
      valueOfDebt: calc.calculateValueOfDebt(company),
      valueOfPreferred: calc.calculateValueOfPreferred(company),
      unleveredBeta: calc.calculateUnleveredBeta(company),
      erp: calc.calculateErp(company),
      syntheticRating: calc.calculateSyntheticRating(company),
    },
  };
};
