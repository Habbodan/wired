// @vitest-environment jsdom
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { emptyWorkspaceState } from '@shared/wired';
import { sessionQueryKey } from '@/features/auth/session';
import { localRepository } from '@/features/workspaces/repository';
import { ConsoleProvider, useConsole } from './ConsoleContext';

const id = '7f0c1a52-3c0b-4f7e-9a55-0d6a3a1f2b11';

function PinButton() {
  const { togglePin } = useConsole();
  return (
    <button type="button" onClick={() => togglePin({ scope: 'global', variable: 'jackpot' })}>
      Pin
    </button>
  );
}

async function openConsole() {
  const workspace = await localRepository.save(id, {
    name: 'Test room',
    hotel: 'tr',
    roomId: 123,
    readKey: null,
    writeKey: null,
    state: emptyWorkspaceState(),
  });
  const queryClient = new QueryClient();
  queryClient.setQueryData(sessionQueryKey, null);
  const save = vi.spyOn(localRepository, 'save');
  const view = render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ConsoleProvider workspace={workspace}>
          <PinButton />
        </ConsoleProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
  return { save, leave: view.unmount };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const savedPins = async () =>
  (await localRepository.get(id))?.state.pins.map((pin) => pin.variable);

describe('ConsoleProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('saves a change that is still waiting when the console closes', async () => {
    const { save, leave } = await openConsole();

    fireEvent.click(screen.getByRole('button', { name: 'Pin' }));
    leave();
    await wait(5000);

    expect(await savedPins()).toEqual(['jackpot']);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('does not save again on close when the change was already saved', async () => {
    const { save, leave } = await openConsole();

    fireEvent.click(screen.getByRole('button', { name: 'Pin' }));
    await wait(5000);
    expect(await savedPins()).toEqual(['jackpot']);
    leave();
    await wait(5000);

    expect(save).toHaveBeenCalledTimes(1);
  });

  it('does not save when nothing changed', async () => {
    const { save, leave } = await openConsole();

    leave();
    await wait(5000);

    expect(save).not.toHaveBeenCalled();
  });
});
