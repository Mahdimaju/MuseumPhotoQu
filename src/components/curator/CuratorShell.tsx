'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  Artwork,
  ClientInquiry,
  PublicMuseumSettings,
  Room,
} from '@/lib/museum/types';
import type { ActiveStorageMode } from '@/lib/storage';
import {
  ArchwayIcon,
  CloseIcon,
  FrameIcon,
  InboxIcon,
  MenuIcon,
} from '@/components/icons/MuseumIcons';
import { ArtworkStudioPanel } from './ArtworkStudioPanel';
import { CuratorPinGate } from './CuratorPinGate';
import { ProfileInboxPanel } from './ProfileInboxPanel';
import { RoomStudioPanel } from './RoomStudioPanel';

type CuratorTab = 'rooms' | 'artworks' | 'profile';

interface CuratorSnapshot {
  settings: PublicMuseumSettings;
  rooms: Room[];
  artworks: Artwork[];
  inquiries: ClientInquiry[];
}

interface CuratorShellProps {
  initialAuthenticated: boolean;
  initialMuseumName: string;
  initialData: CuratorSnapshot | null;
  storageMode: ActiveStorageMode;
}

export function CuratorShell({
  initialAuthenticated,
  initialMuseumName,
  initialData,
  storageMode,
}: CuratorShellProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [data, setData] = useState<CuratorSnapshot | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<CuratorTab>('rooms');
  const [focusedRoomId, setFocusedRoomId] = useState<string | null>(
    initialData?.rooms[0]?.id ?? null,
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  const fetchCuratorData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [roomsRes, settingsRes, inquiriesRes] = await Promise.all([
        fetch('/api/rooms', { cache: 'no-store' }),
        fetch('/api/settings', { cache: 'no-store' }),
        fetch('/api/inquiries', { cache: 'no-store' }),
      ]);

      if (roomsRes.status === 401 || settingsRes.status === 401) {
        setAuthenticated(false);
        setData(null);
        return;
      }

      if (!roomsRes.ok || !settingsRes.ok || !inquiriesRes.ok) {
        setLoadError('Gagal memuat data pameran dari server.');
        return;
      }

      const [roomsJson, settingsJson, inquiriesJson] = await Promise.all([
        roomsRes.json(),
        settingsRes.json(),
        inquiriesRes.json(),
      ]);

      setData({
        rooms: roomsJson.rooms,
        artworks: roomsJson.artworks,
        settings: settingsJson.settings,
        inquiries: inquiriesJson.inquiries,
      });
    } catch {
      setLoadError('Koneksi ke server terputus. Coba muat ulang.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Close mobile drawer on Escape and restore focus to trigger
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  async function handleAuthenticated() {
    setAuthenticated(true);
    await fetchCuratorData();
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setAuthenticated(false);
    setData(null);
    setNotice('');
  }

  async function handleDataChanged(message: string) {
    setNotice(message);
    await fetchCuratorData();
  }

  if (!authenticated) {
    return (
      <CuratorPinGate
        museumName={data?.settings.museumName ?? initialMuseumName}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const unreadCount =
    data?.inquiries.filter((inq) => !inq.read).length ?? 0;

  const navGroups: Array<{
    groupLabel: string;
    items: Array<{
      id: CuratorTab;
      label: string;
      count?: string;
      icon: typeof ArchwayIcon;
    }>;
  }> = [
    {
      groupLabel: 'Kurasi Pameran',
      items: [
        {
          id: 'rooms',
          label: 'Ruangan & Suasana',
          count: data ? `${data.rooms.length}/10` : undefined,
          icon: ArchwayIcon,
        },
        {
          id: 'artworks',
          label: 'Karya & Cerita',
          count: data ? `${data.artworks.length}` : undefined,
          icon: FrameIcon,
        },
      ],
    },
    {
      groupLabel: 'Administrasi',
      items: [
        {
          id: 'profile',
          label: 'Profil & Pesan',
          count: unreadCount > 0 ? `${unreadCount} baru` : undefined,
          icon: InboxIcon,
        },
      ],
    },
  ];

  const tabHeading: Record<CuratorTab, string> = {
    rooms: 'Ruangan & Suasana Pameran',
    artworks: 'Koleksi Karya & Plakat Cerita',
    profile: 'Profil Museum & Pesan Client',
  };

  function renderNavItems(collapsed: boolean, onSelectDone?: () => void) {
    return (
      <nav aria-label="Navigasi Panel Kurator" className="space-y-6">
        {navGroups.map((group) => (
          <div key={group.groupLabel}>
            {!collapsed && (
              <p className="px-3 text-[11px] font-semibold tracking-wider text-[#524b42] uppercase">
                {group.groupLabel}
              </p>
            )}
            <ul className="mt-2 space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        onSelectDone?.();
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-[6px] border-l-2 px-3 py-2 text-left text-sm transition-colors ${
                        isActive
                          ? 'border-l-[#7b5410] bg-[#f5f1e8] font-semibold text-[#181614]'
                          : 'border-l-transparent text-[#524b42] hover:bg-[#f5f1e8]/65 hover:text-[#181614]'
                      } ${collapsed ? 'justify-center px-2' : 'justify-between'}`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!collapsed && item.count && (
                        <span
                          className={`tabular-nums shrink-0 rounded-[2px] px-1.5 py-0.5 text-[11px] font-semibold ${
                            item.id === 'profile' && unreadCount > 0
                              ? 'bg-[#7b5410] text-[#f5f1e8]'
                              : 'bg-[#eae3d5] text-[#524b42]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    );
  }

  const storageBadgeLabel =
    storageMode === 'supabase'
      ? 'Cloud Supabase Aktif'
      : storageMode === 'vercel-ephemeral'
        ? 'Pratinjau Sementara'
        : 'Penyimpanan Lokal';

  return (
    <div className="theme-parchment min-h-dvh bg-[#f5f1e8] text-[#181614]">
      <div className="flex min-h-dvh">
        {/* Desktop Designed Collapsible Sidebar */}
        <aside
          className={`hidden shrink-0 flex-col justify-between border-r border-[#8c8375]/60 bg-[#eae3d5] p-4 transition-[width] duration-200 lg:flex ${
            sidebarCollapsed ? 'w-[76px]' : 'w-68'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#8c8375]/45 pb-4">
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#7b5410]">
                    Panel Kurator
                  </p>
                  <p className="truncate font-display text-lg font-semibold text-[#181614]">
                    {data?.settings.museumName ?? initialMuseumName}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-expanded={!sidebarCollapsed}
                aria-label={sidebarCollapsed ? 'Perluas bilah samping' : 'Ciutkan bilah samping'}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] text-[#181614] hover:border-[#7b5410]"
              >
                <MenuIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5">{renderNavItems(sidebarCollapsed)}</div>
          </div>

          <div className="space-y-2 border-t border-[#8c8375]/45 pt-4">
            {!sidebarCollapsed && (
              <p
                className={`rounded-[4px] border px-2.5 py-1.5 text-center text-[11px] font-semibold ${
                  storageMode === 'supabase'
                    ? 'border-[#1e603b]/40 bg-[#f5f1e8] text-[#1e603b]'
                    : storageMode === 'vercel-ephemeral'
                      ? 'border-[#a32620]/40 bg-[#f5f1e8] text-[#a32620]'
                      : 'border-[#8c8375]/60 bg-[#f5f1e8] text-[#524b42]'
                }`}
              >
                {storageBadgeLabel}
              </p>
            )}
            <Link
              href="/"
              className="flex min-h-[44px] items-center justify-center rounded-[6px] bg-[#181614] px-3 py-2 text-xs font-semibold text-[#f5f1e8] hover:bg-[#322d27]"
            >
              {sidebarCollapsed ? '3D' : 'Buka Museum Pengunjung'}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[44px] w-full items-center justify-center rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-3 py-2 text-xs font-semibold text-[#181614] hover:border-[#a32620] hover:text-[#a32620]"
            >
              {sidebarCollapsed ? '×' : 'Keluar Sesi Kurator'}
            </button>
          </div>
        </aside>

        {/* Mobile Drawer Sheet */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-[#141311]/70 lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setMobileMenuOpen(false);
                mobileTriggerRef.current?.focus();
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi kurator"
              className="flex h-full w-72 max-w-[85vw] flex-col justify-between bg-[#eae3d5] p-5 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[#8c8375]/45 pb-4">
                  <div>
                    <p className="text-[11px] font-semibold text-[#7b5410]">Panel Kurator</p>
                    <p className="font-display text-lg font-semibold text-[#181614]">
                      {data?.settings.museumName ?? initialMuseumName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      mobileTriggerRef.current?.focus();
                    }}
                    aria-label="Tutup menu kurator"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] text-[#181614]"
                  >
                    <CloseIcon className="h-5 w-5" />
                  </button>
                </div>
                <div className="mt-5">
                  {renderNavItems(false, () => setMobileMenuOpen(false))}
                </div>
              </div>

              <div className="space-y-2 border-t border-[#8c8375]/45 pt-4">
                <Link
                  href="/"
                  className="flex min-h-[44px] items-center justify-center rounded-[6px] bg-[#181614] px-3 py-2 text-xs font-semibold text-[#f5f1e8]"
                >
                  Buka Museum Pengunjung
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-[6px] border border-[#8c8375] bg-[#f5f1e8] px-3 py-2 text-xs font-semibold text-[#181614]"
                >
                  Keluar Sesi Kurator
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Studio Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-[#8c8375]/55 bg-[#f5f1e8]/95 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  ref={mobileTriggerRef}
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-expanded={mobileMenuOpen}
                  aria-label="Buka menu navigasi kurator"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#8c8375] bg-[#eae3d5] px-3 py-2 text-xs font-semibold text-[#181614] lg:hidden"
                >
                  <MenuIcon className="h-4 w-4" />
                  <span>Menu</span>
                </button>
                <h1 className="truncate font-display text-xl font-semibold text-[#181614] sm:text-2xl">
                  {tabHeading[activeTab]}
                </h1>
              </div>

              <Link
                href="/"
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[6px] border border-[#8c8375] bg-[#eae3d5] px-3.5 py-2 text-xs font-semibold text-[#181614] hover:border-[#7b5410] hover:text-[#7b5410] lg:hidden"
              >
                Lihat Museum
              </Link>
            </div>
          </header>

          <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8">
            {storageMode === 'vercel-ephemeral' && (
              <div
                role="status"
                className="mb-5 rounded-[6px] border border-[#7b5410] bg-[#eae3d5] px-4 py-3 text-sm text-[#181614]"
              >
                <p className="font-semibold text-[#7b5410]">
                  Penyimpanan cloud Supabase belum tersambung penuh.
                </p>
                <p className="mt-1 text-xs text-[#524b42]">
                  Tambahkan variabel SUPABASE_SERVICE_ROLE_KEY di pengaturan Environment Variables Vercel lalu redeploy agar unggahan foto dan perubahan ruangan tersimpan permanen.
                </p>
              </div>
            )}

            {/* Live status announcement */}
            <div aria-live="polite" aria-atomic="true">
              {notice && (
                <div className="mb-5 flex items-center justify-between gap-3 rounded-[6px] border border-[#1e603b] bg-[#eae3d5] px-4 py-3 text-sm font-medium text-[#1e603b]">
                  <span>{notice}</span>
                  <button
                    type="button"
                    onClick={() => setNotice('')}
                    aria-label="Tutup pemberitahuan"
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-[#181614]"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {loadError ? (
              <div
                role="alert"
                className="rounded-[6px] border border-[#a32620] bg-white p-6"
              >
                <p className="text-sm font-semibold text-[#a32620]">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void fetchCuratorData()}
                  className="mt-4 inline-flex min-h-[44px] items-center rounded-[6px] bg-[#181614] px-4 py-2 text-xs font-semibold text-[#f5f1e8]"
                >
                  Coba Muat Ulang
                </button>
              </div>
            ) : loading && !data ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-[2px] border border-[#8c8375] bg-white p-8 text-center text-sm text-[#524b42]"
              >
                Memuat data ruangan, koleksi karya, dan kotak masuk...
              </div>
            ) : data ? (
              <>
                {activeTab === 'rooms' && (
                  <RoomStudioPanel
                    rooms={data.rooms}
                    artworks={data.artworks}
                    onDataChanged={handleDataChanged}
                    onOpenRoomArtworks={(roomId) => {
                      setFocusedRoomId(roomId);
                      setActiveTab('artworks');
                    }}
                  />
                )}
                {activeTab === 'artworks' && (
                  <ArtworkStudioPanel
                    key={focusedRoomId ?? 'all'}
                    rooms={data.rooms}
                    artworks={data.artworks}
                    initialRoomId={focusedRoomId}
                    onDataChanged={handleDataChanged}
                  />
                )}
                {activeTab === 'profile' && (
                  <ProfileInboxPanel
                    settings={data.settings}
                    inquiries={data.inquiries}
                    onDataChanged={handleDataChanged}
                  />
                )}
              </>
            ) : null}
          </main>
        </div>
      </div>
    </div>
  );
}
