import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  renderWithProvider,
  testDigitalOnlyInput,
} from '../utils/testUtils.jsx';
import CompanyInfoPanel from './CompanyInfoPanel';
import { update } from '../reducers/companyReducer';

describe('CompanyInfoPanel', async () => {
  beforeEach(async () => {
    renderWithProvider(<CompanyInfoPanel />);
  });

  test('component renders', () => {
    const element = screen.getByText(/Date of Valuation/);

    expect(element).toBeDefined();
  });

  describe('Verify digital only input', () => {
    const input = () => {
      return screen.getAllByRole('textbox')[2];
    };

    testDigitalOnlyInput({
      providedInput: input,
      prefix: '$',
    });
  });

  describe('Verify industry select box', () => {
    test('Can select another industry', async () => {
      const user = userEvent.setup();

      const dropDown = screen.getByText(/Choose an Industry/);

      await user.click(dropDown);

      const select = screen.getByText(/Auto Parts/);

      expect(select).toBeDefined();

      await user.click(select);

      const newDropDown = screen.getByText(/Auto Parts/);

      expect(newDropDown).toBeDefined();
    });
  });

  describe('Verify search link', () => {
    test('Link appears when ticker is present', async () => {
      const user = userEvent.setup();

      const linkBefore = screen.queryByText(/Search/);

      expect(linkBefore).toBeNull();

      const ticker = screen.getAllByRole('textbox')[0];

      await user.clear(ticker);
      await user.type(ticker, 'AAPL');

      const linkAfter = screen.getByText(/Search/);

      expect(linkAfter).toBeDefined();
    });
  });

  describe('Verify ticker search', () => {
    test('offers company data for a ticker in the list', async () => {
      const user = userEvent.setup();
      const ticker = screen.getAllByRole('textbox')[0];

      await user.clear(ticker);
      await user.type(ticker, 'AAPL');

      expect(await screen.findByText('Get Company Data')).toBeDefined();
    });
  });
});

describe('Date of valuation', () => {
  test('shows the saved date and records a new one', async () => {
    const user = userEvent.setup();
    const { store } = renderWithProvider(<CompanyInfoPanel />);
    act(() => {
      store.dispatch(update({ key: 'valuationDate', value: '2025-03-14' }));
    });

    const [month] = screen.getAllByRole('spinbutton');
    expect(month).toHaveTextContent('03');

    await user.click(month);
    await user.keyboard('11202024');

    expect(store.getState().company.valuationDate).toBe('2024-11-20');
  });
});
