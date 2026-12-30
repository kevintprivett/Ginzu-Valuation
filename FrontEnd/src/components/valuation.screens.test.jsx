// What the user sees of the calculations, for each company. Recorded from the
// code as it was before the math was separated from React
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';

import companyReducer from '../reducers/companyReducer';
import { rfrApi } from '../services/apiService';
import { cases } from '../utils/__fixtures__/companies';
import ValuationOutputPanel from './ValuationOutputPanel';
import FutureProjectionsPanel from './FutureProjectionsPanel';
import CostOfCapitalDetailedOutput from './CostOfCapitalDetailedOutput';
import CostOfCapitalAverage from './CostOfCapitalAverage';
import CostOfDebt from './CostOfDebt';
import CostOfDebtSynthetic from './CostOfDebtSynthetic';
import ProjectionChart from './ProjectionChart';

vi.mock(
  '../utils/marketData',
  async () => await import('../utils/__fixtures__/marketData.frozen.json')
);

vi.mock('./ValuationCharts', () => ({
  default: (props) => (
    <pre data-testid="charts">{JSON.stringify(props, null, 1)}</pre>
  ),
}));

vi.mock('recharts', () => ({
  LineChart: ({ data, children }) => (
    <div>
      {JSON.stringify(data)}
      {children}
    </div>
  ),
  ReferenceLine: ({ y }) => <div>Industry average: {y}</div>,
  Line: () => null,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Legend: () => null,
  Label: () => null,
}));

const show = (ui, company) => {
  const store = configureStore({
    reducer: { company: companyReducer },
    preloadedState: { company },
  });

  return render(<Provider store={store}>{ui}</Provider>);
};

// The text of a panel, with what's typed in its fields
const contents = (container) => ({
  text: container.textContent,
  inputs: [...container.querySelectorAll('input')].map((input) => input.value),
});

const setRate = (rfr) =>
  rfrApi.endpoints.getRfr.useQuery.mockReturnValue({
    data: rfr,
    isLoading: rfr === undefined,
  });

describe.each(cases)('screens for %s', (_name, company, rfr) => {
  beforeEach(() => setRate(rfr));

  test('valuation output', async () => {
    const { container } = show(<ValuationOutputPanel />, company);
    await screen.findByTestId('charts');

    expect(container.textContent).toMatchSnapshot();
  });

  test.each([
    ['future projections', FutureProjectionsPanel],
    ['detailed cost of capital', CostOfCapitalDetailedOutput],
    ['cost of debt', CostOfDebt],
    ['synthetic rating', CostOfDebtSynthetic],
  ])('%s', (_panel, Panel) => {
    const { container } = show(<Panel />, company);

    expect(contents(container)).toMatchSnapshot();
  });

  test('average cost of capital', () => {
    // the panel needs a chosen industry in every row
    if (company.businesses.some((b) => b.business === 'Choose an Industry')) {
      return;
    }

    const { container } = show(<CostOfCapitalAverage />, company);

    expect(contents(container)).toMatchSnapshot();
  });

  test.each([
    'Revenue Growth Rate',
    'Operating Margin',
    'Sales to Capital Ratio',
    'Cost of Capital',
    'Return on Capital',
    'Effective Tax Rate',
  ])('%s chart', (label) => {
    // there's no industry average to draw without an industry
    if (company.industry === 'Choose an Industry') {
      return;
    }

    const { container } = show(
      <ProjectionChart company={company} label={label} />,
      company
    );

    expect(container.textContent).toMatchSnapshot();
  });
});
