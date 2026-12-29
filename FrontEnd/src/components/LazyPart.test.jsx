import { lazy } from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';

import LazyPart from './LazyPart';

describe('LazyPart', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('shows the part once it has downloaded', async () => {
    const Part = lazy(() => Promise.resolve({ default: () => <p>chart</p> }));

    render(
      <LazyPart name="charts">
        <Part />
      </LazyPart>
    );

    expect(await screen.findByText('chart')).toBeDefined();
  });

  test('shows a message when the download fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Part = lazy(() => Promise.reject(new Error('offline')));

    render(
      <>
        <p>rest of the page</p>
        <LazyPart name="charts">
          <Part />
        </LazyPart>
      </>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't show the charts. Reload the page to try again."
    );
    expect(screen.getByText('rest of the page')).toBeDefined();
  });
});
