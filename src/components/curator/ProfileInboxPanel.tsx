'use client';

import { useState, type FormEvent } from 'react';
import type { ClientInquiry, PublicMuseumSettings } from '@/lib/museum/types';
import { TrashIcon } from '@/components/icons/MuseumIcons';

interface ProfileInboxPanelProps {
  settings: PublicMuseumSettings;
  inquiries: ClientInquiry[];
  onDataChanged: (notice: string) => Promise<void>;
}

export function ProfileInboxPanel({
  settings,
  inquiries,
  onDataChanged,
}: ProfileInboxPanelProps) {
  const [form, setForm] = useState<PublicMuseumSettings>(settings);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinError, setPinError] = useState('');

  const [inboxError, setInboxError] = useState('');

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError('');
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || 'Gagal menyimpan profil museum.');
        return;
      }
      await onDataChanged('Profil museum dan kontak fotografer berhasil diperbarui.');
    } catch {
      setProfileError('Gagal terhubung ke server lokal saat menyimpan profil.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPinError('');
    if (newPin.length < 4) {
      setPinError('PIN baru minimal 4 karakter.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Konfirmasi PIN baru tidak cocok.');
      return;
    }

    setSavingPin(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || 'Gagal mengganti PIN Kurator.');
        return;
      }
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      await onDataChanged('PIN Kurator berhasil diperbarui.');
    } catch {
      setPinError('Gagal terhubung ke server lokal saat mengganti PIN.');
    } finally {
      setSavingPin(false);
    }
  }

  async function handleToggleRead(inquiry: ClientInquiry) {
    setInboxError('');
    try {
      const res = await fetch(`/api/inquiries/${inquiry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: !inquiry.read }),
      });
      if (!res.ok) {
        setInboxError('Gagal memperbarui status pesan.');
        return;
      }
      await onDataChanged(
        inquiry.read ? 'Pesan ditandai belum dibaca.' : 'Pesan ditandai sudah dibaca.',
      );
    } catch {
      setInboxError('Gagal terhubung ke server lokal.');
    }
  }

  async function handleDeleteInquiry(id: string) {
    setInboxError('');
    try {
      const res = await fetch(`/api/inquiries/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        setInboxError('Gagal menghapus pesan.');
        return;
      }
      await onDataChanged('Pesan client telah dihapus.');
    } catch {
      setInboxError('Gagal terhubung ke server lokal.');
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      {/* Left: Museum Identity, Photographer Bio & PIN */}
      <div className="space-y-6">
        <section
          aria-label="Profil museum dan fotografer"
          className="rounded-[2px] border border-[#8c8375] bg-white p-5 sm:p-7"
        >
          <p className="text-xs font-semibold text-[#7b5410]">Identitas Pameran</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#181614]">
            Profil Museum &amp; Kontak Fotografer
          </h2>
          <p className="mt-1 text-xs text-[#524b42]">
            Tautan email, WhatsApp, dan Instagram hanya muncul di Meja Kurator apabila kamu mengisinya di sini.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            {profileError && (
              <p
                role="alert"
                className="rounded-[6px] border border-[#a32620] bg-[#f5f1e8] px-4 py-3 text-sm font-medium text-[#a32620]"
              >
                {profileError}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="set-museum-name" className="block text-sm font-semibold text-[#181614]">
                  Nama Museum
                </label>
                <input
                  id="set-museum-name"
                  type="text"
                  required
                  value={form.museumName}
                  onChange={(e) => setForm((f) => ({ ...f, museumName: e.target.value }))}
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
                />
              </div>

              <div>
                <label htmlFor="set-photographer-name" className="block text-sm font-semibold text-[#181614]">
                  Nama Fotografer atau Studio
                </label>
                <input
                  id="set-photographer-name"
                  type="text"
                  required
                  value={form.photographerName}
                  onChange={(e) => setForm((f) => ({ ...f, photographerName: e.target.value }))}
                  placeholder="Nama kamu atau studio"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-headline" className="block text-sm font-semibold text-[#181614]">
                Judul Pembuka Foyer
              </label>
              <input
                id="set-headline"
                type="text"
                required
                value={form.foyerHeadline}
                onChange={(e) => setForm((f) => ({ ...f, foyerHeadline: e.target.value }))}
                className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2 text-sm text-[#181614]"
              />
            </div>

            <div>
              <label htmlFor="set-subtitle" className="block text-sm font-semibold text-[#181614]">
                Pengantar Singkat Foyer
              </label>
              <textarea
                id="set-subtitle"
                rows={3}
                required
                value={form.foyerSubtitle}
                onChange={(e) => setForm((f) => ({ ...f, foyerSubtitle: e.target.value }))}
                className="mt-1.5 w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2.5 text-sm text-[#181614]"
              />
            </div>

            <div>
              <label htmlFor="set-bio" className="block text-sm font-semibold text-[#181614]">
                Bio Fotografer di Meja Kurator
              </label>
              <textarea
                id="set-bio"
                rows={4}
                required
                value={form.photographerBio}
                onChange={(e) => setForm((f) => ({ ...f, photographerBio: e.target.value }))}
                className="mt-1.5 w-full rounded-[6px] border border-[#8c8375] bg-white px-3.5 py-2.5 text-sm text-[#181614]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="set-email" className="block text-xs font-semibold text-[#181614]">
                  Email Kontak (Opsional)
                </label>
                <input
                  id="set-email"
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                  placeholder="nama@domain.com"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-xs text-[#181614]"
                />
              </div>
              <div>
                <label htmlFor="set-wa" className="block text-xs font-semibold text-[#181614]">
                  WhatsApp (Opsional)
                </label>
                <input
                  id="set-wa"
                  type="text"
                  value={form.contactWhatsapp}
                  onChange={(e) => setForm((f) => ({ ...f, contactWhatsapp: e.target.value }))}
                  placeholder="+62 812..."
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-xs text-[#181614]"
                />
              </div>
              <div>
                <label htmlFor="set-ig" className="block text-xs font-semibold text-[#181614]">
                  Instagram (Opsional)
                </label>
                <input
                  id="set-ig"
                  type="text"
                  value={form.contactInstagram}
                  onChange={(e) => setForm((f) => ({ ...f, contactInstagram: e.target.value }))}
                  placeholder="@username"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-xs text-[#181614]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex min-h-[46px] items-center rounded-[6px] bg-[#181614] px-5 py-2.5 text-sm font-semibold text-[#f5f1e8] hover:bg-[#322d27] disabled:opacity-60"
            >
              {savingProfile ? 'Menyimpan profil...' : 'Simpan Profil Museum'}
            </button>
          </form>
        </section>

        {/* Change Curator PIN */}
        <section
          aria-label="Ubah PIN Kurator"
          className="rounded-[2px] border border-[#8c8375] bg-[#eae3d5] p-5 sm:p-6"
        >
          <h2 className="font-display text-xl font-semibold text-[#181614]">
            Ubah PIN Kurator Lokal
          </h2>
          <form onSubmit={handleChangePin} className="mt-4 space-y-3.5">
            {pinError && (
              <p
                role="alert"
                className="rounded-[6px] border border-[#a32620] bg-[#f5f1e8] px-3.5 py-2.5 text-xs font-medium text-[#a32620]"
              >
                {pinError}
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="pin-current" className="block text-xs font-semibold text-[#181614]">
                  PIN Saat Ini
                </label>
                <input
                  id="pin-current"
                  type="password"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-sm text-[#181614]"
                />
              </div>
              <div>
                <label htmlFor="pin-new" className="block text-xs font-semibold text-[#181614]">
                  PIN Baru
                </label>
                <input
                  id="pin-new"
                  type="password"
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-sm text-[#181614]"
                />
              </div>
              <div>
                <label htmlFor="pin-confirm" className="block text-xs font-semibold text-[#181614]">
                  Ulangi PIN Baru
                </label>
                <input
                  id="pin-confirm"
                  type="password"
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#8c8375] bg-white px-3 py-2 text-sm text-[#181614]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingPin}
              className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#181614] bg-white px-4 py-2 text-xs font-semibold text-[#181614] hover:bg-[#181614] hover:text-[#f5f1e8] disabled:opacity-60"
            >
              {savingPin ? 'Memperbarui PIN...' : 'Perbarui PIN Kurator'}
            </button>
          </form>
        </section>
      </div>

      {/* Right: Client Inquiries Inbox */}
      <section
        aria-label="Kotak masuk pesan client"
        className="rounded-[2px] border border-[#8c8375] bg-[#eae3d5] p-5 sm:p-6"
      >
        <div className="border-b border-[#8c8375]/45 pb-4">
          <p className="text-xs font-semibold text-[#7b5410]">Kotak Masuk Client</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#181614]">
            Pesan dari Meja Kurator
          </h2>
          <p className="tabular-nums mt-0.5 text-xs text-[#524b42]">
            {inquiries.length} pesan tersimpan (
            {inquiries.filter((i) => !i.read).length} belum dibaca)
          </p>
        </div>

        {inboxError && (
          <p
            role="alert"
            className="mt-4 rounded-[6px] border border-[#a32620] bg-[#f5f1e8] px-3.5 py-2.5 text-xs font-medium text-[#a32620]"
          >
            {inboxError}
          </p>
        )}

        {inquiries.length === 0 ? (
          <div className="mt-5 rounded-[6px] border border-dashed border-[#8c8375] bg-[#f5f1e8] p-6 text-center">
            <p className="text-sm font-semibold text-[#181614]">
              Belum ada pesan client masuk.
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#524b42]">
              Setiap pesan yang dikirim calon client melalui formulir Meja Kurator di akhir tur museum akan otomatis tercatat di sini.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {inquiries.map((inq) => (
              <li
                key={inq.id}
                className={`rounded-[6px] border p-4 ${
                  inq.read
                    ? 'border-[#8c8375]/65 bg-[#f5f1e8]/70'
                    : 'border-[#7b5410] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#181614]">
                      {inq.name}
                      {!inq.read && (
                        <span className="ml-2 rounded-[2px] bg-[#7b5410] px-1.5 py-0.5 text-[11px] font-semibold text-[#f5f1e8]">
                          Baru
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#524b42]">
                      <a
                        href={`mailto:${inq.email}`}
                        className="underline underline-offset-2 hover:text-[#7b5410]"
                      >
                        {inq.email}
                      </a>{' '}
                      · {inq.projectType}
                    </p>
                  </div>
                  <time className="tabular-nums text-[11px] text-[#524b42]">
                    {new Date(inq.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </time>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#181614]">
                  {inq.message}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#8c8375]/35 pt-3">
                  <button
                    type="button"
                    onClick={() => handleToggleRead(inq)}
                    className="min-h-[44px] rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-3 py-1.5 text-xs font-semibold text-[#181614] hover:border-[#7b5410]"
                  >
                    {inq.read ? 'Tandai Belum Dibaca' : 'Tandai Sudah Dibaca'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteInquiry(inq.id)}
                    aria-label={`Hapus pesan dari ${inq.name}`}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-[6px] border border-[#a32620]/60 px-3 py-1.5 text-xs font-semibold text-[#a32620] hover:bg-[#a32620] hover:text-[#f5f1e8]"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
