import { useState } from "react";
import { followUser, unfollowUser, type UserCardInfo } from "~/lib/social-fns";

interface Props {
  user: UserCardInfo;
  isFollowing?: boolean;
  onFollowChange?: (userId: string, following: boolean) => void;
  showFollowButton?: boolean;
}

const ARCHETYPE_COLORS: Record<string, string> = {
  sage: "bg-[var(--accent)] text-white",
  rose: "bg-[var(--cta)] text-white",
  brown: "bg-[var(--footer-bg)] text-[var(--footer-text)]",
  amber: "bg-amber-100 text-amber-800",
  indigo: "bg-indigo-100 text-indigo-800",
  teal: "bg-teal-100 text-teal-800",
};

function getAvatarBg(color: string | null): string {
  switch (color) {
    case "sage":
      return "bg-[var(--accent)]/20 text-[var(--accent-dark)]";
    case "rose":
      return "bg-[var(--cta)]/20 text-[var(--cta)]";
    case "brown":
      return "bg-[var(--footer-bg)]/20 text-[var(--text-primary)]";
    default:
      return "bg-[var(--accent)]/20 text-[var(--accent-dark)]";
  }
}

export function UserCard({
  user,
  isFollowing: initialFollowing = false,
  onFollowChange,
  showFollowButton = true,
}: Props) {
  const [following, setFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayName = user.displayName || user.username;
  const initial = displayName.charAt(0).toUpperCase();
  const avatarBg = getAvatarBg(user.archetypeColor);

  const handleToggleFollow = async () => {
    setLoading(true);
    setError(null);
    try {
      if (following) {
        await unfollowUser({ targetUserId: user.id });
        setFollowing(false);
        onFollowChange?.(user.id, false);
      } else {
        await followUser({ targetUserId: user.id });
        setFollowing(true);
        onFollowChange?.(user.id, true);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Something went wrong";
      setError(msg);
      setTimeout(() => setError(null), 3000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-shrink-0 w-44 bg-white rounded-xl border border-[var(--border-color)] shadow-sm p-4 flex flex-col items-center text-center relative">
      {/* Avatar */}
      <div
        className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-semibold ${avatarBg}`}
      >
        {initial}
      </div>

      {/* Name */}
      <p className="mt-2 text-sm font-medium text-[var(--text-primary)] truncate w-full">
        {displayName}
      </p>
      <p className="text-xs text-[var(--text-secondary)]/60 truncate w-full">
        @{user.username}
      </p>

      {/* Archetype badge */}
      {user.archetypeName && user.archetypeEmoji && (
        <span
          className={`mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
            ARCHETYPE_COLORS[user.archetypeColor ?? "sage"] ?? "bg-[var(--accent)]/20 text-[var(--accent-dark)]"
          }`}
        >
          {user.archetypeEmoji} {user.archetypeName}
        </span>
      )}

      {/* Stats */}
      <div className="flex items-center gap-3 mt-3 text-xs text-[var(--text-secondary)]">
        <span title={`${user.booksRead} books read`}>
          📚 {user.booksRead}
        </span>
        <span title={`${user.tbrCount} books in TBR`}>
          📋 {user.tbrCount}
        </span>
      </div>

      {/* Follow/Unfollow button */}
      {showFollowButton && (
        <button
          onClick={handleToggleFollow}
          disabled={loading}
          className={`mt-3 w-full px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            following
              ? "bg-[var(--bg-primary)]-dark text-[var(--text-secondary)] hover:bg-[var(--cta)]/10 hover:text-[var(--cta)]"
              : "bg-[var(--accent)] text-white hover:bg-[var(--accent-dark)]"
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {loading ? "..." : following ? "Unfollow" : "Follow"}
        </button>
      )}

      {/* Error toast */}
      {error && (
        <p className="mt-1 text-xs text-[var(--cta)]">{error}</p>
      )}
    </div>
  );
}
