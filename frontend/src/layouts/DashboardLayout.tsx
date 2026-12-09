import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  History,
  LayoutDashboard,
  Menu,
  Mic,
  Moon,
  Search,
  Settings,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { VoxoraLogo } from '../components/VoxoraLogo';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { api } from '../services/api';
import { HealthResponse } from '../types';

const NAV_ITEMS = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/live', label: 'Live Transcription', icon: Mic, end: false },
  { to: '/history', label: 'Transcription History', icon: History, end: false },
  { to: '/favorites', label: 'Favorites', icon: Star, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

const ROUTE_TITLES: Record<string, string> = {
  '/overview': 'Overview',
  '/live': 'Live Transcription',
  '/history': 'Transcription History',
  '/favorites': 'Favorites',
  '/settings': 'Settings',
};

export const DashboardLayout: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { settings } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const currentTitle = location.pathname.startsWith('/transcriptions/')
    ? 'Transcription Editor'
    : ROUTE_TITLES[location.pathname] || 'Workspace';

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (q) {
      navigate(`/history?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/history');
    }
  };

  const initials = settings.userName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Dark Olive Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[var(--bg-sidebar)] text-[#F2EEE4] transition-all duration-200 lg:static ${
          collapsed ? 'w-[76px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <VoxoraLogo size={30} className="shrink-0" />
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-semibold tracking-tight text-base text-white leading-none">
                  My Assistant
                </span>
                <span className="block text-[11px] text-[#A4AD8A] mt-0.5 truncate">
                  Voice Capture Studio
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-[#A4AD8A] hover:text-white hover:bg-white/10 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden flex items-center justify-center w-7 h-7 rounded-lg text-[#A4AD8A] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#78845A] text-white shadow-sm'
                    : 'text-[#D9D0BD] hover:bg-[var(--bg-sidebar-hover)] hover:text-white'
                } ${collapsed ? 'justify-center' : ''}`
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User profile at bottom */}
        <div className="p-3 border-t border-white/10">
          <div
            className={`flex items-center gap-3 p-2 rounded-xl bg-white/5 ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-[#78845A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials || 'SU'}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-white truncate">{settings.userName}</p>
                <p className="text-[11px] text-[#A4AD8A] truncate">{settings.userEmail}</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-8 border-b border-[var(--border-color)] bg-[var(--bg-primary)]/90 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[var(--text-secondary)] hidden sm:inline">My Assistant</span>
              <span className="text-[var(--text-secondary)] hidden sm:inline">/</span>
              <span className="font-medium text-[var(--text-primary)] truncate">
                {currentTitle}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Global search */}
            <form onSubmit={handleGlobalSearch} className="relative hidden md:block w-64">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search transcriptions..."
                aria-label="Search transcriptions"
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[#78845A]/30 focus:border-[#78845A]"
              />
            </form>

            {/* Notifications / Engine Status */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="System notifications"
                className="relative p-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Bell className="w-4 h-4" />
                <span
                  className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                    health?.whisper_available && health?.database === 'connected'
                      ? 'bg-[#78845A]'
                      : 'bg-amber-500'
                  }`}
                />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 surface-card p-4 shadow-card z-50 text-xs space-y-2.5">
                  <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
                    <span>Studio Status</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1.5 text-[var(--text-secondary)]">
                    <div className="flex justify-between">
                      <span>API &amp; Database</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {health ? health.database : 'Checking...'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Faster-Whisper</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {health
                          ? health.whisper_available
                            ? `Ready (${health.whisper_model})`
                            : 'Unavailable'
                          : 'Checking...'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="p-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* User avatar */}
            <div
              title={settings.userName}
              className="w-8 h-8 rounded-full bg-[#24291E] dark:bg-[#78845A] text-white text-xs font-semibold flex items-center justify-center shrink-0"
            >
              {initials || 'SU'}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
