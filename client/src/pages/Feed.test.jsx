import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Feed from './Feed.jsx';

vi.mock('../api/endpoints.js', () => ({
  problemApi: { today: vi.fn(), answer: vi.fn(), claimLeetcode: vi.fn() },
}));
const updateUser = vi.fn();
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ updateUser }) }));
const { problemApi } = await import('../api/endpoints.js');

const problem = {
  id: 'p1',
  topic: 'stack',
  difficulty: 'easy',
  question: 'Valid Parentheses: which data structure solves it in O(n)?',
  code: null,
  options: ['Queue', 'Stack', 'Heap', 'Hash set'],
  leetcodeUrl: 'https://leetcode.com/problems/valid-parentheses/',
};
const reward = { xp: 20, hunger: 40, mood: 25, health: 10 };
const bonus = { xp: 10, hunger: 15, mood: 15, health: 5 };
const pet = { name: 'Biscuit' };

const renderFeed = () =>
  render(
    <MemoryRouter>
      <Feed />
    </MemoryRouter>,
  );

beforeEach(() => {
  problemApi.today.mockResolvedValue({ problem, result: null, leetcode: { claimed: false, reward: bonus } });
});

describe('daily DSA quiz', () => {
  it('only allows locking in once an answer is picked', async () => {
    renderFeed();
    const lockIn = await screen.findByRole('button', { name: 'Lock in answer' });
    expect(lockIn).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: /Stack$/ }));
    expect(lockIn).toBeEnabled();
  });

  it('shows the result, explanation, evolution and LeetCode bonus after answering', async () => {
    problemApi.answer.mockResolvedValue({
      problem,
      result: { answerIndex: 1, correct: true, correctIndex: 1, explanation: 'Push opens, pop on close.', reward },
      leetcode: { claimed: false, reward: bonus },
      evolution: { from: 'egg', to: 'baby', form: null },
      pet,
      user: { currentStreak: 1 },
    });
    renderFeed();
    await userEvent.click(await screen.findByRole('radio', { name: /Stack$/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Lock in answer' }));

    expect(problemApi.answer).toHaveBeenCalledWith('p1', 1);
    expect(await screen.findByText('Correct! Yum!')).toBeInTheDocument();
    expect(screen.getByText('Push opens, pop on close.')).toBeInTheDocument();
    expect(screen.getByText(/Biscuit evolved into a baby!/)).toBeInTheDocument();
    expect(updateUser).toHaveBeenCalledWith({ currentStreak: 1 });
    expect(screen.getByRole('link', { name: /Open on LeetCode/ })).toHaveAttribute('href', problem.leetcodeUrl);
    expect(screen.getByRole('button', { name: 'I solved it on LeetCode' })).toBeInTheDocument();
  });

  it('comes back to an already-answered question in its finished state', async () => {
    problemApi.today.mockResolvedValue({
      problem,
      result: { answerIndex: 0, correct: false, correctIndex: 1, explanation: 'Stacks match brackets.', reward },
      leetcode: { claimed: true, reward: bonus },
    });
    renderFeed();

    expect(await screen.findByText('Not quite...')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lock in answer' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Choose an answer' })).toBeDisabled();
    expect(screen.getByText(/LeetCode bonus claimed/)).toBeInTheDocument();
  });

  it('shows server errors instead of failing silently', async () => {
    problemApi.answer.mockRejectedValue({ response: { data: { error: { message: "You've already answered today's problem." } } } });
    renderFeed();
    await userEvent.click(await screen.findByRole('radio', { name: /Queue$/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Lock in answer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("already answered today's problem");
  });
});

describe('daily goal of several questions', () => {
  const second = { ...problem, id: 'p2', question: 'Daily Temperatures: which structure?', options: ['Monotonic stack', 'Heap', 'Queue', 'Set'] };

  it('shows progress and the weekly theme, then moves on to the next question', async () => {
    const theme = { id: 'stacks-queues', label: 'Stacks & Queues' };
    problemApi.today
      .mockResolvedValueOnce({ problem, result: null, leetcode: null, goal: 2, answered: 0, theme })
      .mockResolvedValueOnce({ problem: second, result: null, leetcode: null, goal: 2, answered: 1, theme });
    problemApi.answer.mockResolvedValue({
      problem,
      result: { answerIndex: 1, correct: true, correctIndex: 1, explanation: 'Stacks match brackets.', reward },
      leetcode: null,
      goal: 2,
      answered: 1,
      pet,
      user: { currentStreak: 1 },
    });
    renderFeed();

    expect(await screen.findByText(/Question 1 of 2/)).toHaveTextContent('This week: Stacks & Queues');
    await userEvent.click(screen.getByRole('radio', { name: /Stack$/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Lock in answer' }));

    expect(await screen.findByText(/1 more to reach today's goal of 2/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Next question/ }));

    expect(await screen.findByText('Daily Temperatures: which structure?')).toBeInTheDocument();
    expect(screen.getByText(/Question 2 of 2/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lock in answer' })).toBeDisabled(); // fresh question, nothing picked
  });

  it('celebrates when the daily goal is done', async () => {
    problemApi.today.mockResolvedValue({
      problem: second,
      result: { answerIndex: 0, correct: true, correctIndex: 0, explanation: 'Pop colder days.', reward },
      leetcode: null,
      goal: 2,
      answered: 2,
      theme: null,
    });
    renderFeed();
    expect(await screen.findByText(/Daily goal done: 2 of 2!/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Next question/ })).not.toBeInTheDocument();
  });
});
