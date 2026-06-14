import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const looksLikeGoogleLink = (url: string) => {
  try {
    return /(^|\.)google\.[a-z.]+$|(^|\.)goo\.gl$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
};

export default function SuggestModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [googleUrl, setGoogleUrl] = useState('');
  const [note, setNote] = useState('');
  const [submitterName, setSubmitterName] = useState('');
  const [submitterContact, setSubmitterContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const reset = () => {
    setGoogleUrl('');
    setNote('');
    setSubmitterName('');
    setSubmitterContact('');
    setError(null);
    setDone(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!looksLikeGoogleLink(googleUrl)) {
      setError('That doesn’t look like a Google Maps link. Open the place in Google Maps, tap Share, and copy the link.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api('/api/suggestions', {
        method: 'POST',
        body: JSON.stringify({
          googleUrl,
          note: note || undefined,
          submitterName: submitterName || undefined,
          submitterContact: submitterContact || undefined,
        }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong — please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-cardHover" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <h2 className="font-display text-xl font-bold text-ink">Suggest a Spot</h2>
          <button onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 rounded-full p-1.5 text-ink-faint hover:bg-ink/5 hover:text-ink">
            ✕
          </button>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-pareve-tint text-2xl text-pareve">✓</span>
            <h3 className="font-display text-lg font-semibold text-ink">Thanks!</h3>
            <p className="max-w-xs text-sm text-ink-light">
              Your suggestion is in. Our admin will review it and, if it checks out, you'll see it on the map soon.
            </p>
            <button onClick={() => { reset(); onClose(); }} className="mt-2 rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-2 space-y-4">
            <p className="text-sm text-ink-light">
              Know a kosher spot we're missing? Open it in Google Maps, hit <span className="font-medium">Share → Copy link</span>, and paste it here.
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-faint">Google Maps link *</label>
              <input
                required
                value={googleUrl}
                onChange={(e) => setGoogleUrl(e.target.value)}
                placeholder="https://maps.app.goo.gl/…"
                className="w-full rounded-xl border border-ink/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-faint">Anything we should know?</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="e.g. Best sushi in Queens, cholov yisroel…"
                className="w-full rounded-xl border border-ink/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={submitterName}
                onChange={(e) => setSubmitterName(e.target.value)}
                placeholder="Your name (optional)"
                className="rounded-xl border border-ink/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30"
              />
              <input
                value={submitterContact}
                onChange={(e) => setSubmitterContact(e.target.value)}
                placeholder="Email/phone (optional)"
                className="rounded-xl border border-ink/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/30"
              />
            </div>
            {error && <p className="rounded-xl bg-meat-tint px-3.5 py-2.5 text-sm text-meat">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-saffron py-2.5 text-sm font-bold text-ink transition hover:bg-saffron-dark hover:text-white disabled:opacity-60"
            >
              {busy ? 'Sending…' : 'Send suggestion'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
