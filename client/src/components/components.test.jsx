import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FriendsCard from './FriendsCard.jsx';
import PetSprite from './PetSprite.jsx';
import StatBar from './StatBar.jsx';

vi.mock('../api/endpoints.js', () => ({
  petApi: { invite: vi.fn(), removeKeeper: vi.fn(), leave: vi.fn() },
}));
const { petApi } = await import('../api/endpoints.js');

describe('StatBar', () => {
  const filled = () => screen.getByRole('progressbar').querySelectorAll('.bg-rose, .bg-moss, .bg-sky');

  it('fills one chunky segment per 10 points', () => {
    render(<StatBar label="Hunger" value={43} color="sky" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '43');
    expect(filled()).toHaveLength(5);
  });

  it('turns red and blinks its label when critical', () => {
    render(<StatBar label="Health" value={12} color="moss" />);
    expect(screen.getByText('Health')).toHaveClass('animate-blink');
    expect(screen.getByRole('progressbar').querySelectorAll('.bg-rose')).toHaveLength(2);
  });

  it('shows a hint underneath when given one', () => {
    render(<StatBar label="Hunger" value={80} hint="Hungry in 9h" />);
    expect(screen.getByText('Hungry in 9h')).toBeInTheDocument();
  });
});

describe('PetSprite', () => {
  // jsdom never loads images, so fake the browser deciding which sprite files exist.
  let existing;
  beforeEach(() => {
    existing = new Map();
    vi.stubGlobal(
      'Image',
      class {
        set src(url) {
          const size = existing.get(url);
          setTimeout(() => {
            if (!size) return this.onerror?.();
            this.naturalWidth = size.w;
            this.naturalHeight = size.h;
            return this.onload?.();
          });
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('plays a sheet, reading the frame count from its size', async () => {
    existing.set('/sprites/cat/baby.png', { w: 640, h: 160 });
    render(<PetSprite species="cat" stage="baby" size={160} label="Bitsy" />);
    const sprite = await screen.findByRole('img', { name: 'Bitsy' });
    await vi.waitFor(() => expect(sprite.style.getPropertyValue('--frames')).toBe('4'));
    expect(sprite.style.backgroundImage).toContain('/sprites/cat/baby.png');
    expect(sprite.style.animation).toContain('1s steps(4)'); // one loop per second
  });

  it('plays 8-frame sheets in the same one-second loop, slowed by speed', async () => {
    existing.set('/sprites/owl/baby.png', { w: 1600, h: 200 });
    render(<PetSprite species="owl" stage="baby" size={160} speed={0.5} label="Hoot" />);
    const sprite = await screen.findByRole('img', { name: 'Hoot' });
    await vi.waitFor(() => expect(sprite.style.animation).toContain('2s steps(8)'));
  });

  it('falls back from state art to the plain stage sheet', async () => {
    existing.set('/sprites/cat/teen.png', { w: 320, h: 80 });
    render(<PetSprite species="cat" stage="teen" state="sleeping" size={80} label="Bitsy" />);
    await vi.waitFor(() => expect(screen.getByRole('img', { name: 'Bitsy' }).style.backgroundImage).toContain('cat/teen.png'));
  });

  it('shows a placeholder when there is no art at all', async () => {
    render(<PetSprite species="owl" stage="adult" label="Hoot" />);
    expect(await screen.findByText('no adult art yet')).toBeInTheDocument();
  });
});

describe('FriendsCard', () => {
  const owner = { id: 'o1', name: 'coder-aaaa', role: 'owner', you: true };
  const keeper = { id: 'k1', name: '@friend', role: 'keeper', you: false };

  it('lets the owner invite friends and shows the code and link', async () => {
    petApi.invite.mockResolvedValue({ code: 'ABCD2345', expiresAt: '2026-05-12T10:00:00Z' });
    render(<FriendsCard sharing={{ role: 'owner', members: [owner], maxKeepers: 3 }} petName="Biscuit" onChange={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Invite a friend' }));
    expect(await screen.findByText('ABCD-2345')).toBeInTheDocument();
    expect(screen.getByText(/\/join\/ABCD2345$/)).toBeInTheDocument();
  });

  it('lets the owner remove a keeper after confirming', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    petApi.removeKeeper.mockResolvedValue({});
    const onChange = vi.fn();
    render(<FriendsCard sharing={{ role: 'owner', members: [owner, keeper], maxKeepers: 3 }} petName="Biscuit" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove @friend' }));
    expect(petApi.removeKeeper).toHaveBeenCalledWith('k1');
    expect(onChange).toHaveBeenCalled();
  });

  it('gives keepers a Leave button and no invite or remove controls', () => {
    const sharing = { role: 'keeper', members: [{ ...owner, you: false }, { ...keeper, you: true }], maxKeepers: 3 };
    render(<FriendsCard sharing={sharing} petName="Biscuit" onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Leave Biscuit' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Invite a friend' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('list')).getByText('(you)')).toBeInTheDocument();
  });

  it('hides the invite button when the pet is full', () => {
    const members = [owner, ...['a', 'b', 'c'].map((id) => ({ ...keeper, id, name: id }))];
    render(<FriendsCard sharing={{ role: 'owner', members, maxKeepers: 3 }} petName="Biscuit" onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Invite a friend' })).not.toBeInTheDocument();
  });
});

describe('script injection (attack #11)', () => {
  it('renders a hostile pet name as plain text, never as HTML', async () => {
    const { default: PetStage } = await import('./PetStage.jsx');
    const { MemoryRouter } = await import('react-router-dom');
    const { petMood } = await import('../utils/petMood.js');
    const name = '<img src=x onerror=alert(1)><script>alert(2)</script>';
    const pet = { name, species: 'cat', stage: 'baby', form: null, xp: 40, stageXp: 30, nextStage: { stage: 'teen', xp: 150 } };

    const { container } = render(
      <MemoryRouter>
        <PetStage pet={pet} mood={petMood('happy')} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(container.querySelector('img[src="x"], script')).toBeNull();
  });
});

describe('DailyGoalPicker', () => {
  it('offers 1 to 5 questions a day and reports the choice', async () => {
    const { default: DailyGoalPicker } = await import('./DailyGoalPicker.jsx');
    const onChange = vi.fn();
    render(<DailyGoalPicker value={1} onChange={onChange} />);

    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '1 question per day' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: '3 questions per day' }));
    expect(onChange).toHaveBeenCalledWith(3);
  });
});
