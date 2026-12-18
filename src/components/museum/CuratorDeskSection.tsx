'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { PublicMuseumSettings } from '@/lib/museum/types';
import { ArrowPrevIcon } from '@/components/icons/MuseumIcons';

interface CuratorDeskSectionProps {
  settings: PublicMuseumSettings;
  variant: 'overlay' | 'embedded';
  onReturnToTour?: () => void;
}

interface FieldErrors {
  name?: string;
  email?: string;
  projectType?: string;
  message?: string;
}

const PROJECT_TYPES = [
  'Potret Personal atau Editorial',
  'Dokumentasi Acara atau Pameran',
  'Foto Arsitektur dan Ruang',
  'Komersial atau Brand',
  'Kebutuhan Fotografi Lainnya',
];

function normalizeWhatsappHref(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

function normalizeInstagramHref(raw: string): string {
  const clean = raw.replace(/^@/, '').trim();
  return clean ? `https://instagram.com/${clean}` : '';
}

export function CuratorDeskSection({
  settings,
  variant,
  onReturnToTour,
}: CuratorDeskSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [projectType, setProjectType] = useState(PROJECT_TYPES[0]);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [serverError, setServerError] = useState('');

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const whatsappHref = settings.contactWhatsapp
    ? normalizeWhatsappHref(settings.contactWhatsapp)
    : '';
  const instagramHref = settings.contactInstagram
    ? normalizeInstagramHref(settings.contactInstagram)
    : '';

  const hasDirectContact = Boolean(
    settings.contactEmail || whatsappHref || instagramHref,
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const nextErrors: FieldErrors = {};
    if (name.trim().length < 2) {
      nextErrors.name = 'Tuliskan nama lengkap atau perusahaan kamu (minimal 2 karakter).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Masukkan alamat email yang valid, misalnya nama@domain.com.';
    }
    if (projectType.trim().length < 2) {
      nextErrors.projectType = 'Pilih jenis kebutuhan pemotretan.';
    }
    if (message.trim().length < 10) {
      nextErrors.message = 'Ceritakan rencana atau kebutuhan fotomu (minimal 10 karakter).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.message) messageRef.current?.focus();
      return;
    }

    setSubmitState('submitting');
    setServerError('');

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          projectType,
          message: message.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setSubmitState('error');
        setServerError(data.error || 'Pesan belum berhasil dikirim. Silakan coba lagi.');
        return;
      }
      setSubmitState('success');
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      setSubmitState('error');
      setServerError('Koneksi ke server lokal terputus. Periksa server lalu coba kirim ulang.');
    }
  }

  const content = (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {/* Left: Photographer Bio & Direct Contact */}
      <div className="flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 text-xs font-semibold text-[#d4a853]">
            <span className="archival-rule" aria-hidden="true" />
            <span>Akhir Tur Pameran</span>
          </div>
          <h2 className="mt-3 font-display text-[clamp(1.75rem,3.4vw,2.6rem)] leading-tight font-medium text-[#f5f1e8]">
            Meja Kurator &amp; Kolaborasi
          </h2>
          <p className="mt-3 text-base font-medium text-[#d4a853]">
            {settings.photographerName}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#c9c2b5] sm:text-base">
            {settings.photographerBio}
          </p>

          {hasDirectContact && (
            <div className="mt-6 space-y-2 border-t border-[#7b7468]/45 pt-5">
              <p className="text-xs font-semibold tracking-wide text-[#c9c2b5] uppercase">
                Kontak Langsung
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {settings.contactEmail && (
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-4 py-2 text-sm font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853]"
                  >
                    {settings.contactEmail}
                  </a>
                )}
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-4 py-2 text-sm font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853]"
                  >
                    WhatsApp ({settings.contactWhatsapp})
                  </a>
                )}
                {instagramHref && (
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-4 py-2 text-sm font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853]"
                  >
                    Instagram @{settings.contactInstagram.replace(/^@/, '')}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {variant === 'overlay' && onReturnToTour && (
          <div className="mt-8">
            <button
              type="button"
              onClick={onReturnToTour}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#7b7468] bg-[#1e1c19] px-4 py-2.5 text-sm font-medium text-[#f5f1e8] hover:border-[#d4a853] hover:text-[#d4a853]"
            >
              <ArrowPrevIcon className="h-4 w-4" />
              <span>Kembali ke Ruang Pameran</span>
            </button>
          </div>
        )}
      </div>

      {/* Right: Archival Parchment Inquiry Form */}
      <div className="theme-parchment rounded-[2px] border border-[#8c8375] bg-[#f5f1e8] p-6 text-[#181614] sm:p-8">
        <h3 className="font-display text-2xl font-semibold text-[#181614]">
          Tinggalkan Pesan untuk Pemotretan
        </h3>
        <p className="mt-1.5 text-sm text-[#524b42]">
          Pesan ini langsung masuk ke kotak masuk Panel Kurator agar fotografer dapat segera membalasmu.
        </p>

        {submitState === 'success' ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 rounded-[6px] border border-[#1e603b] bg-[#eae3d5] p-5"
          >
            <p className="text-sm font-semibold text-[#1e603b]">
              Pesan kamu sudah tersimpan di Meja Kurator.
            </p>
            <p className="mt-1.5 text-sm text-[#181614]">
              Terima kasih telah berkeliling di {settings.museumName}. Fotografer akan menghubungi kamu melalui email yang dicantumkan.
            </p>
            <button
              type="button"
              onClick={() => setSubmitState('idle')}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-4 py-2 text-sm font-semibold text-[#181614] hover:border-[#7b5410] hover:text-[#7b5410]"
            >
              Kirim Pesan Lain
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {submitState === 'error' && serverError && (
              <p
                role="alert"
                className="rounded-[6px] border border-[#a32620] bg-[#eae3d5] px-4 py-3 text-sm font-medium text-[#a32620]"
              >
                {serverError}
              </p>
            )}

            <div>
              <label
                htmlFor="inquiry-name"
                className="block text-sm font-semibold text-[#181614]"
              >
                Nama Lengkap atau Perusahaan
              </label>
              <input
                ref={nameRef}
                id="inquiry-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tuliskan nama kamu"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'inquiry-name-error' : undefined}
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614] placeholder:text-[#524b42]"
              />
              {errors.name && (
                <p id="inquiry-name-error" role="alert" className="mt-1 text-xs font-medium text-[#a32620]">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="inquiry-email"
                className="block text-sm font-semibold text-[#181614]"
              >
                Alamat Email
              </label>
              <input
                ref={emailRef}
                id="inquiry-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@domain.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'inquiry-email-error' : undefined}
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614] placeholder:text-[#524b42]"
              />
              {errors.email && (
                <p id="inquiry-email-error" role="alert" className="mt-1 text-xs font-medium text-[#a32620]">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="inquiry-project-type"
                className="block text-sm font-semibold text-[#181614]"
              >
                Jenis Kebutuhan Pemotretan
              </label>
              <select
                id="inquiry-project-type"
                name="projectType"
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
              >
                {PROJECT_TYPES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="inquiry-message"
                className="block text-sm font-semibold text-[#181614]"
              >
                Cerita atau Rencana Pemotretan
              </label>
              <textarea
                ref={messageRef}
                id="inquiry-message"
                name="message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ceritakan konsep, perkiraan waktu, atau lokasi pemotretan..."
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'inquiry-message-error' : undefined}
                className="mt-1.5 w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2.5 text-sm text-[#181614] placeholder:text-[#524b42]"
              />
              {errors.message && (
                <p id="inquiry-message-error" role="alert" className="mt-1 text-xs font-medium text-[#a32620]">
                  {errors.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitState === 'submitting'}
              className="inline-flex min-h-[46px] w-full items-center justify-center rounded-[6px] bg-[#181614] px-5 py-2.5 text-sm font-semibold text-[#f5f1e8] transition-colors hover:bg-[#322d27] active:bg-[#0e0d0c] disabled:opacity-60"
            >
              {submitState === 'submitting' ? 'Mengirim pesan...' : 'Kirim Pesan ke Kurator'}
            </button>
          </form>
        )}
      </div>
    </div>
  );

  if (variant === 'overlay') {
    return (
      <section
        aria-label="Meja Kurator dan formulir kontak"
        className="fixed inset-x-0 top-16 bottom-16 z-20 overflow-y-auto bg-[#141311]/92 px-4 py-8 sm:bottom-0 sm:px-6 sm:py-12"
      >
        {content}
      </section>
    );
  }

  return (
    <section
      id="meja-kurator"
      aria-label="Meja Kurator dan formulir kontak"
      className="border-t border-[#7b7468]/45 bg-[#141311] px-4 py-14 sm:px-6 sm:py-20"
    >
      {content}
    </section>
  );
}
