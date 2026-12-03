// Small shared UI pieces: logo, page titles, skeleton placeholders and toast notifications.
import { CircleAlert, CircleCheck, ExternalLink, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

export const REPO_URL = 'https://github.com/iyogisharma001/ai-mock-interview-platform';

// ---- Site header and footer ----------------------------------------------------------------

// The current page is marked with an underline, like a tab, rather than a filled pill.
const navClass = ({ isActive }) => `flex h-14 items-center border-b-2 px-1 transition-colors ${isActive ? 'border-brand text-ink-100' : 'border-transparent text-ink-400 hover:text-ink-100'}`;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink-800 bg-ink-950">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-5 text-sm font-medium" aria-label="Main">
          <NavLink to="/problems" className={navClass}>Problems</NavLink>
          <NavLink to="/history" className={navClass}><span className="hidden sm:inline">My interviews</span><span className="sm:hidden">History</span></NavLink>
          <a href="/#how-it-works" className={`hidden md:flex ${navClass({ isActive: false })}`}>How it works</a>
        </nav>
        <div className="ml-auto flex items-center gap-4 text-sm">
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hidden items-center gap-1 text-ink-400 hover:text-ink-100 md:flex">
            GitHub <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <Link to="/problems" className="hidden whitespace-nowrap rounded-md bg-brand px-3.5 py-1.5 font-medium text-white transition-colors hover:bg-[#1d4ed8] sm:block">
            Start practising
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-800">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-400 sm:flex-row sm:items-center sm:px-6">
        <Logo compact />
        <p className="sm:ml-4">Practise technical interviews out loud, with feedback that tells you the truth.</p>
        <nav className="flex gap-4 sm:ml-auto" aria-label="Footer">
          <Link to="/problems" className="hover:text-ink-100">Problems</Link>
          <Link to="/history" className="hover:text-ink-100">My interviews</Link>
          <a href="/#how-it-works" className="hover:text-ink-100">How it works</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-ink-100">GitHub</a>
        </nav>
      </div>
    </footer>
  );
}

// ---- Logo --------------------------------------------------------------------------------

export function LogoMark({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="12" fill="#2563eb" />
      <path d="M14 16h36a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H30l-9 7v-7h-7a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4z" fill="#2563eb" stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M27 24l-6 6 6 6M37 24l6 6-6 6" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ compact = false }) {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-signal" aria-label="Whiteboard home">
      <LogoMark className={compact ? 'h-6 w-6' : 'h-7 w-7'} />
      <span className={`font-semibold tracking-tight text-ink-100 ${compact ? 'text-sm' : 'text-[15px]'}`}>Whiteboard</span>
    </Link>
  );
}

// ---- Page title --------------------------------------------------------------------------

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Whiteboard` : 'Whiteboard · AI mock interviews';
  }, [title]);
}

// ---- Skeleton ----------------------------------------------------------------------------

export function Skeleton({ className = '', ...props }) {
  return <div {...props} className={`animate-pulse rounded-md bg-ink-800 ${className}`} aria-hidden="true" />;
}

// ---- Toasts ------------------------------------------------------------------------------

let toasts = [];
const listeners = new Set();
const publish = () => listeners.forEach((listener) => listener(toasts));

/** Show a short notification. tone: 'error' | 'success' | 'info'. */
export function toast(message, { tone = 'info', duration = 4500 } = {}) {
  if (!message) return;
  // The same message twice in a row just refreshes the existing toast.
  const existing = toasts.find((t) => t.message === message);
  if (existing) clearTimeout(existing.timer);
  const id = existing?.id ?? `${Date.now()}${Math.random()}`;
  const timer = setTimeout(() => dismissToast(id), duration);
  toasts = [...toasts.filter((t) => t.id !== id), { id, message, tone, timer }].slice(-4);
  publish();
}

export function dismissToast(id) {
  toasts = toasts.filter((t) => t.id !== id);
  publish();
}

const TONES = {
  error: { icon: CircleAlert, className: 'border-fail/40 text-fail' },
  success: { icon: CircleCheck, className: 'border-signal/40 text-signal' },
  info: { icon: Info, className: 'border-note/40 text-note' },
};

export function Toaster() {
  const [items, setItems] = useState(toasts);
  useEffect(() => {
    listeners.add(setItems);
    return () => listeners.delete(setItems);
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4" aria-live="polite">
      {items.map((t) => {
        const { icon: Icon, className } = TONES[t.tone] || TONES.info;
        return (
          <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className={`toast-in pointer-events-auto flex items-start gap-2.5 rounded-lg border bg-ink-900 px-3.5 py-3 text-sm shadow-lg shadow-ink-100/10 ${className}`}>
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-ink-100">{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} className="shrink-0 text-ink-400 hover:text-ink-100" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** Keyboard shortcut chip, e.g. <Kbd>Ctrl ↵</Kbd>. */
export function Kbd({ children }) {
  return <kbd className="rounded border border-current/30 px-1 py-px font-mono text-[10px] font-medium opacity-70">{children}</kbd>;
}
