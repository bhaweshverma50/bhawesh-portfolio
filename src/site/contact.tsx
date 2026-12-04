import { useId, useRef, useState, type FormEvent } from 'react';
import { ME } from './data/content';
import { Colophon, Reach, Shell, Word, titled } from './bits';

type Phase = 'idle' | 'sending' | 'sent' | 'draft' | 'error';
interface Errors { email?: string; message?: string }

const draftFor = (name: string, email: string, msg: string) => {
  const subject = encodeURIComponent('Portfolio enquiry' + (name ? ' from ' + name : ''));
  const sig = [name, email].filter(Boolean).join(' | ');
  const body = encodeURIComponent(msg + (sig ? '\n\n' + sig : ''));
  return `mailto:${ME.email}?subject=${subject}&body=${body}`;
};

/** Sends through /api/contact. If the API answers but cannot deliver (it
    returns 503 without a mail key), the message opens as a draft in the
    visitor's own mail app, so it is never silently lost. If the request
    cannot be made at all, the form keeps what was typed and says what to do. */
export function ContactForm() {
  const id = useId();
  const [phase, setPhase] = useState<Phase>('idle');
  const [errors, setErrors] = useState<Errors>({});
  const [draft, setDraft] = useState('');
  const form = useRef<HTMLFormElement>(null);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    const email = String(fd.get('email') ?? '').trim();
    const msg = String(fd.get('message') ?? '').trim();

    const next: Errors = {};
    if (!msg) next.message = 'Write a line or two about what you need, then send.';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'This address looks incomplete. It needs an @ and a domain, like you@company.com.';
    setErrors(next);
    if (next.message || next.email) {
      form.current?.querySelector<HTMLElement>(next.message ? 'textarea' : 'input[type="email"]')?.focus();
      return;
    }

    const mailto = draftFor(name, email, msg);
    setDraft(mailto);
    setPhase('sending');
    let r: Response;
    try {
      r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message: msg }),
      });
    } catch {
      setPhase('error');
      return;
    }
    if (r.ok) {
      form.current?.reset();
      setPhase('sent');
      return;
    }
    // The API is up but did not take the message: hand it to the visitor's mail app.
    setPhase('draft');
    try {
      window.location.href = mailto;
    } catch {
      /* the link in the status line does the same thing */
    }
  };

  if (phase === 'sent') {
    return (
      <div className="f-form f-form-done" role="status">
        <p className="f-form-big">Sent.</p>
        <p>Thank you. I reply within a day.</p>
        <button type="button" className="f-btn" onClick={() => setPhase('idle')}><Word>Write another</Word></button>
      </div>
    );
  }

  const busy = phase === 'sending';
  return (
    <form className="f-form" ref={form} onSubmit={onSubmit} noValidate aria-busy={busy}>
      <div className="f-field">
        <label htmlFor={`${id}n`}>Your name</label>
        <input id={`${id}n`} name="name" type="text" autoComplete="name" readOnly={busy} />
      </div>
      <div className="f-field">
        <label htmlFor={`${id}e`}>Your email, so I can reply</label>
        <input id={`${id}e`} name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} readOnly={busy} aria-invalid={!!errors.email} aria-describedby={errors.email ? `${id}ee` : undefined} />
        {errors.email && <p className="f-err" id={`${id}ee`}>{errors.email}</p>}
      </div>
      <div className="f-field f-field-wide">
        <label htmlFor={`${id}m`}>What do you want built?</label>
        <textarea id={`${id}m`} name="message" rows={6} readOnly={busy} aria-invalid={!!errors.message} aria-describedby={errors.message ? `${id}me` : undefined} />
        {errors.message && <p className="f-err" id={`${id}me`}>{errors.message}</p>}
      </div>
      <div className="f-form-foot f-field-wide">
        <button type="submit" className="f-btn f-solid" disabled={busy}><Word>{busy ? 'Sending' : 'Send message'}</Word></button>
        <p className="f-status" role="status" aria-live="polite">
          {phase === 'draft' && (
            <>
              The form could not deliver this, so your email app is opening with the message filled in. If nothing opens, <a href={draft}>open the draft yourself</a> or write to {ME.email}.
            </>
          )}
          {phase === 'error' && (
            <>
              That did not reach the server. Check your connection and send again; your message is still here. Or <a href={draft}>send it from your email app</a>.
            </>
          )}
        </p>
      </div>
    </form>
  );
}

export function ContactPage({ narrow }: { narrow: boolean }) {
  return (
    <Shell id="contact" title={titled('Contact')} away={['the form is still open', 'what you typed is kept']} narrow={narrow} plates={[]} tone="ultra">
      <section className="f-page f-contact" data-tone="ultra">
        <div className="f-wrap">
          <h1>Write to me</h1>
          <div className="f-contact-grid">
            <div className="f-contact-say">
              <p className="f-lead">{ME.contactLine}</p>
              <Reach form={false} />
            </div>
            <ContactForm />
          </div>
          <Colophon />
        </div>
      </section>
    </Shell>
  );
}
