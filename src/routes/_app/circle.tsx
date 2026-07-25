import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import {
  getFollowing,
  getFollowers,
  getSimilarReaders,
  getReceivedShares,
  getUserShares,
  type UserCardInfo,
  type TBRShareMeta,
} from "~/lib/social-fns";
import { UserCard } from "~/components/UserCard";

export const Route = createFileRoute("/_app/circle")({
  component: Circle,
});

// ── Section wrapper ────────────────────────────────────────────────────

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b border-[var(--border-color)] bg-[var(--bg-primary)] flex items-center gap-2">
        <span className="text-lg">{icon}</span>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

// ── Time ago helper ────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  const diffWk = Math.floor(diffDay / 7);
  if (diffWk < 4) return `${diffWk}w ago`;
  return new Date(dateStr).toLocaleDateString();
}

// ── Page Component ─────────────────────────────────────────────────────

function Circle() {
  const [following, setFollowing] = useState<UserCardInfo[]>([]);
  const [followers, setFollowers] = useState<UserCardInfo[]>([]);
  const [similarReaders, setSimilarReaders] = useState<(UserCardInfo & { overlapCount: number })[]>([]);
  const [receivedShares, setReceivedShares] = useState<TBRShareMeta[]>([]);
  const [yourShares, setYourShares] = useState<TBRShareMeta[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [followingRes, followersRes, similarRes, receivedRes, yourRes] =
        await Promise.all([
          getFollowing({}),
          getFollowers({}),
          getSimilarReaders(),
          getReceivedShares(),
          getUserShares({}),
        ]);
      setFollowing(followingRes);
      setFollowers(followersRes);
      setSimilarReaders(similarRes);
      setReceivedShares(receivedRes);
      setYourShares(yourRes);
    } catch (e: unknown) {
      console.error("Failed to load circle data:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFollowChange = (userId: string, nowFollowing: boolean) => {
    if (nowFollowing) {
      // Move from similar to following
      const user = similarReaders.find((u) => u.id === userId);
      if (user) {
        setSimilarReaders((prev) => prev.filter((u) => u.id !== userId));
        setFollowing((prev) => [user, ...prev]);
      }
    } else {
      setFollowing((prev) => prev.filter((u) => u.id !== userId));
    }
  };

  const handleUnfollow = (userId: string) => {
    setFollowing((prev) => prev.filter((u) => u.id !== userId));
  };

  const copyShareLink = (shareId: string) => {
    const url = `${window.location.origin}/shared-tbr/${shareId}`;
    navigator.clipboard.writeText(url).catch(() => {
      // Fallback
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">Circle</h1>
        <p className="mt-1 text-[var(--text-secondary)]">
          Connect with readers who share your reading style.
        </p>
      </div>

      {loading && (
        <div className="bg-white rounded-xl p-6 border border-[var(--border-color)] shadow-sm">
          <div className="text-center py-16 text-[var(--text-secondary)]/60">
            <div className="animate-pulse text-5xl mb-4">👥</div>
            <p className="text-lg">Loading your circle...</p>
          </div>
        </div>
      )}

      {!loading && (
        <>
          {/* Your Circle — Following */}
          <Section title="Your Circle" icon="👥">
            {following.length === 0 ? (
              <div className="text-center py-8 text-[var(--text-secondary)]/60">
                <p>You&apos;re not following anyone yet.</p>
                <p className="text-sm mt-1">
                  Find kindred readers below and start building your circle!
                </p>
              </div>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                {following.map((u) => (
                  <UserCard
                    key={u.id}
                    user={u}
                    isFollowing
                    onFollowChange={(_, following) => {
                      if (!following) handleUnfollow(u.id);
                    }}
                  />
                ))}
              </div>
            )}
          </Section>

          {/* Following You */}
          <Section title="Following You" icon="💚">
            {followers.length === 0 ? (
              <div className="text-center py-8 text-[var(--text-secondary)]/60">
                <p>No one follows you yet.</p>
                <p className="text-sm mt-1">
                  Share your TBR and reading style to attract kindred book souls!
                </p>
              </div>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                {followers.map((u) => {
                  const isMutual = following.some((f) => f.id === u.id);
                  return (
                    <UserCard
                      key={u.id}
                      user={u}
                      isFollowing={isMutual}
                      onFollowChange={handleFollowChange}
                    />
                  );
                })}
              </div>
            )}
          </Section>

          {/* Kindred Readers */}
          <Section title="Kindred Readers" icon="✨">
            {similarReaders.length === 0 ? (
              <div className="text-center py-8 text-[var(--text-secondary)]/60">
                <p>No similar readers found yet.</p>
                <p className="text-sm mt-1">
                  {followers.length === 0 && following.length === 0
                    ? "Assign an archetype and explore to find readers with shared tastes."
                    : "Check back as more readers join StoryCircle!"}
                </p>
              </div>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                {similarReaders.map((u) => (
                  <div key={u.id} className="flex-shrink-0 relative">
                    <UserCard
                      user={u}
                      isFollowing={false}
                      onFollowChange={handleFollowChange}
                    />
                    <span className="absolute top-2 right-2 bg-[var(--bg-primary)] text-[var(--text-secondary)] text-xs font-medium px-2 py-0.5 rounded-full border border-[var(--border-color)]">
                      {u.overlapCount} shared
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Shared TBRs (received) */}
          <Section title="Shared TBRs" icon="📋">
            {receivedShares.length === 0 ? (
              <div className="text-center py-8 text-[var(--text-secondary)]/60">
                <p>No shared TBRs yet.</p>
                <p className="text-sm mt-1">
                  When someone in your circle shares their TBR with you, it&apos;ll show up here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {receivedShares.map((share) => (
                  <div
                    key={share.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-primary)]/50 hover:bg-[var(--bg-primary)]-dark/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-2xl flex-shrink-0">
                        {share.sharedByArchetypeEmoji ?? "📋"}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {share.sharedByDisplayName || share.sharedByUsername}
                          &apos;s TBR
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {share.bookCount} books · {timeAgo(share.createdAt)}
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/shared-tbr/$shareId"
                      params={{ shareId: share.id }}
                      className="flex-shrink-0 ml-3 px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-dark)] transition-colors"
                    >
                      View
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Your Shares */}
          <Section title="Your Shares" icon="📤">
            {yourShares.length === 0 ? (
              <div className="text-center py-8 text-[var(--text-secondary)]/60">
                <p>You haven&apos;t shared your TBR yet.</p>
                <p className="text-sm mt-1">
                  Go to your TBR page and click &quot;Share TBR&quot; to create your first share!
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {yourShares.map((share) => (
                  <div
                    key={share.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-primary)]/50 hover:bg-[var(--bg-primary)]-dark/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {share.title || "Untitled Share"}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {share.bookCount} books · {timeAgo(share.createdAt)}
                        {share.sharedWithId ? " · Private" : " · Public"}
                      </p>
                    </div>
                    <button
                      onClick={() => copyShareLink(share.id)}
                      className="flex-shrink-0 ml-3 px-3 py-1.5 rounded-full bg-[var(--bg-primary)]-dark text-[var(--text-primary)] text-xs font-medium hover:bg-[var(--accent)] hover:text-white transition-colors"
                    >
                      Copy Link
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
