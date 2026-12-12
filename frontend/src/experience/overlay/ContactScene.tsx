import { useState } from 'react';
import { ArrowUpRight, Copy, Send } from 'lucide-react';
import { toast } from 'sonner';

import { pulseQuery } from '@/experience/query-pulse';
import { sendContactForm, ApiError } from '@/shared/api/client';
import { useI18n } from '@/shared/lib/i18n';

import { PrivacyPanel } from './PrivacyPanel';
import { Reveal, SceneSection } from './SceneSection';

const GITHUB = 'https://github.com/rufae';
const LINKEDIN = 'https://www.linkedin.com/in/rafael-casta%C3%B1o-blanca/';

type FieldKey = 'name' | 'email' | 'message';
type FormStatus = 'sent' | 'rate' | 'daily' | 'error' | null;

/**
 * Escena 5 · Contacto: formulario mínimo + enlaces; los puntos convergen (3D).
 *
 * Privacidad a la vista: nota bajo el botón que abre el panel con la política
 * existente (t.privacy). Los errores son inline con aria-invalid/role=alert
 * (además del toast) y los estados de envío se leen en un role=status. La
 * dirección de email se ensambla en cliente: el HTML prerenderizado no la
 * contiene en texto plano (solo el botón "Copiar email").
 */
export function ContactScene() {
  const { t } = useI18n();
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [status, setStatus] = useState<FormStatus>(null);
  const [statusSeconds, setStatusSeconds] = useState(0);
  const [privacy, setPrivacy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  // El email solo se pinta tras montar: el prerender no lo incluye en el HTML.
  useState(() => {
    if (typeof window !== 'undefined') queueMicrotask(() => setMounted(true));
    return undefined;
  });

  const set = (key: FieldKey) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: event.target.value }));

  const validate = (): Partial<Record<FieldKey, string>> => {
    const next: Partial<Record<FieldKey, string>> = {};
    if (form.name.trim().length < 1 || form.name.length > 100) next.name = t.contact.validationName;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = t.contact.validationEmail;
    if (form.message.trim().length < 1 || form.message.length > 2000) next.message = t.contact.validationMessage;
    return next;
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) {
      const first = next.name ?? next.email ?? next.message;
      toast.error(first ?? '');
      return;
    }
    setStatus(null);
    setSending(true);
    try {
      await sendContactForm(form);
      setStatus('sent');
      // Cierre narrativo: la consulta termina su recorrido con el pulso de
      // "Respuesta" (en modo estático no hay consulta animada: solo el toast).
      pulseQuery();
      toast.success(t.contact.sent);
      setForm({ name: '', email: '', message: '' });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'rate_limited') {
        setStatus('rate');
        setStatusSeconds(error.retryAfter ?? 0);
        toast.error(t.contact.rateLimited.replace('{seconds}', String(error.retryAfter ?? 0)));
      } else if (error instanceof ApiError && error.code === 'daily_budget_exhausted') {
        setStatus('daily');
        toast.error(t.contact.dailyBudget);
      } else {
        setStatus('error');
        toast.error(t.contact.error);
      }
    } finally {
      setSending(false);
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(t.contact.emailAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t.contact.error);
    }
  };

  const input =
    'w-full rounded-md border border-muted-foreground/80 bg-input-background px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/50';
  /** Campo inválido: borde rojo (además del mensaje con role=alert). */
  const inputFor = (invalid: boolean) =>
    invalid
      ? `${input} border-danger focus:border-danger focus:ring-danger/50`
      : input;

  const statusText: Record<Exclude<FormStatus, null>, string> = {
    sent: t.contact.sent,
    rate: t.contact.rateLimited.replace('{seconds}', String(statusSeconds)),
    daily: t.contact.dailyBudget,
    error: t.contact.error,
  };

  const errorId = (key: FieldKey) => `c-${key}-err`;

  return (
    <SceneSection id="scene-5" className="flex min-h-[110vh] items-start pb-28 pt-32 md:items-center md:pb-0 md:pt-0">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">05</p>
            <h2 className="t-h2 font-bold text-foreground">{t.journey.scene5.title}</h2>
            <p className="mt-4 max-w-[62ch] t-body text-muted-foreground">{t.journey.scene5.lead}</p>
          </Reveal>

          {/* Escena casi vacía: mucho aire entre tres bloques tranquilos. */}
          <div className="mt-6 grid grid-cols-1 gap-6 sm:mt-16 sm:gap-16 lg:grid-cols-2">
            <Reveal order={1}>
              <form
                onSubmit={onSubmit}
                noValidate
                aria-busy={sending}
                className="max-w-md space-y-4 sm:space-y-6"
              >
                <div>
                  <label htmlFor="c-name" className="mono-label mb-1.5 block text-muted-foreground">
                    {t.contact.name}
                  </label>
                  <input
                    id="c-name"
                    className={inputFor(errors.name !== undefined)}
                    value={form.name}
                    onChange={set('name')}
                    autoComplete="name"
                    required
                    maxLength={100}
                    aria-invalid={errors.name !== undefined}
                    aria-describedby={errors.name !== undefined ? errorId('name') : undefined}
                  />
                  {errors.name !== undefined && (
                    <p id={errorId('name')} role="alert" className="mt-1.5 text-sm text-danger">
                      {errors.name}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="c-email" className="mono-label mb-1.5 block text-muted-foreground">
                    {t.contact.email}
                  </label>
                  <input
                    id="c-email"
                    type="email"
                    className={inputFor(errors.email !== undefined)}
                    value={form.email}
                    onChange={set('email')}
                    autoComplete="email"
                    required
                    aria-invalid={errors.email !== undefined}
                    aria-describedby={errors.email !== undefined ? errorId('email') : undefined}
                  />
                  {errors.email !== undefined && (
                    <p id={errorId('email')} role="alert" className="mt-1.5 text-sm text-danger">
                      {errors.email}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="c-msg" className="mono-label mb-1.5 block text-muted-foreground">
                    {t.contact.message}
                  </label>
                  <textarea
                    id="c-msg"
                    rows={3}
                    className={inputFor(errors.message !== undefined)}
                    value={form.message}
                    onChange={set('message')}
                    required
                    maxLength={2000}
                    aria-invalid={errors.message !== undefined}
                    aria-describedby={errors.message !== undefined ? errorId('message') : undefined}
                  />
                  {errors.message !== undefined && (
                    <p id={errorId('message')} role="alert" className="mt-1.5 text-sm text-danger">
                      {errors.message}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-accent-strong px-6 font-mono text-sm text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {sending ? t.contact.sending : t.contact.send}
                </button>

                {/* Estados del envío (enviado / límite de tasa / límite diario /
                    error): se leen con role=status, además del toast. */}
                {status !== null && (
                  <p
                    role="status"
                    className={`text-sm ${status === 'sent' ? 'text-success' : 'text-danger'}`}
                  >
                    {statusText[status]}
                  </p>
                )}

                {/* Privacidad a la vista: nota + panel con la política. */}
                <p className="t-body-sm text-muted-foreground">
                  {t.contact.privacyNote} ·{' '}
                  <button
                    type="button"
                    onClick={() => setPrivacy(true)}
                    className="min-h-11 align-middle text-accent-strong underline underline-offset-2 hover:text-foreground"
                  >
                    {t.contact.moreInfo}
                  </button>
                </p>
              </form>
            </Reveal>

            <Reveal order={2}>
              <div className="space-y-4 sm:space-y-6">
                <p className="mono-label text-accent-strong">{t.contact.linksTitle}</p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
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

                  {/* Email: se ensambla en cliente (nunca en el HTML) y se
                      copia con un botón; no es texto plano rastreable. */}
                  <div className="flex flex-wrap items-center gap-3">
                    <span data-contact-email="" className="font-mono text-sm text-foreground">
                      {mounted ? t.contact.emailAddress : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyEmail()}
                      aria-label={t.contact.copyEmail}
                      className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 font-mono text-xs text-muted-foreground transition-colors hover:border-accent/50 hover:text-foreground"
                    >
                      <Copy className="h-4 w-4" />
                      {copied ? t.contact.copied : t.contact.copyEmail}
                    </button>
                  </div>
                </div>
                <p className="max-w-[40ch] t-body-sm text-muted-foreground">
                  {t.contact.availabilityText}
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </div>

      <PrivacyPanel open={privacy} onClose={() => setPrivacy(false)} />
    </SceneSection>
  );
}
