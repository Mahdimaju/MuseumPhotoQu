'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArchwayIcon } from '@/components/icons/MuseumIcons';

interface CuratorPinGateProps {
  museumName: string;
  onAuthenticated: () => void;
}

export function CuratorPinGate({
  museumName,
  onAuthenticated,
}: CuratorPinGateProps) {
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Masukkan PIN Kurator terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'PIN Kurator tidak cocok.');
        setSubmitting(false);
        return;
      }
      onAuthenticated();
    } catch {
      setError('Tidak dapat terhubung ke server lokal. Periksa kembali server Next.js.');
      setSubmitting(false);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="theme-parchment flex min-h-dvh flex-col items-center justify-center bg-[#f5f1e8] px-4 py-12 text-[#181614]"
    >
      <div className="w-full max-w-md rounded-[2px] border border-[#8c8375] bg-[#eae3d5] p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-[#7b5410]">
          <ArchwayIcon className="h-4 w-4" />
          <span>Ruang Kerja Kurator</span>
        </div>

        <h1 className="mt-3 font-display text-3xl font-semibold text-[#181614]">
          {museumName}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#524b42]">
          Masukkan PIN Kurator lokal untuk mengatur ruangan pameran, mengunggah foto, menulis cerita karya, dan membaca pesan client.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {error && (
            <p
              role="alert"
              className="rounded-[6px] border border-[#a32620] bg-[#f5f1e8] px-3.5 py-2.5 text-sm font-medium text-[#a32620]"
            >
              {error}
            </p>
          )}

          <div>
            <label htmlFor="curator-pin" className="block text-sm font-semibold text-[#181614]">
              PIN Kurator
            </label>
            <input
              id="curator-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN"
              aria-invalid={Boolean(error)}
              className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-base tracking-widest text-[#181614] placeholder:tracking-normal placeholder:text-[#524b42]"
            />
            <p className="mt-1.5 text-xs text-[#524b42]">
              PIN lokal awal adalah <code className="rounded bg-[#f5f1e8] px-1.5 py-0.5 font-semibold text-[#181614]">123456</code> (dapat diubah setelah masuk di tab Profil Museum).
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-[6px] bg-[#181614] px-4 py-2.5 text-sm font-semibold text-[#f5f1e8] transition-colors hover:bg-[#322d27] disabled:opacity-60"
          >
            {submitting ? 'Memeriksa PIN...' : 'Masuk ke Panel Kurator'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#8c8375]/45 pt-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center text-sm font-medium text-[#7b5410] underline underline-offset-4 hover:text-[#181614]"
          >
            Kembali ke Museum Pengunjung
          </Link>
        </div>
      </div>
    </main>
  );
}
