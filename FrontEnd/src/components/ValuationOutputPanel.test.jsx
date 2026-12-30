import { act, screen } from '@testing-library/react';

import { renderWithProvider } from '../utils/testUtils.jsx';
import ValuationOutputPanel from './ValuationOutputPanel';
import { updateAll } from '../reducers/companyReducer';
import { noGrowth } from '../utils/__fixtures__/workedExample';

describe('ValuationOutputPanel', async () => {
  let store;

  beforeEach(() => {
    ({ store } = renderWithProvider(<ValuationOutputPanel />));
  });

  test('component renders', () => {
    const element = screen.getByText('Terminal Value');

    expect(element).toBeDefined();
  });

  test('shows the value per share of the company', () => {
    act(() => {
      store.dispatch(updateAll(noGrowth));
    });

    // worked out in valueCompany.test.js
    expect(screen.getByText('Value per Share = $12.7')).toBeDefined();
  });
});
