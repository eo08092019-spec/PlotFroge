const AFFILIATE_TAG = "storycirle-21";

/**
 * Build a URL-encoded search string for Amazon.
 * Returns an Amazon search URL with the affiliate tag.
 */
export function getAmazonSearchUrl(title: string, author: string): string {
  const q = [title, author].filter(Boolean).join(" ");
  return `https://www.amazon.com/s?k=${encodeURIComponent(q)}&tag=${AFFILIATE_TAG}`;
}

/**
 * Build an Amazon book search URL scoped to the Books department.
 * Returns a more targeted search URL with the affiliate tag.
 */
export function getAmazonBookUrl(title: string, author: string): string {
  const q = [title, author].filter(Boolean).join(" ");
  return `https://www.amazon.com/s?k=${encodeURIComponent(q)}&i=stripbooks&tag=${AFFILIATE_TAG}`;
}

/**
 * Build an Amazon Kindle Unlimited search link for a given author.
 */
export function getKindleUnlimitedUrl(title: string, author: string): string {
  const q = [title, author].filter(Boolean).join(" ");
  return `https://www.amazon.com/s?k=${encodeURIComponent(q)}&i=digital-text&rh=n%3A154606011&tag=${AFFILIATE_TAG}`;
}

/**
 * Ensures a given Amazon URL carries the affiliate tag.
 * If the URL is already tagged, it is returned as-is.
 * If it lacks the tag, `&tag=storycirle-21` is appended.
 */
export function isAffiliateLink(url: string): string {
  if (!url.includes("amazon.")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.has("tag")) return url;
    parsed.searchParams.set("tag", AFFILIATE_TAG);
    return parsed.toString();
  } catch {
    // If URL parsing fails, append the tag naïvely
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}tag=${AFFILIATE_TAG}`;
  }
}

/**
 * The FTC-required disclosure text for affiliate links.
 * Use this wherever affiliate links appear on the page.
 */
export const FTC_DISCLOSURE =
  "As an Amazon Associate we earn from qualifying purchases.";

export const FTC_FOOTER_DISCLOSURE =
  "As an Amazon Associate, StoryCircle earns from qualifying purchases.";
