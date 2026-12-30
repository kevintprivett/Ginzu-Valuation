import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';

import ProjectionChart from './ProjectionChart';
import { noGrowth } from '../utils/__fixtures__/workedExample';

// jsdom can't draw the chart, so show what it was given to plot
vi.mock('recharts', () => ({
  LineChart: ({ data }) => (
    <div data-testid="plot">{JSON.stringify(data.map(({ y }) => y))}</div>
  ),
  Line: () => null,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Legend: () => null,
  Label: () => null,
  ReferenceLine: () => null,
}));

describe('ProjectionChart', () => {
  test('plots the return on capital for each year', () => {
    render(<ProjectionChart company={noGrowth} label="Return on Capital" />);

    const plotted = JSON.parse(screen.getByTestId('plot').textContent);

    // 150 after tax on 800 equity + 300 debt - 100 cash = 15%
    expect(plotted).toHaveLength(11);
    plotted.forEach((roic) => expect(roic).toBeCloseTo(15, 6));
  });
});
