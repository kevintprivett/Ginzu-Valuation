import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

import { renderWithProvider } from '../utils/testUtils.jsx';
import CompanyInfoPanel from './CompanyInfoPanel';

vi.mock('../utils/ticker.json', () => {
  throw new Error('offline');
});

describe('Ticker list download failure', () => {
  test('shows a message and keeps the form', async () => {
    const user = userEvent.setup();
    renderWithProvider(<CompanyInfoPanel />);

    await user.type(screen.getAllByRole('textbox')[0], 'AAPL');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load the ticker list. Reload the page to try again."
    );
    expect(screen.getByText(/Date of Valuation/)).toBeDefined();
  });
});
