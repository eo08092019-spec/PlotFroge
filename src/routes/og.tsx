import { createFileRoute } from "@tanstack/react-router";

interface OgSearch {
  type?: string;
  name?: string;
  emoji?: string;
  months?: string;
}

export const Route = createFileRoute("/og")({
  loader: ({ location }) => {
    const raw = new URLSearchParams(location.searchStr || "");
    return {
      type: raw.get("type") || "quiz",
      name: raw.get("name") || "",
      emoji: raw.get("emoji") || "📚",
      months: raw.get("months") || "",
    } as OgSearch;
  },
  component: OgCard,
});

const ARCHETYPE_DATA: Record<string, { emoji: string; name: string }> = {
  "The Compulsive World-Builder": { emoji: "🌍", name: "The Compulsive World-Builder" },
  "The Mood Reader": { emoji: "🌊", name: "The Mood Reader" },
  "The Completionist": { emoji: "✅", name: "The Completionist" },
  "The Genre Devotee": { emoji: "🔍", name: "The Genre Devotee" },
  "The Night Owl Reader": { emoji: "🦉", name: "The Night Owl Reader" },
  "The Armchair Adventurer": { emoji: "🧳", name: "The Armchair Adventurer" },
};

function OgCard() {
  const search = Route.useLoaderData();
  const type = search.type || "quiz";
  const name = search.name || "";
  const emoji = search.emoji || "📚";
  const months = search.months || "";

  let title = "";
  let subtitle = "Discover your reading archetype on StoryCircle";
  let displayEmoji = emoji;

  if (type === "archetype" && name) {
    const data = ARCHETYPE_DATA[name];
    if (data) {
      title = `I'm a ${data.name}`;
      displayEmoji = data.emoji;
    } else {
      title = `I'm a ${name}`;
    }
  } else if (type === "tbr" && months) {
    title = `My TBR will take ${months} month${months !== "1" ? "s" : ""} to finish`;
    displayEmoji = "⏱️";
    subtitle = "How long will yours take? Calculate on StoryCircle";
  } else {
    title = "What's your reading archetype?";
    displayEmoji = "📚";
    subtitle = "Take the free quiz on StoryCircle and discover your reader DNA";
  }

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title} — StoryCircle`}</title>
        <style>{`
          *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: #E0E6E2;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 1200px;
            height: 630px;
            overflow: hidden;
          }
          .card {
            width: 1120px;
            height: 550px;
            background: #FFFFFF;
            border-radius: 32px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 60px 80px;
            text-align: center;
            box-shadow: 0 20px 60px rgba(0,0,0,0.08);
            position: relative;
            overflow: hidden;
          }
          .card::before {
            content: '';
            position: absolute;
            top: -100px;
            right: -100px;
            width: 300px;
            height: 300px;
            background: rgba(137, 165, 190, 0.08);
            border-radius: 50%;
          }
          .card::after {
            content: '';
            position: absolute;
            bottom: -80px;
            left: -80px;
            width: 240px;
            height: 240px;
            background: rgba(241, 225, 138, 0.10);
            border-radius: 50%;
          }
          .emoji {
            font-size: 120px;
            line-height: 1;
            margin-bottom: 24px;
            position: relative;
            z-index: 1;
          }
          h1 {
            font-family: 'Playfair Display', Georgia, serif;
            font-size: 52px;
            font-weight: 700;
            color: #546874;
            line-height: 1.2;
            position: relative;
            z-index: 1;
            max-width: 900px;
          }
          .subtitle {
            font-size: 24px;
            color: #758EA3;
            margin-top: 16px;
            position: relative;
            z-index: 1;
          }
          .footer {
            position: absolute;
            bottom: 40px;
            left: 0;
            right: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            font-size: 20px;
            color: #546874;
            z-index: 1;
          }
          .footer .logo-icon {
            font-size: 28px;
          }
          .footer .logo-text {
            font-family: 'Playfair Display', Georgia, serif;
            font-weight: 600;
          }
        `}</style>
      </head>
      <body>
        <div className="card">
          <div className="emoji">{displayEmoji}</div>
          <h1>{title}</h1>
          <p className="subtitle">{subtitle}</p>
          <div className="footer">
            <span className="logo-icon">📖</span>
            <span className="logo-text">StoryCircle</span>
          </div>
        </div>
      </body>
    </html>
  );
}
