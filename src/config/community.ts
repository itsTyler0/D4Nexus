/** Channels in the Community tab. Every class also gets a chat of its own, so new classes need no entry here. */
export interface Channel { id: string; name: string; about: string; /** Only admins can start threads; anyone signed in can reply. */ staff?: boolean; classId?: string }
export const CHANNEL_GROUPS: { title: string; classes?: boolean; channels: Channel[] }[] = [
  { title: "Sanctuary", channels: [
    { id: "general", name: "General chat", about: "Anything about Diablo IV." },
    { id: "trading", name: "Trading", about: "Buy, sell and swap with in-game gold and items. Real-money offers are removed." },
    { id: "news", name: "News and updates", about: "Announcements from the D4Nexus team. Reply to discuss them.", staff: true },
    { id: "looking-for-group", name: "Looking for group", about: "Find people for bosses, dungeons and leveling. Say your Torment tier and region." },
    { id: "battletags", name: "BattleTags", about: "Share your BattleTag to add friends. Anyone on the internet can read it here." },
    { id: "how-to-trade", name: "How to trade", about: "Questions and guides about trading safely." },
    { id: "events", name: "In-game events", about: "World bosses, Helltides and seasonal events." },
  ] },
  { title: "Classes and builds", classes: true, channels: [
    { id: "player-builds", name: "Player-made builds", about: "Post your own build and get feedback." },
    { id: "leveling-guides", name: "Leveling guides and tips", about: "The fastest ways to 60 and beyond." },
  ] },
];
export const classChannel = (c: { id: string; name: string }): Channel => ({ id: `class-${c.id}`, name: `${c.name} chat`, about: `Builds, gear and questions for ${c.name} players.`, classId: c.id });
export const LIMITS = { title: 120, body: 8000, reason: 300 } as const;
