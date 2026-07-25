import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";
import { signOut } from "~/lib/auth-fns";
import type { SafeUser } from "~/lib/auth-fns";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "📚" },
  { label: "My TBR", href: "/tbr", icon: "📋" },
  { label: "My Library", href: "/library", icon: "📖" },
  { label: "Reading Style", href: "/reading-style", icon: "✨" },
  { label: "Circle", href: "/circle", icon: "👥" },
  { label: "Settings", href: "/settings", icon: "⚙️" },
];

function getNavItems(user: SafeUser | null | undefined) {
  const items = [...NAV_ITEMS];
  if (user?.isAdmin) {
    items.push({ label: "Admin", href: "/admin", icon: "🛡️" });
  }
  return items;
}

export function AppLayout({
  children,
  user,
}: {
  children: ReactNode;
  user?: SafeUser | null;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const displayName = user?.displayName || user?.username || "Reader";
  const initial = displayName.charAt(0).toUpperCase();
  const isPremium = user?.isPremium ?? false;

  const handleSignOut = async () => {
    await signOut();
    // Navigate will happen via the browser — force a full reload
    window.location.href = "/";
  };

  return (
    <div className="flex min-h-dvh bg-[var(--bg-primary)]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[var(--footer-bg)]/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-[var(--border-color)] transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:z-auto ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex items-center gap-2 px-6 py-5 border-b border-[var(--border-color)]">
            <span className="text-2xl">📖</span>
            <Link
              to="/dashboard"
              className="font-serif text-xl font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
              onClick={() => setSidebarOpen(false)}
            >
              StoryCircle
            </Link>
          </div>

          {/* Nav items */}
          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {getNavItems(user).map((item) => {
              const isActive = currentPath === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[var(--accent)]/10 text-[var(--accent-dark)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]-dark hover:text-[var(--text-primary)]"
                  }`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <span className="text-lg">{item.icon}</span>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Bottom area */}
          <div className="border-t border-[var(--border-color)]">
            {/* Upgrade link for free users */}
            {!isPremium && (
              <div className="px-3 py-3">
                <Link
                  to="/settings"
                  search={{ upgrade: "true" }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-[var(--accent)]/10 text-[var(--accent-dark)] hover:bg-[var(--accent)]/20 transition-colors"
                  onClick={() => setSidebarOpen(false)}
                >
                  <span>✨</span>
                  Upgrade to Premium
                </Link>
              </div>
            )}

            {/* Branding */}
            <div className="px-6 py-3">
              <p className="text-xs text-[var(--text-secondary)]/60">
                StoryCircle &copy; {new Date().getFullYear()}
              </p>
              <p className="text-[10px] text-[var(--text-secondary)]/40 mt-0.5">
                As an Amazon Associate, StoryCircle earns from qualifying purchases.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top nav */}
        <header className="sticky top-0 z-30 bg-[var(--bg-primary)]/95 backdrop-blur-sm border-b border-[var(--border-color)]">
          <div className="flex items-center justify-between px-4 py-3 lg:px-6">
            {/* Left: hamburger + search */}
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden p-2 -ml-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]-dark transition-colors"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </button>

              <div className="relative hidden sm:block">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]/50"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  type="text"
                  placeholder="Search your books..."
                  className="w-64 pl-10 pr-4 py-2 text-sm bg-[var(--bg-primary)]-dark rounded-full border border-transparent focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] transition-colors placeholder:text-[var(--text-secondary)]/40"
                />
              </div>
            </div>

            {/* Right: notifications + premium badge + avatar */}
            <div className="flex items-center gap-2">
              {/* Premium badge */}
              {isPremium && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--accent)]/10 text-[var(--accent-dark)] border border-[var(--accent)]/20">
                  ✨ Premium
                </span>
              )}

              <button
                className="relative p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]-dark transition-colors"
                aria-label="Notifications"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                <span className="absolute top-1 right-1.5 w-2 h-2 bg-[var(--cta)] rounded-full" />
              </button>

              {/* Avatar dropdown */}
              <div className="relative">
                <button
                  onClick={() => setAvatarMenuOpen(!avatarMenuOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-full hover:bg-[var(--bg-primary)]-dark transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-[var(--accent)]-light flex items-center justify-center text-sm font-medium text-[var(--accent-dark)]">
                    {initial}
                  </div>
                  <svg
                    className="hidden sm:block w-4 h-4 text-[var(--text-secondary)]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>

                {avatarMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setAvatarMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl border border-[var(--border-color)] shadow-lg z-50 py-1">
                      <div className="px-4 py-2.5 border-b border-[var(--border-color)]">
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {displayName}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {user?.email}
                        </p>
                        {isPremium && (
                          <span className="inline-flex items-center gap-1 mt-1 text-xs text-[var(--accent-dark)]">
                            ✨ Premium
                          </span>
                        )}
                      </div>
                      <Link
                        to="/settings"
                        className="block px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]-dark transition-colors"
                        onClick={() => setAvatarMenuOpen(false)}
                      >
                        Settings
                      </Link>
                      {!isPremium && (
                        <Link
                          to="/settings"
                          search={{ upgrade: "true" }}
                          className="block px-4 py-2 text-sm text-[var(--accent-dark)] hover:text-[var(--accent)] hover:bg-[var(--bg-primary)]-dark transition-colors"
                          onClick={() => setAvatarMenuOpen(false)}
                        >
                          ✨ Upgrade to Premium
                        </Link>
                      )}
                      <button
                        onClick={() => {
                          setAvatarMenuOpen(false);
                          handleSignOut();
                        }}
                        className="w-full text-left px-4 py-2 text-sm text-[var(--cta)] hover:bg-[var(--cta)]/5 transition-colors"
                      >
                        Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
