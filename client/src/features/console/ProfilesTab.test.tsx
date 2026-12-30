// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n';
import { WiredApiError } from '@/lib/wired/client';
import type { EntityProfile } from '@/lib/wired/types';
import { ProfilesTab } from './ProfilesTab';

const client = vi.hoisted(() => ({
  hasReadKey: true,
  hasWriteKey: true,
  findUserProfile: vi.fn(),
  deleteUserProfile: vi.fn(),
}));

vi.mock('./ConsoleContext', () => ({
  useConsole: () => ({ workspace: { id: 'workspace' }, client }),
}));

const profile: EntityProfile = {
  variables: {
    points: {
      value: '700',
      creation_time: '2026-10-13T15:47:52.707Z',
      update_time: '2026-10-13T15:51:09.469Z',
    },
  },
  target: { id: 44, name: 'frank' },
};

async function openProfileAndDelete() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfilesTab />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Habbo name'), { target: { value: 'frank' } });
  fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Delete profile' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
}

describe('ProfilesTab', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('en');
  });
  afterEach(cleanup);

  it('stops showing a profile once it is deleted', async () => {
    client.findUserProfile
      .mockResolvedValueOnce(profile)
      .mockRejectedValue(new WiredApiError(404, 'wired.variables.entity_not_found'));
    client.deleteUserProfile.mockResolvedValue(undefined);

    await openProfileAndDelete();

    expect(await screen.findByText('Nothing is stored for this entity.')).toBeTruthy();
    expect(screen.queryByText('frank')).toBeNull();
    expect(screen.queryByText('points')).toBeNull();
    expect(client.deleteUserProfile).toHaveBeenCalledWith('users', '44');
  });

  it('keeps the profile and explains why when deleting fails', async () => {
    client.findUserProfile.mockResolvedValue(profile);
    client.deleteUserProfile.mockRejectedValue(
      new WiredApiError(429, 'wired.variables.too_many_requests'),
    );

    await openProfileAndDelete();

    expect(await screen.findByText(/rate limit was reached/)).toBeTruthy();
    expect(screen.getByText('frank')).toBeTruthy();
    expect(client.findUserProfile).toHaveBeenCalledTimes(1);
  });
});
