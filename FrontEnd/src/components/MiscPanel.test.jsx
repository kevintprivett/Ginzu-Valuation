import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProvider } from '../utils/testUtils.jsx';
import MiscPanel from './MiscPanel';
import { update } from '../reducers/companyReducer';

describe('MiscPanel', async () => {
  beforeEach(() => {
    renderWithProvider(<MiscPanel />);
  });

  test('component renders', () => {
    const element = screen.getByText('Are There R&D Expenses?');

    expect(element).toBeDefined();
  });

  describe('Verify misc options selections', () => {
    test('Verify options option', async () => {
      const user = userEvent.setup();

      const radio = screen.getAllByRole('radio')[0];

      await user.click(radio);

      const newComponent = screen.getByText('Average Maturity');

      expect(newComponent).toBeDefined();
    });

    test('Verify R&D option', async () => {
      const user = userEvent.setup();

      const radio = screen.getAllByRole('radio')[2];

      await user.click(radio);

      const newComponent = screen.getByText('Current Year Expenses');

      expect(newComponent).toBeDefined();
    });
  });
});

describe('MiscPanel with saved Yes/No values', () => {
  const load = (values) => {
    const view = renderWithProvider(<MiscPanel />);
    act(() => {
      for (const [key, value] of Object.entries(values)) {
        view.store.dispatch(update({ key, value }));
      }
    });
  };

  test('a saved "No" loads with No selected and the inputs hidden', () => {
    load({ hasOptions: 'No', hasRdExpenses: 'No' });

    expect(screen.getAllByRole('radio', { name: 'No' })[0]).toBeChecked();
    expect(screen.getAllByRole('radio', { name: 'No' })[1]).toBeChecked();
    expect(screen.queryByText('Average Maturity')).toBeNull();
    expect(screen.queryByText('Current Year Expenses')).toBeNull();
  });

  test('a boolean true shows as Yes, matching the calculations', () => {
    load({ hasOptions: true, hasRdExpenses: true });

    expect(screen.getAllByRole('radio', { name: 'Yes' })[0]).toBeChecked();
    expect(screen.getAllByRole('radio', { name: 'Yes' })[1]).toBeChecked();
    expect(screen.getByText('Average Maturity')).toBeDefined();
    expect(screen.getByText('Current Year Expenses')).toBeDefined();
  });
});
