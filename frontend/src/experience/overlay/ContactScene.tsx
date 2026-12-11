import { useState } from 'react';
import { ArrowUpRight, Send } from 'lucide-react';
import { toast } from 'sonner';

import { sendContactForm, ApiError } from '@/shared/api/client';
import { useI18n } from '@/shared/lib/i18n';

import { Reveal, SceneSection } from './SceneSection';

const GITHUB = 'https://github.com/rufae';
const LINKEDIN = 'https://www.linkedin.com/in/rafael-casta%C3%B1o-blanca/';

/** Escena 5 · Contacto: formulario mínimo + enlaces; los puntos convergen (3D). */
export function ContactScene() {
  const { t } = useI18n();
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: event.target.value }));

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (form.name.trim().length < 1 || form.name.length > 100) {
      toast.error(t.contact.validationName);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      toast.error(t.contact.validationEmail);
      return;
    }
    if (form.message.trim().length < 1 || form.message.length > 2000) {
      toast.error(t.contact.validationMessage);
      return;
    }
    setSending(true);
    try {
      await sendContactForm(form);
      toast.success(t.contact.sent);
      setForm({ name: '', email: '', message: '' });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'rate_limited') {
        toast.error(t.contact.rateLimited.replace('{seconds}', String(error.retryAfter ?? 0)));
      } else if (error instanceof ApiError && error.code === 'daily_budget_exhausted') {
        toast.error(t.contact.dailyBudget);
      } else {
        toast.error(t.contact.error);
      }
    } finally {
      setSending(false);
    }
  };

  const input =
    'w-full rounded-md border border-border bg-input-background px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/50';

  return (
    <SceneSection id="scene-5">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">05</p>
            <h2 className="t-h2 font-bold text-foreground">
              {t.journey.scene5.title}
            </h2>
            <p className="mt-4 max-w-[62ch] t-body text-muted-foreground">
              {t.journey.scene5.lead}
            </p>
          </Reveal>

          {/* Escena casi vacía: mucho aire entre tres bloques tranquilos. */}
          <div className="mt-16 grid grid-cols-1 gap-16 lg:grid-cols-2">
            <Reveal order={1}>
              <form onSubmit={onSubmit} className="max-w-md space-y-6">
              <div>
                <label htmlFor="c-name" className="mono-label mb-1.5 block text-muted-foreground">
                  {t.contact.name}
                </label>
                <input
                  id="c-name"
                  className={input}
                  value={form.name}
                  onChange={set('name')}
                  autoComplete="name"
                  required
                  maxLength={100}
                />
              </div>
              <div>
                <label htmlFor="c-email" className="mono-label mb-1.5 block text-muted-foreground">
                  {t.contact.email}
                </label>
                <input
                  id="c-email"
                  type="email"
                  className={input}
                  value={form.email}
                  onChange={set('email')}
                  autoComplete="email"
                  required
                />
              </div>
              <div>
                <label htmlFor="c-msg" className="mono-label mb-1.5 block text-muted-foreground">
                  {t.contact.message}
                </label>
                <textarea
                  id="c-msg"
                  rows={5}
                  className={input}
                  value={form.message}
                  onChange={set('message')}
                  required
                  maxLength={2000}
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-accent-strong px-6 font-mono text-sm text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sending ? t.contact.sending : t.contact.send}
              </button>
              </form>
            </Reveal>

            <Reveal order={2}>
              <div className="space-y-6">
              <p className="mono-label text-accent-strong">{t.contact.linksTitle}</p>
              <div className="flex flex-col gap-3">
                {[
                  { label: 'GitHub', href: GITHUB },
                  { label: 'LinkedIn', href: LINKEDIN },
                ].map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex min-h-11 items-center gap-2 font-mono text-sm text-foreground transition-colors hover:text-accent-strong"
                  >
                    {link.label}
                    <ArrowUpRight className="h-4 w-4 text-accent-strong transition-transform group-hover:translate-x-0.5" />
                  </a>
                ))}
              </div>
              <p className="max-w-[40ch] font-mono text-xs leading-relaxed text-muted-foreground">
                {t.contact.availabilityText}
              </p>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </SceneSection>
  );
}
