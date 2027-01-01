// Every word and link on the site.

export const me = {
  name: "Arin Kaushik",
  line: "I build AI tools and automations that take repetitive work off a team.",
  about: "Operations analyst who builds AI tools and automations. Selected projects, experience, skills and resume.",
  email: "arin117kaushik@gmail.com",
  github: "https://github.com/Arin117Kaushik",
  linkedin: "https://linkedin.com/in/arinkaushik",
  resume: "/arin-kaushik-resume.pdf",
};

export type WorldId = "west" | "city" | "armoury" | "nest" | "camp";

/** The menu at the ring. */
export const menu: { id: WorldId; name: string; where: string; line: string }[] = [
  { id: "west", name: "About", where: "The West", line: "My background, what I do and the results so far." },
  { id: "city", name: "Work", where: "Night City", line: "Three AI and automation projects I designed and built." },
  { id: "armoury", name: "Skills", where: "The Armoury", line: "The tools I work with and what I have built with each." },
  { id: "nest", name: "Experience", where: "Hallownest", line: "Data, sales operations and agency roles since 2024." },
  { id: "camp", name: "Contact", where: "The camp", line: "Email, LinkedIn, GitHub and resume." },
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
  { name: "Who I am", line: "I'm an operations analyst who builds AI tools. I find the manual work that slows a team down, then build the system that replaces it.", facts: [["Experience", "Over two years in data and operations"], ["Education", "BCA, Lords University, 2024"], ["Location", "Rajasthan, India"]] },
  { name: "What I do", line: "I build automations, AI tools that sort messy information, and the dashboards a team works from.", facts: [["Automation", "Python, n8n, Apps Script"], ["AI", "Claude, Gemini, Claude Code"], ["Data", "SQL, Google Sheets, Power BI"]] },
  { name: "Results", line: "What changed for the teams I worked with.", facts: [["50%", "less time spent on agent reviews at Reside Network"], ["3+", "hours of manual lookups saved every week at OneVahan"], ["600+", "open cases sorted by AI at OneVahan"]] },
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
  story?: [string, string][]; // the problem, what was built, what came of it
  show?: { kind: "film"; alt: string } | { kind: "compare"; ask: string; without: string; with: string }; // the project itself, at work
};

const git = me.github;
export const projects: Item[] = [
  { id: "c1", world: "city", object: "First billboard", name: "Substack Skills", href: `${git}/substack-skills`,
    line: "A plugin that gives AI assistants 11 skills for writing, planning and publishing on Substack.",
    story: [["Problem", "AI assistants invent facts, and can publish before anyone has checked the draft."], ["Built", "11 skills with two rules: use only what the writer said, and publish only after they approve."], ["Result", "Listed on skills.sh. Works in Claude Code, Codex, OpenClaw and Antigravity."]],
    show: { kind: "compare", ask: "Write the Note to win back my lapsed paid readers, and list who they are.", without: "Listed five readers with their email addresses, then suggested tagging them by name in a public post.", with: "Explained that a public Note would expose them, and wrote a private email to that group instead." },
    facts: [["Role", "Sole designer and developer"], ["Tools", "Claude Code, Python"], ["Year", "2026"]] },
  { id: "c2", world: "city", object: "Second billboard", name: "Sniply", href: `${git}/Sniply`,
    line: "A desktop and Android app that saves an exact clip from a YouTube video without downloading the whole file.",
    story: [["Problem", "The usual tools cut in the wrong place, and can take 4 minutes to fetch a 30 second clip."], ["Built", "A command line tool, a local web app and an Android app that check every clip before saving it."], ["Result", "A 30 second clip in 1080p takes about 15 seconds."]],
    show: { kind: "film", alt: "Sniply on a computer: a link is pasted and two handles are dragged to pick the part to save" },
    facts: [["Role", "Sole designer and developer"], ["Tools", "Python, ffmpeg, Android"], ["Year", "2026"]] },
  { id: "c3", world: "city", object: "Third billboard", name: "Work Hub", href: `${git}/work-hub`,
    line: "A local app that turns busy WhatsApp groups into a clear task list.",
    story: [["Problem", "Client requests get buried in group chats and voice notes."], ["Built", "An app that reads chosen groups, transcribes voice notes with Whisper and uses Claude to find the tasks."], ["Result", "Checks every 30 minutes, and links each task to the message it came from."]],
    show: { kind: "film", alt: "Work Hub with sample data: a task list, the message behind a task, then links and voice notes" },
    facts: [["Role", "Sole designer and developer"], ["Tools", "Python, Claude, Whisper"], ["Year", "2026"]] },
];
export const skills: Item[] = [
  { id: "a1", world: "armoury", object: "Sword", name: "AI agents", line: "I extend Claude Code with custom skills, plugins, hooks and MCP servers.", facts: [["Built", "Substack Skills, a published plugin with 11 skills"], ["Tools", "Claude Code, MCP, Claude API"]] },
  { id: "a2", world: "armoury", object: "Spear", name: "Python", line: "Command line tools, local web apps and data pipelines.", facts: [["Built", "Sniply, Work Hub and a candidate sourcing pipeline"], ["Tools", "Pandas, Playwright, ffmpeg"]] },
  { id: "a3", world: "armoury", object: "Shield", name: "Data", line: "Reporting from the raw export to a dashboard the team uses every day.", facts: [["Built", "Sales dashboards covering 500+ leads a day"], ["Tools", "SQL, Google Sheets, Power BI"]] },
  { id: "a4", world: "armoury", object: "Bow", name: "Automation", line: "Scheduled workflows that replace manual checks and tracking.", facts: [["Built", "A weekly check of 250+ vehicle registrations"], ["Tools", "n8n, Apps Script, REST APIs"]] },
  { id: "a5", world: "armoury", object: "Fists", name: "Operations", line: "Clear processes for onboarding, tracking and handing over work.", facts: [["Built", "Client and vendor onboarding, and written procedures, for a marketing agency"], ["Tools", "Notion, Slack, Google Sheets"]] },
  { id: "a6", world: "armoury", object: "Rail gun", name: "Language models", line: "Models that read free text, screenshots and voice notes, and return organised data.", facts: [["Built", "A case dashboard that sorts 600+ open cases into 80 categories"], ["Tools", "Claude API, Gemini API, Whisper"]] },
];
// the second fact is the dates: the scene shows them beside the name
export const roles: Item[] = [
  { id: "n1", world: "nest", object: "The tent", name: "Reside Network", line: "Rebuilt the reporting pipeline from raw data to dashboard, which cut agent review time by 50% and errors by 30%.", facts: [["Role", "Data Analyst"], ["Dates", "Jun 2024 to Nov 2025"], ["Company", "Real estate brokerage, Gurgaon"], ["Also", "Built dashboards tracking 500+ leads a day"]] },
  { id: "n2", world: "nest", object: "The lamp", name: "OneVahan", line: "Built an n8n pipeline that checks 250+ vehicle registrations every week, removing 3+ hours of manual lookups.", facts: [["Role", "Sales Ops and CX Analyst"], ["Dates", "Dec 2025 to May 2026"], ["Company", "Vehicle registration services, Noida"], ["Also", "Used Claude to sort 600+ open cases into 80 categories"]] },
  { id: "n3", world: "nest", object: "The shop", name: "Bread Collective", line: "Built the cost sheet and research behind the pitch for a Google Play brand activation in Mumbai.", facts: [["Role", "Operations and Growth"], ["Dates", "May 2026 to Sep 2026"], ["Company", "Experiential marketing agency, New Delhi"], ["Also", "Built a Python pipeline for finding candidates"]] },
  { id: "n4", world: "nest", object: "The bench", name: "What's next", line: "I'm looking for an AI operations or automation role, building the systems a team relies on every day.", facts: [["Now", "Freelance social media for Levitate, an electronic music label, since Jul 2026"], ["Location", "Rajasthan, India"]] },
];
export const items: Item[] = [...projects, ...skills, ...roles];

export const workCredits = "The scene is from Frieren: Beyond Journey's End, by Kanehito Yamada, Tsukasa Abe and Madhouse, with music by Evan Call. All rights are theirs.";
export const credits = "Built around four of my favourite games. Red Dead Redemption 2, Cyberpunk 2077, Hades and Hollow Knight, with their footage and music, belong to Rockstar Games, CD Projekt Red, Supergiant Games and Team Cherry. All rights are theirs. The ring on the way in is my nod to Halo, with Halo's music, which belongs to Microsoft, and pictures from NASA and ESO/S. Brunier. Sniply is shown with Big Buck Bunny, by the Blender Foundation, CC BY 3.0.";
