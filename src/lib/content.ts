// Every word and link on the site.

/** Where the site lives on its host: empty at the root of a domain, "/Arins-Portfolio" on GitHub Pages. */
export const base = process.env.NEXT_PUBLIC_BASE ?? "";


export const me = {
  name: "Arin Kaushik",
  line: "I'm a player who builds things.",
  about: "Operations analyst who builds AI tools and automations. My work, told through the games I love.",
  email: "arin117kaushik@gmail.com",
  github: "https://github.com/Arin117Kaushik",
  linkedin: "https://linkedin.com/in/arinkaushik",
  resume: `${base}/arin-kaushik-resume.pdf`,
};

export type WorldId = "west" | "city" | "armoury" | "nest" | "camp";

/** The menu at the ring. */
export const menu: { id: WorldId; name: string; where: string; line: string }[] = [
  { id: "west", name: "About", where: "The West", line: "Who I am, what I do and what I do off the clock." },
  { id: "city", name: "Work", where: "Night City", line: "Three projects and what changed because of them." },
  { id: "armoury", name: "Skills", where: "The Armoury", line: "What I reach for, and what I can do with it." },
  { id: "nest", name: "Experience", where: "Hallownest", line: "Where I have been, and where I want to go next." },
  { id: "camp", name: "Contact", where: "The camp", line: "Email, LinkedIn, GitHub and my resume." },
];

export const worlds: { id: Exclude<WorldId, "camp">; name: string; holds: string }[] = [
  { id: "west", name: "The West", holds: "About" },
  { id: "city", name: "Night City", holds: "Work" },
  { id: "armoury", name: "The Armoury", holds: "Skills" },
  { id: "nest", name: "Hallownest", holds: "Experience" },
];

/** The three spreads of the book. */
export type Chapter = { name: string; line: string; facts: [string, string][] };
export const about: Chapter[] = [
  { name: "Who I am", line: "I'm an operations analyst who builds AI tools. If a job is slow and repetitive, I'd rather build something that does it.", facts: [["Based in", "Rajasthan, India"], ["Studied", "BCA, in Alwar"], ["Working", "Since 2024"]] },
  { name: "What I do", line: "I put AI on real work: reading documents, sorting messy data and pulling tasks out of busy chats.", facts: [["Field", "AI operations and automation"], ["Good at", "Taking manual work off a team"], ["Tools", "Claude Code, Python, n8n"]] },
  { name: "Off the clock", line: "I love games for the worlds in them. I also built a player for singing along to Japanese songs.", facts: [["Playing", "The games in here"], ["Watching", "Frieren"], ["Singing", "Anime songs"]] },
];

/** Something in a scene that opens a card. */
export type Item = {
  id: string;
  world: "city" | "armoury" | "nest";
  object: string; // the thing in the scene that holds it
  name: string;
  line: string;
  facts: [string, string][];
  href?: string;
  sign?: { over: string; line: string }; // the few words a billboard has room for
};

const git = me.github;
export const projects: Item[] = [
  { id: "c1", world: "city", object: "First billboard", name: "Substack Skills", href: `${git}/substack-skills`,
    sign: { over: "For people who write", line: "11 skills that help an AI write for Substack" },
    line: "11 skills that teach an AI assistant to write, plan and publish for Substack. Nothing goes out until the writer says yes.",
    facts: [["Role", "I designed and built it"], ["Tools", "Claude Code, Python"], ["Works in", "Claude Code, Codex, OpenClaw, Antigravity"], ["Year", "2026"]] },
  { id: "c2", world: "city", object: "Second billboard", name: "Sniply", href: `${git}/Sniply`,
    sign: { over: "On your computer and your phone", line: "The exact clip, without the whole video" },
    line: "Cuts an exact clip from a YouTube video without downloading the whole thing. A 30 second clip in 1080p takes about 15 seconds.",
    facts: [["Role", "I designed and built it"], ["Tools", "Python, ffmpeg, Android"], ["Runs on", "Computer and Android"], ["Year", "2026"]] },
  { id: "c3", world: "city", object: "Third billboard", name: "Work Hub", href: `${git}/work-hub`,
    sign: { over: "For busy group chats", line: "Finds the tasks hiding in WhatsApp" },
    line: "Reads busy work groups on WhatsApp, turns voice notes into text and lists the tasks and replies I owe. It runs on my own computer.",
    facts: [["Role", "I designed and built it"], ["Tools", "Python, Claude, Whisper"], ["Checks", "Every 30 minutes"], ["Year", "2026"]] },
];
export const skills: Item[] = [
  { id: "a1", world: "armoury", object: "Sword", name: "Claude Code", line: "What I reach for first. I build my own skills, plugins, hooks and MCP servers.", facts: [["Used for", "Substack Skills, 11 skills in one plugin"]] },
  { id: "a2", world: "armoury", object: "Spear", name: "Python", line: "For anything that has to run on its own and keep running.", facts: [["Used for", "Sniply, Work Hub and a candidate sourcing pipeline"], ["With", "Pandas, Playwright, ffmpeg"]] },
  { id: "a3", world: "armoury", object: "Shield", name: "Data", line: "Reports people can trust, from the raw export to the dashboard.", facts: [["Used for", "Sales dashboards on 500+ leads a day"], ["With", "SQL, Sheets, Power BI"]] },
  { id: "a4", world: "armoury", object: "Bow", name: "Automation", line: "Work that gets done without anyone sitting there doing it.", facts: [["Used for", "Checking 250+ vehicle registrations every week"], ["With", "n8n, Apps Script, REST APIs"]] },
  { id: "a5", world: "armoury", object: "Fists", name: "Operations", line: "Setting up how a team works, then writing it down so it lasts.", facts: [["Used for", "An agency's operations, set up from zero"], ["With", "Odoo, Notion, Slack"]] },
  { id: "a6", world: "armoury", object: "Rail gun", name: "Language models", line: "Getting a model to read what a person would otherwise have to.", facts: [["Used for", "Sorting 600+ open cases into 80 categories"], ["With", "Claude API, Gemini API, Whisper"]] },
];
// the second fact is the dates: the scene shows them beside the name
export const roles: Item[] = [
  { id: "n1", world: "nest", object: "The tent", name: "Reside Network", line: "I rebuilt the reporting from raw data to dashboard. Reviewing how each salesperson was doing took half the time, with 30% fewer errors.", facts: [["Role", "Data Analyst"], ["Dates", "Jun 2024 to Nov 2025"], ["Where", "Real estate, Gurgaon"]] },
  { id: "n2", world: "nest", object: "The lamp", name: "OneVahan", line: "I built a pipeline that checks 250+ vehicle registrations every week, saving 3+ hours of looking them up by hand.", facts: [["Role", "Sales Ops and CX Analyst"], ["Dates", "Dec 2025 to May 2026"], ["Where", "Vehicle registration, Noida"]] },
  { id: "n3", world: "nest", object: "The shop", name: "Bread Collective", line: "I set up the agency's operations from zero, and built the cost sheet and research behind the pitch for a Google Play event in Mumbai.", facts: [["Role", "Operations and Growth"], ["Dates", "May 2026 to Sep 2026"], ["Where", "Experiential marketing, New Delhi"]] },
  { id: "n4", world: "nest", object: "The bench", name: "What's next", line: "I'm looking for an AI operations or automation role, on a team with manual work it wants gone.", facts: [["Right now", "Running Instagram for Levitate, a music label, since Jul 2026"], ["Based in", "Rajasthan, India"]] },
];
export const items: Item[] = [...projects, ...skills, ...roles];

export const workCredits = "The scene is from Frieren: Beyond Journey's End, by Kanehito Yamada, Tsukasa Abe and Madhouse, with music by Evan Call. All rights are theirs.";
export const credits = "I love video games, so I built this out of my favourites. Red Dead Redemption 2, Cyberpunk 2077, Hades and Hollow Knight, with their footage and music, belong to Rockstar Games, CD Projekt Red, Supergiant Games and Team Cherry. All rights are theirs. The ring on the way in is my nod to Halo, with Halo's music, which belongs to Microsoft, and pictures from NASA and ESO/S. Brunier.";
