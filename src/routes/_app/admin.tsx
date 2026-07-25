import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { createServerFn } from "@tanstack/react-start";
import { db, schema } from "~/db";
import { requireAdmin } from "~/lib/auth-guard";
import { eq, sql, count, gte, desc, and } from "drizzle-orm";

export const Route = createFileRoute("/_app/admin")({
  beforeLoad: async () => {
    const user = await requireAdmin();
    return { user };
  },
  component: Admin,
});

// ── Types ──────────────────────────────────────────────────────────────

type Tab = "overview" | "users" | "upgrades" | "subscribers";

interface OverviewStats {
  totalUsers: number;
  totalBooks: number;
  premiumUsers: number;
  pendingUpgrades: number;
  recentSignups: { date: string; count: number }[];
  monthlyRevenue: number;
}

interface UserRow {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  archetypeId: string | null;
  isPremium: boolean;
  isAdmin: boolean;
  createdAt: string;
  booksRead: number;
  tbrCount: number;
  followerCount: number;
}

interface UpgradeRow {
  id: string;
  email: string;
  product: string;
  status: string;
  createdAt: string;
}

interface SubscriberRow {
  id: string;
  email: string;
  source: string;
  createdAt: string;
}

// ── Server Functions ───────────────────────────────────────────────────

const getOverviewStats = createServerFn().handler(async (): Promise<OverviewStats> => {
  // Total users
  const totalUsersResult = await db
    .select({ count: count() })
    .from(schema.users);
  const totalUsers = totalUsersResult[0]?.count ?? 0;

  // Total books (user_books)
  const totalBooksResult = await db
    .select({ count: count() })
    .from(schema.userBooks);
  const totalBooks = totalBooksResult[0]?.count ?? 0;

  // Premium users
  const premiumUsersResult = await db
    .select({ count: count() })
    .from(schema.users)
    .where(eq(schema.users.isPremium, true));
  const premiumUsers = premiumUsersResult[0]?.count ?? 0;

  // Pending upgrades
  const pendingUpgradesResult = await db
    .select({ count: count() })
    .from(schema.upgrades)
    .where(eq(schema.upgrades.status, "pending"));
  const pendingUpgrades = pendingUpgradesResult[0]?.count ?? 0;

  // Monthly revenue estimate (premium users * $4.99)
  const monthlyRevenue = premiumUsers * 4.99;

  // Recent signups: last 7 days, count per day
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentRows = await db
    .select({
      createdAt: schema.users.createdAt,
    })
    .from(schema.users)
    .where(gte(schema.users.createdAt, sevenDaysAgo));

  // Group by date
  const signupMap = new Map<string, number>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().split("T")[0];
    signupMap.set(dateStr, 0);
  }
  for (const row of recentRows) {
    const dateStr = new Date(row.createdAt).toISOString().split("T")[0];
    signupMap.set(dateStr, (signupMap.get(dateStr) ?? 0) + 1);
  }

  const recentSignups = Array.from(signupMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  return {
    totalUsers,
    totalBooks,
    premiumUsers,
    pendingUpgrades,
    recentSignups,
    monthlyRevenue,
  };
});

const getUsers = createServerFn()
  .handler(async (): Promise<UserRow[]> => {
    const rows = await db
      .select()
      .from(schema.users)
      .orderBy(desc(schema.users.createdAt));

    const userIds = rows.map((r) => r.id);

    // Get book counts per user
    const bookCounts = userIds.length > 0
      ? await db
          .select({
            userId: schema.userBooks.userId,
            count: count(),
          })
          .from(schema.userBooks)
          .where(
            sql`${schema.userBooks.userId} IN (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`,`)})`,
          )
          .groupBy(schema.userBooks.userId)
      : [];

    const readCounts = userIds.length > 0
      ? await db
          .select({
            userId: schema.userBooks.userId,
            count: count(),
          })
          .from(schema.userBooks)
          .where(
            and(
              eq(schema.userBooks.shelf, "read"),
              sql`${schema.userBooks.userId} IN (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`,`)})`,
            ),
          )
          .groupBy(schema.userBooks.userId)
      : [];

    const tbrCounts = userIds.length > 0
      ? await db
          .select({
            userId: schema.userBooks.userId,
            count: count(),
          })
          .from(schema.userBooks)
          .where(
            and(
              eq(schema.userBooks.shelf, "tbr"),
              sql`${schema.userBooks.userId} IN (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`,`)})`,
            ),
          )
          .groupBy(schema.userBooks.userId)
      : [];

    const followerCounts = userIds.length > 0
      ? await db
          .select({
            followingId: schema.follows.followingId,
            count: count(),
          })
          .from(schema.follows)
          .where(
            sql`${schema.follows.followingId} IN (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`,`)})`,
          )
          .groupBy(schema.follows.followingId)
      : [];

    const bookMap = new Map(bookCounts.map((b) => [b.userId, b.count]));
    const readMap = new Map(readCounts.map((b) => [b.userId, b.count]));
    const tbrMap = new Map(tbrCounts.map((b) => [b.userId, b.count]));
    const followerMap = new Map(followerCounts.map((b) => [b.followingId, b.count]));

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      username: row.username,
      displayName: row.displayName,
      archetypeId: row.archetypeId,
      isPremium: row.isPremium ?? false,
      isAdmin: row.isAdmin ?? false,
      createdAt: String(row.createdAt),
      booksRead: readMap.get(row.id) ?? 0,
      tbrCount: tbrMap.get(row.id) ?? 0,
      followerCount: followerMap.get(row.id) ?? 0,
    }));
  });

const getUpgrades = createServerFn()
  .handler(async (): Promise<UpgradeRow[]> => {
    const rows = await db
      .select()
      .from(schema.upgrades)
      .orderBy(desc(schema.upgrades.createdAt));

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      product: row.product ?? "monthly",
      status: row.status ?? "pending",
      createdAt: String(row.createdAt),
    }));
  });

const getSubscribers = createServerFn()
  .handler(async (): Promise<SubscriberRow[]> => {
    const rows = await db
      .select()
      .from(schema.subscribers)
      .orderBy(desc(schema.subscribers.createdAt));

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      source: row.source,
      createdAt: String(row.createdAt),
    }));
  });

const activateUpgrade = createServerFn()
  .validator((data: { upgradeId: string }) => data)
  .handler(async ({ data }) => {
    // Find the upgrade
    const [upgrade] = await db
      .select()
      .from(schema.upgrades)
      .where(eq(schema.upgrades.id, data.upgradeId))
      .limit(1);

    if (!upgrade) throw new Error("Upgrade not found");

    // Find user by email
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, upgrade.email))
      .limit(1);

    if (!user) throw new Error("User not found for email: " + upgrade.email);

    const premiumUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // Set user as premium
    await db
      .update(schema.users)
      .set({ isPremium: true, premiumUntil })
      .where(eq(schema.users.id, user.id));

    // Mark upgrade as activated
    await db
      .update(schema.upgrades)
      .set({ status: "activated", userId: user.id })
      .where(eq(schema.upgrades.id, data.upgradeId));

    return { success: true };
  });

const makePremium = createServerFn()
  .validator((data: { userId: string }) => data)
  .handler(async ({ data }) => {
    const premiumUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await db
      .update(schema.users)
      .set({ isPremium: true, premiumUntil })
      .where(eq(schema.users.id, data.userId));
    return { success: true };
  });

const removePremium = createServerFn()
  .validator((data: { userId: string }) => data)
  .handler(async ({ data }) => {
    await db
      .update(schema.users)
      .set({ isPremium: false, premiumUntil: null })
      .where(eq(schema.users.id, data.userId));
    return { success: true };
  });

const makeAdmin = createServerFn()
  .validator((data: { userId: string }) => data)
  .handler(async ({ data }) => {
    await db
      .update(schema.users)
      .set({ isAdmin: true })
      .where(eq(schema.users.id, data.userId));
    return { success: true };
  });

// ── Component ──────────────────────────────────────────────────────────

function Admin() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [usersList, setUsersList] = useState<UserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [upgradesList, setUpgradesList] = useState<UpgradeRow[]>([]);
  const [upgradesLoading, setUpgradesLoading] = useState(false);
  const [subscribersList, setSubscribersList] = useState<SubscriberRow[]>([]);
  const [subscribersLoading, setSubscribersLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<keyof UserRow>("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab === "overview") {
      setStatsLoading(true);
      getOverviewStats().then(setStats).finally(() => setStatsLoading(false));
    }
    if (activeTab === "users") {
      setUsersLoading(true);
      getUsers().then(setUsersList).finally(() => setUsersLoading(false));
    }
    if (activeTab === "upgrades") {
      setUpgradesLoading(true);
      getUpgrades().then(setUpgradesList).finally(() => setUpgradesLoading(false));
    }
    if (activeTab === "subscribers") {
      setSubscribersLoading(true);
      getSubscribers().then(setSubscribersList).finally(() => setSubscribersLoading(false));
    }
  }, [activeTab]);

  const handleAction = async (
    action: "makePremium" | "removePremium" | "makeAdmin",
    userId: string,
  ) => {
    setActionLoading(userId);
    try {
      if (action === "makePremium") await makePremium({ userId });
      if (action === "removePremium") await removePremium({ userId });
      if (action === "makeAdmin") await makeAdmin({ userId });
      // Refresh users
      const updated = await getUsers();
      setUsersList(updated);
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivate = async (upgradeId: string) => {
    setActionLoading(upgradeId);
    try {
      await activateUpgrade({ upgradeId });
      // Refresh both upgrades and users/stats
      const [upgraded, updatedUsers, updatedStats] = await Promise.all([
        getUpgrades(),
        getUsers(),
        getOverviewStats(),
      ]);
      setUpgradesList(upgraded);
      setUsersList(updatedUsers);
      setStats(updatedStats);
    } finally {
      setActionLoading(null);
    }
  };

  const exportCSV = () => {
    const headers = ["Email", "Source", "Date"];
    const rows = subscribersList.map((s) => [s.email, s.source, new Date(s.createdAt).toLocaleDateString()]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `subscribers-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = usersList.filter(
    (u) =>
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      (u.displayName && u.displayName.toLowerCase().includes(search.toLowerCase())),
  );

  const sortedUsers = [...filteredUsers].sort((a, b) => {
    const aVal = a[sortKey];
    const bVal = b[sortKey];
    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return 1;
    if (bVal == null) return -1;
    const cmp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
    return sortDir === "asc" ? cmp : -cmp;
  });

  const handleSort = (key: keyof UserRow) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: "overview", label: "Overview", icon: "📊" },
    { key: "users", label: "Users", icon: "👥" },
    { key: "upgrades", label: "Pending Upgrades", icon: "💎" },
    { key: "subscribers", label: "Subscribers", icon: "📧" },
  ];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
          Admin Dashboard
        </h1>
        <p className="text-[var(--text-secondary)] mt-1">
          Manage users, upgrades, and platform stats.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-[var(--border-color)] overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? "border-[var(--accent)] text-[var(--accent-dark)]"
                : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <OverviewTab stats={stats} loading={statsLoading} />
      )}
      {activeTab === "users" && (
        <UsersTab
          users={sortedUsers}
          loading={usersLoading}
          search={search}
          onSearch={setSearch}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onMakePremium={(id) => handleAction("makePremium", id)}
          onRemovePremium={(id) => handleAction("removePremium", id)}
          onMakeAdmin={(id) => handleAction("makeAdmin", id)}
          actionLoading={actionLoading}
        />
      )}
      {activeTab === "upgrades" && (
        <UpgradesTab
          upgrades={upgradesList}
          loading={upgradesLoading}
          onActivate={handleActivate}
          actionLoading={actionLoading}
        />
      )}
      {activeTab === "subscribers" && (
        <SubscribersTab
          subscribers={subscribersList}
          loading={subscribersLoading}
          onExport={exportCSV}
        />
      )}
    </div>
  );
}

// ── Sub-Components ─────────────────────────────────────────────────────

function OverviewTab({
  stats,
  loading,
}: {
  stats: OverviewStats | null;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl p-6 border border-[var(--border-color)] animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-1/2 mb-3" />
            <div className="h-8 bg-gray-200 rounded w-1/3" />
          </div>
        ))}
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon="👥" label="Total Users" value={stats.totalUsers.toLocaleString()} />
        <StatCard icon="📚" label="Total Books" value={stats.totalBooks.toLocaleString()} />
        <StatCard icon="✨" label="Premium Users" value={stats.premiumUsers.toLocaleString()} />
        <StatCard icon="💎" label="Pending Upgrades" value={stats.pendingUpgrades.toLocaleString()} />
      </div>

      {/* Revenue */}
      <div className="bg-white rounded-xl p-6 border border-[var(--border-color)]">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-2">
          Estimated Monthly Revenue
        </h3>
        <p className="text-3xl font-bold text-[var(--accent-dark)]">
          ${stats.monthlyRevenue.toFixed(2)}
        </p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          {stats.premiumUsers} premium users × $4.99/mo
        </p>
      </div>

      {/* Recent signups */}
      <div className="bg-white rounded-xl p-6 border border-[var(--border-color)]">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-4">
          Recent Signups (Last 7 Days)
        </h3>
        <div className="flex items-end gap-2 h-32">
          {stats.recentSignups.map((day) => {
            const maxCount = Math.max(...stats.recentSignups.map((d) => d.count), 1);
            const height = (day.count / maxCount) * 100;
            return (
              <div
                key={day.date}
                className="flex-1 flex flex-col items-center justify-end gap-1"
              >
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {day.count}
                </span>
                <div
                  className="w-full bg-[var(--accent)]/20 rounded-t"
                  style={{ height: `${Math.max(height, 4)}%`, minHeight: "4px" }}
                />
                <span className="text-[10px] text-[var(--text-secondary)]">
                  {new Date(day.date + "T00:00:00").toLocaleDateString("en-US", {
                    weekday: "short",
                  })}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-white rounded-xl p-6 border border-[var(--border-color)]">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">{icon}</span>
        <span className="text-sm text-[var(--text-secondary)]">{label}</span>
      </div>
      <p className="text-2xl font-bold text-[var(--text-primary)]">{value}</p>
    </div>
  );
}

function UsersTab({
  users,
  loading,
  search,
  onSearch,
  sortKey,
  sortDir,
  onSort,
  onMakePremium,
  onRemovePremium,
  onMakeAdmin,
  actionLoading,
}: {
  users: UserRow[];
  loading: boolean;
  search: string;
  onSearch: (v: string) => void;
  sortKey: keyof UserRow;
  sortDir: "asc" | "desc";
  onSort: (key: keyof UserRow) => void;
  onMakePremium: (id: string) => void;
  onRemovePremium: (id: string) => void;
  onMakeAdmin: (id: string) => void;
  actionLoading: string | null;
}) {
  const SortArrow = ({ column }: { column: keyof UserRow }) => {
    if (sortKey !== column) return <span className="text-gray-300 ml-1">↕</span>;
    return <span className="ml-1">{sortDir === "asc" ? "↑" : "↓"}</span>;
  };

  const Th = ({
    column,
    children,
  }: {
    column: keyof UserRow;
    children: React.ReactNode;
  }) => (
    <th
      className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider cursor-pointer hover:text-[var(--text-primary)] whitespace-nowrap"
      onClick={() => onSort(column)}
    >
      {children}
      <SortArrow column={column} />
    </th>
  );

  return (
    <div>
      <div className="mb-4">
        <input
          type="text"
          placeholder="Search by email, username, or display name..."
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className="w-full max-w-md px-4 py-2 text-sm border border-[var(--border-color)] rounded-lg focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>

      {loading ? (
        <div className="text-center py-12 text-[var(--text-secondary)]">Loading users...</div>
      ) : (
        <div className="bg-white rounded-xl border border-[var(--border-color)] overflow-hidden overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-primary)]">
                <Th column="email">Email</Th>
                <Th column="username">Username</Th>
                <Th column="archetypeId">Archetype</Th>
                <Th column="isPremium">Premium</Th>
                <Th column="isAdmin">Admin</Th>
                <Th column="createdAt">Joined</Th>
                <Th column="booksRead">Books Read</Th>
                <Th column="tbrCount">TBR</Th>
                <Th column="followerCount">Followers</Th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-[var(--text-secondary)]">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="border-b border-[var(--border-color)] hover:bg-[var(--bg-primary)]">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)] truncate max-w-[200px]">
                      {user.email}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {user.displayName || user.username}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {user.archetypeId ? "✓" : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {user.isPremium ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--accent)]/10 text-[var(--accent-dark)]">
                          ✨ Premium
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--text-secondary)]">Free</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {user.isAdmin ? (
                        <span className="text-xs font-medium text-[var(--accent-dark)]">Yes</span>
                      ) : (
                        <span className="text-xs text-[var(--text-secondary)]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] text-xs">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-primary)] font-medium">
                      {user.booksRead}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-primary)] font-medium">
                      {user.tbrCount}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-primary)] font-medium">
                      {user.followerCount}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {!user.isPremium ? (
                          <button
                            onClick={() => onMakePremium(user.id)}
                            disabled={actionLoading === user.id}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-[var(--accent)] rounded-lg hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-50"
                          >
                            Make Premium
                          </button>
                        ) : (
                          <button
                            onClick={() => onRemovePremium(user.id)}
                            disabled={actionLoading === user.id}
                            className="px-2.5 py-1 text-xs font-medium text-[var(--cta)] bg-[var(--cta)]/10 rounded-lg hover:bg-[var(--cta)]/20 transition-colors disabled:opacity-50"
                          >
                            Remove Premium
                          </button>
                        )}
                        {!user.isAdmin && (
                          <button
                            onClick={() => onMakeAdmin(user.id)}
                            disabled={actionLoading === user.id}
                            className="px-2.5 py-1 text-xs font-medium text-[var(--accent-dark)] border border-[var(--accent-dark)] rounded-lg hover:bg-[var(--accent-dark)]/10 transition-colors disabled:opacity-50"
                          >
                            Make Admin
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function UpgradesTab({
  upgrades,
  loading,
  onActivate,
  actionLoading,
}: {
  upgrades: UpgradeRow[];
  loading: boolean;
  onActivate: (id: string) => void;
  actionLoading: string | null;
}) {
  return (
    <div>
      {loading ? (
        <div className="text-center py-12 text-[var(--text-secondary)]">Loading upgrades...</div>
      ) : (
        <div className="bg-white rounded-xl border border-[var(--border-color)] overflow-hidden overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-primary)]">
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Email
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Product
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Status
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {upgrades.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-[var(--text-secondary)]">
                    No pending upgrades.
                  </td>
                </tr>
              ) : (
                upgrades.map((upgrade) => (
                  <tr
                    key={upgrade.id}
                    className={`border-b border-[var(--border-color)] hover:bg-[var(--bg-primary)] ${
                      upgrade.status !== "pending" ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                      {upgrade.email}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--accent)]/10 text-[var(--accent-dark)]">
                        {upgrade.product === "yearly" ? "📅 Yearly" : "📅 Monthly"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] text-xs">
                      {new Date(upgrade.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          upgrade.status === "pending"
                            ? "bg-yellow-50 text-yellow-700"
                            : upgrade.status === "activated"
                              ? "bg-green-50 text-green-700"
                              : "bg-red-50 text-red-700"
                        }`}
                      >
                        {upgrade.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {upgrade.status === "pending" && (
                        <button
                          onClick={() => onActivate(upgrade.id)}
                          disabled={actionLoading === upgrade.id}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                        >
                          {actionLoading === upgrade.id ? "Activating..." : "Activate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SubscribersTab({
  subscribers,
  loading,
  onExport,
}: {
  subscribers: SubscriberRow[];
  loading: boolean;
  onExport: () => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-[var(--text-secondary)]">
          {subscribers.length} subscriber{subscribers.length !== 1 ? "s" : ""}
        </p>
        <button
          onClick={onExport}
          disabled={subscribers.length === 0}
          className="px-4 py-2 text-sm font-medium text-white bg-[var(--accent)] rounded-lg hover:bg-[var(--accent-dark)] transition-colors disabled:opacity-50"
        >
          Export CSV
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-[var(--text-secondary)]">Loading subscribers...</div>
      ) : (
        <div className="bg-white rounded-xl border border-[var(--border-color)] overflow-hidden overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-primary)]">
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Email
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Source
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase">
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {subscribers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-12 text-center text-[var(--text-secondary)]">
                    No subscribers yet.
                  </td>
                </tr>
              ) : (
                subscribers.map((sub) => (
                  <tr key={sub.id} className="border-b border-[var(--border-color)] hover:bg-[var(--bg-primary)]">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                      {sub.email}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--accent)]/10 text-[var(--accent-dark)] capitalize">
                        {sub.source.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] text-xs">
                      {new Date(sub.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
