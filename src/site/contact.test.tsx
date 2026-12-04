import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContactForm } from './contact';
import { ME } from './data/content';

const realLocation = window.location;
let went = '';

beforeEach(() => {
  went = '';
  // jsdom cannot navigate; record where the form tries to send the visitor instead
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      get href() { return went; },
      set href(v: string) { went = v; },
    },
  });
});
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation });
  vi.unstubAllGlobals();
});

async function fillAndSend(message = 'I need a voice agent for my clinic.') {
  const user = userEvent.setup();
  render(<ContactForm />);
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  await user.type(screen.getByLabelText('Your email, so I can reply'), 'asha@example.com');
  if (message) await user.type(screen.getByLabelText('What do you want built?'), message);
  await user.click(screen.getByRole('button', { name: 'Send message' }));
}

describe('contact form', () => {
  it('posts the same shape the API expects and confirms when it is sent', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    await fillAndSend();
    await waitFor(() => expect(screen.getByText('Sent.')).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith('/api/contact', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json' } }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ name: 'Asha', email: 'asha@example.com', message: 'I need a voice agent for my clinic.' });
    expect(screen.getByRole('button', { name: 'Write another' })).toBeInTheDocument();
    expect(went).toBe('');
  });

  it('falls back to a mail draft when the API answers 503', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await fillAndSend();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('your email app is opening'));
    expect(went.startsWith(`mailto:${ME.email}?subject=`)).toBe(true);
    expect(decodeURIComponent(went)).toContain('I need a voice agent for my clinic.');
    expect(screen.getByRole('link', { name: 'open the draft yourself' })).toHaveAttribute('href', went);
  });

  it('says what to do when the request never reaches the server, and keeps the message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await fillAndSend();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('did not reach the server'));
    expect(screen.getByLabelText('What do you want built?')).toHaveValue('I need a voice agent for my clinic.');
    expect(screen.getByRole('link', { name: 'send it from your email app' }).getAttribute('href')).toMatch(/^mailto:/);
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
    expect(went).toBe('');
  });

  it('asks for a message before sending anything', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await fillAndSend('');
    expect(screen.getByText('Write a line or two about what you need, then send.')).toBeInTheDocument();
    expect(screen.getByLabelText('What do you want built?')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
