import { screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  renderWithProvider,
  testDigitalOnlyInput,
} from '../utils/testUtils.jsx';
import FinancialsPanel from './FinancialsPanel';

import { update, updateAll, updateTicker } from '../reducers/companyReducer';

describe('FinancialsPanel', async () => {
  let store;
  beforeEach(() => {
    const result = renderWithProvider(<FinancialsPanel />);

    store = result.store;
  });

  test('component renders', () => {
    const element = screen.getByText('Interest Expense');

    expect(element).toBeDefined();
  });

  describe('Verify input for simple row', () => {
    const input = () => {
      // average maturity of debt
      return screen.getAllByRole('textbox')[10];
    };

    testDigitalOnlyInput({
      providedInput: input,
      prefix: '',
      suffix: ' years',
    });
  });

  describe('Verify input for object row (Q10)', () => {
    const input = () => {
      // Equity most recent quarter
      return screen.getAllByRole('textbox')[7];
    };

    testDigitalOnlyInput({
      providedInput: input,
      prefix: '$',
      suffix: 'MM',
    });
  });

  describe('Verify input for object row (K10)', () => {
    const input = () => {
      // Equity yearly
      return screen.getAllByRole('textbox')[8];
    };

    testDigitalOnlyInput({
      providedInput: input,
      prefix: '$',
      suffix: 'MM',
    });
  });

  describe('Verify search links', () => {
    test('Link appears when ticker and name is present', async () => {
      const linkBeforeYahoo = screen.queryByText(/Yahoo Finance Search/);

      const linkBeforeEdgar = screen.queryByText(/EDGAR Filings Search/);

      expect(linkBeforeYahoo).toBeNull();
      expect(linkBeforeEdgar).toBeNull();

      act(() => {
        store.dispatch(
          update({
            key: 'ticker',
            value: 'GOOGL',
          })
        );
      });

      const linkAfterYahoo = await screen.findByText(/Yahoo Finance Search/);

      expect(linkAfterYahoo).toBeDefined();

      act(() => {
        store.dispatch(
          update({
            key: 'name',
            value: 'Alphabet',
          })
        );
      });

      const linkAfterEdgar = await screen.findByText(/EDGAR Filings Search/);

      expect(linkAfterEdgar).toBeDefined();
    });
  });
});

describe('Estimated EBIT label', () => {
  const load = () => {
    const { store } = renderWithProvider(<FinancialsPanel />);
    act(() => {
      store.dispatch(
        updateTicker({
          ebit: { Q10: 10, K10: 8 },
          ebitEstimated: { Q10: true, K10: false },
        })
      );
    });
    return store;
  };

  test('marks only the estimated value', () => {
    load();

    expect(screen.getAllByText('Estimated')).toHaveLength(1);
  });

  test('goes away when the user edits the value', async () => {
    const user = userEvent.setup();
    load();

    await user.type(screen.getByDisplayValue('$10MM'), '{Backspace}5', {
      initialSelectionStart: 3,
      initialSelectionEnd: 3,
    });

    expect(screen.queryByText('Estimated')).toBeNull();
  });

  test('is absent for a valuation saved without the flag', () => {
    const store = load();
    const { ebitEstimated: _, ...saved } = store.getState().company;

    act(() => {
      store.dispatch(updateAll(saved));
    });

    expect(screen.queryByText('Estimated')).toBeNull();
  });
});
