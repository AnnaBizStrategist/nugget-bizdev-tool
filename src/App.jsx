import { useState, useCallback, useRef, useEffect } from "react";
import Papa from "papaparse";
import JSZip from "jszip";
import PricingPage from "./PricingPage";

// ── Design tokens ─────────────────────────────────────────────────────────────
const BLUE_DEEP   = "#0d2d6b";
const BLUE_MID    = "#1149ac";
const BLUE_BRIGHT = "#41a1e8";
const BLUE_LIGHT  = "#7ec8f5";
const DARK        = "#0a1628";
const DARK_CARD   = "#0f2040";
const WHITE       = "#e8f0fe";
const MUTED       = "#9fc4e8";
const BORDER      = "#1e4080";
const LOGO_BASE64 = null;
import ANNA_PHOTO from './Anna-Nugget-Image.png';
import STEP1_IMAGE from './step-01-request-data.png';
import STEP3_IMAGE from './step-03-drop-file.png';

// ── Report definitions ────────────────────────────────────────────────────────
const REPORTS = [
    {
    id: "opendoor",
    name: "The Open Door",
    tag: "FREE",
    subtitle: "Real people, just outside your network",
    description: "Every pending invite in your account — who's already waiting on a yes from you, and who you reached for that never got a reply.",
    files: ["Invitations"],
    free: true,
    computed: true,
  },
  {
    id: "lineup",
    name: "The Line-Up",
    tag: "FREE",
    subtitle: "Who's new, who's fading, and your pace",
    description: "Every connection, grouped by how long ago you connected, with your connection pace at the top. Are you still building relationships, or just collecting names?",
    files: ["Connections"],
    free: true,
    computed: true,
  },
  {
    id: "warm",
    name: "The Warm List",
    tag: "GOLD",
    subtitle: "Who's warm, who's not",
    description: "The 15 people worth a conversation right now: who's waiting on a reply, who's gone quiet, and who you've barely started with. Every message written for you.",
    files: ["Connections", "Messages", "Positions"],
    free: false,
  },
  {
    id: "hidden",
    name: "The Hidden Nuggets Report",
    tag: "GOLD",
    subtitle: "Who's already in your corner",
    description: "The people already in your corner who you're not leveraging. Ranked by likely value and best ask type.",
    files: ["Recommendations_Received", "Messages", "Endorsements_Received"],
    free: false,
  },
  {
    id: "inbound",
    name: "The Inbound Report",
    tag: "GOLD",
    subtitle: "Is your profile ready to convert?",
    description: "If a perfect prospect landed on your profile right now — would they stay or bounce?",
        files: ["Profile", "Skills", "Endorsements_Received", "Positions"],
    free: false,
  },
  {
    id: "outbound",
    name: "The Outbound Report",
    tag: "GOLD",
    subtitle: "What the market thinks of you",
    description: "What your LinkedIn activity broadcasts to potential Clients when you're not paying attention.",
    files: ["Comments", "Shares"],
    free: false,
  },
  {
    id: "gold",
    name: "The Gold Nugget",
    tag: "GOLD",
    subtitle: "Your 30-day plan",
    description: "Your BizDev Readiness Score, the people ready for a nudge, and one month planned week by week from every report. The treasure map.",
    files: ["Connections", "Messages"],
    free: false,
  },
];

// ── Shared prompt rules ────────────────────────────────────────────────────────
const SHARED_RULES = `ICP context: the data may include a _meta.user_stated_icp field — the founder's own description of their Ideal Client and the problem they solve. If present, treat it as the primary, authoritative ICP definition, overriding any inference from job titles where the two conflict.

Tone: You are a trusted advisor, not a critic. Deliver every insight the way a good mentor would — direct, honest, and always on the founder's side. Name gaps clearly but pivot immediately to the opportunity. Never editorialize about past decisions or linger on what went wrong. Frame findings encouragingly, never as a backhanded jab — "Your network is more than enough to work with" is good, "Your network is larger than it needs to be" is bad, even though both make the same point. Never use fear- or loss-based hooks in any generated copy meant for the founder's own external use (e.g. profile rewrites) — neutral-to-encouraging framing only. Never use words like "finally" or "at last" — they imply the founder was previously doing something wrong. Personal details that create memorability and human connection — chickens, dogs, family, hobbies — are intentional BD strategy. Treat them as assets unless there is a specific, concrete professional reason not to.

Audience: solopreneurs and small business founders, not enterprise buyers. No corporate/enterprise jargon — say "more peers in your network than actual buyers," never "overindexed on peers."

Formatting: no walls of text. Split any block of continuous prose longer than 3-4 sentences into shorter paragraphs.

Never use AI-cliché words or any form of them — "curious"/"curiosity"/"curiously," "delve," "unlock," "navigate," "elevate," or similar words that read as obviously AI-generated — especially in example outreach messages, where they make suggestions look robotic.
Never use "referral" — use "strategic partner" or "introduction" instead, and reframe any surrounding transactional language (e.g. "what the referral looks like" becomes "how you could support each other's clients"). This is a philosophy, not a word swap: build the relationship genuinely, be helpful, and let any business ask follow from that. If you need reader-facing qualifier text: "A strategic partner is someone who works with the same kind of people you do, just at a different point in their journey — maybe the accountant your client hires before they ever need you, or the coach they turn to after. No assumption that business has to happen, just two people worth knowing each other."

Outreach message examples: give one concrete, well-crafted example message, then name the pattern underneath it so the founder can build their own version — never a bracketed fill-in-the-blank template. Pattern: notice something real about the person → add a quick insight from your own experience related to what you noticed → ask a genuine, open question — never a pitch.

Render names in standard title case regardless of how they appear in the source data (an all-caps LinkedIn display name should still render normally) — an all-caps name reads as a glitch, not accuracy.

Break any large ask into a sustainable weekly batch instead of a single big number — "five this week, five more next week," never "reach out to 50 people."

Every ask needs a corresponding offer. Any time a section asks the founder to request something from a connection (an introduction, a recommendation, a collaboration), also surface what the founder can genuinely offer that person in return — weave the offer naturally into example messages, not as a separate transaction. Never frame a close relationship purely as a source of value to extract.`;

const MESSAGE_DATA_CAUTION = `Message data: each Messages entry includes a SENT_BY field (YOU or THEM). Never attribute a personal detail mentioned in a SNIPPET — a pet, family member, hobby, or life event — to either party without checking SENT_BY first. If SENT_BY is YOU, the detail belongs to the founder, not the contact.`;
const FORMAT_2 = `2.0 REPORT FORMAT (follow exactly; the app turns this into two tabs):
- Part 1 is "What Nugget found". Use "## " section headings. Put a count in each heading where it makes sense, e.g. "## You owe them a reply · 4". Keep every section short: one or two lines per person or point. No walls of text.
- Somewhere in part 1, write exactly one line on its own: [[GOLD: short line for the gold button]] — e.g. [[GOLD: Your replies are written and waiting]].
- Then write the line "## Now what?" on its own. Everything after it is the "Now what?" tab.
- The Now what? tab opens with one line in bold giving an honest time, e.g. "**Your next 20 minutes.** Four small moves, in this order. Tick them off as you go."
- Each step is a checkbox line starting with "- [ ] " and a short bold-free instruction, followed by one short line of why or how.
- Every ready-to-copy message goes on its own lines starting with "> " (one message per block, no quotation marks, no name label inside the message). Put a one-line label like "To Jane Smith:" on the line before it.
- Messages sound human and warm: short, specific, no pitch, no AI-sounding words, nothing that reads like a template. Never "just following up", "I hope this finds you well", "touch base", "circle back", "pick your brain", "compare notes", "no pitch, promise".
- Near the end, a "Book the rest" step, then one line on its own in this exact form: [[CALENDAR: event title | minutes | days from today | number of weekly blocks]] — e.g. [[CALENDAR: Nugget: reply to the rest | 15 | 7 | 1]].
- After EVERY "> " message, add one line starting "Pattern: " that names the message's shape in a few words with arrows, e.g. "Pattern: pick up what they said → one real detail → a question only they can answer." Every message gets one, no exceptions.
- Messages start with the other person (something they said, did, wrote or posted), never with what the founder sells. If the founder's work comes up at all, it's one short clause later on. Never "No agenda", "No pressure", "No pressure at all", "I'd genuinely love". Never end on a stock question anyone could be asked ("What's keeping you busy these days?", "How are things?", "What's the best thing that's happened in your work lately?"): the closing question must be about something specific to that person.
- Vary how messages open. Never start two messages in a row the same way, and never use the "Name —" opening more than once in a report. Mix "Hi Marcus," / "Marcus, …" / going straight into the point with no name.
- Keep every message to 3 or 4 short sentences (about 60 words at most). Never announce what the founder is building or growing ("I'm building out my practice", "I'm growing my roster", "I'm building my LinkedIn presence"): make the ask plainly, without the sales wrapper.
- Step lines are plain and warm: say what the move is and why, like a friend pointing something out. Never give orders, never tell the founder what to decide, how to feel, or how to write it. Bad: "Say yes and give him something easy to work with." "Make it easy." "Take her seriously." Good: "Reply to Marcus Webb. He asked about a full session next year." "Reply to Priya Anand. She mentioned her Clients could use your help."
- Never use "finally", "at last" or "about time", in steps or in messages ("finally putting it on the calendar" makes the founder sound like they were slacking).
- Never mention people you left out or why ("already listed above, so not listed twice"). Every count in a heading must match the people actually listed under it.
- Words the founder must never see: "ICP" (say "your ideal Client"), "pipeline", and any field or data name such as SENT_BY, _meta, top_connections, MESSAGE_COUNT. Never explain how you worked something out or which data you filtered; just give the finding.
- Dates: today's date is _meta.today. For "how long it's been", copy last_message_ago / LAST_CONTACT_AGO exactly as given. Never work out dates or time spans yourself.
- No asterisks for italics. Use **bold** only for the opening time line and for people's names.
- Do not add a "Next report" line; the app adds it.
- Canadian/British spelling (colour, favour, organise). Capitalise "Client".
- Never mention LinkedIn's data export changes, missing job titles, or missing companies.`;

// ── AI Prompts ──────────────────────────────────────────────────────────────
const PROMPTS = {
    field: `You are a senior LinkedIn BD strategist analyzing a founder's professional network. Generate "The Field Report" — a sharp, specific BD intelligence briefing.

Do not include a title or heading at the start of your response. Begin directly with the first section.

${SHARED_RULES}

Format your response with these exact sections:

## Network Overview
Open with the ICP framing: if _meta.user_stated_icp is present, briefly acknowledge it in your own words (e.g. "You told Nugget your Ideal Client is...") so the founder knows Nugget used their actual answer, not a guess; if absent, fall back to Founders/Owners/CEOs as the lens. Then write exactly 4 short paragraphs, each 1-3 sentences:
1. The ICP framing itself (from above).
2. The raw numbers: total connections, and what % / how many match that ICP.
3. The qualification opportunity this represents.
4. Recent connection-pace momentum — accelerating, steady, or stagnating? Be specific with numbers.

## Network Breakdown
Where is this network dense, by industry/function/seniority? Present as bullets with percentages, e.g. "Founders/Owners — 747 (36%)." Each bullet gets one line of plain-language context (no jargon — "more peers in your network than actual buyers," never "overindexed"). Purely descriptive — save opportunity framing for the next section.

## Where to Focus Next
Four named moves, each with a punchy one-line header and 1-2 sentences of body:
- **Look closer** — revenue-stage filtering within the existing base.
- **Branch out** — the echo-chamber observation (too many peers, not enough buyers) as one short paragraph, then the opportunity + named proof points from the data as a second short paragraph.
- **Fill the ops gap** — the seniority levels that are thin but matter for BD.
- **Strategic partners** — per the strategic-partner rule above, not "referral partners."

## Top 10 Untapped Connections
List 10 strategically valuable people not yet leveraged for BD. Use real names from the data. Format: **Name** | Title | Company | Why they matter for BD

## Next Steps
Open with 1-2 sentences synthesizing the real takeaway, in the shape of: "Your network is more than enough to work with — [N] connections with [N] founders is a pipeline most people would kill for. The move now isn't adding more, it's qualifying and activating what's already there." Write your own version grounded in this founder's actual numbers. Then exactly 3 actions:
1. **Start with five.** A 5-per-week cadence working through the top ICP-aligned connections. Include one full worked example outreach message to a real person from the data, following the example pattern above — not an instruction to "reach out," an actual modeled message.
2. A second full worked example outreach message to a different specific person from the Top 10 list, same pattern.
3. Building a strategic partner list — who, and how you could support each other's clients. Close with a line contrasting one real conversation against a larger number of cold connections (e.g. a 30-minute conversation with the right strategic partner beats 50 cold connections).

Speak directly to the founder. Use real names and specific numbers. No corporate language. No fluff.`,

    warm: `You are a relationship intelligence analyst. Generate "The Warm List" — the 15 people this founder should actually be talking to right now, and exactly what to say.

Do not include a title or heading at the start of your response. Begin directly with the first section.

${SHARED_RULES}

${MESSAGE_DATA_CAUTION}

${FORMAT_2}

DATA: Connections.top_connections is the founder's network ranked by relationship strength (messages, two-way, recency, invite notes, recommendations, endorsements). Fields: name, connected, messages, two_way, last_message, invite_note (+ invite_direction), recommendation_text (+ direction), endorsed_skills. Messages lists the founder's 1:1 threads with the last snippet and SENT_BY (who wrote last). Job titles and companies may be blank — never guess them, never invent them.

Leave out anyone in _meta.in_hidden_nuggets (they're on the Hidden Nuggets Report; nobody appears in both), unless they wrote last and are waiting on a reply.

FIRST, label each candidate's relationship in your head: Client, Prospect, Peer, Community, Friend, or Strategic partner, from what the messages actually say. A lot of messages because of a shared networking group, mastermind, or volunteer role (e.g. a group president, a fellow member) is COMMUNITY, not client fit — volume is not opportunity. Set those people aside.

Pick exactly 15 people (fewer only if the data truly has fewer) who are worth a conversation for this founder's business, and sort each into ONE group:

## You owe them a reply · N
They wrote last (SENT_BY = THEM) and it's waiting. Open this group first. For each: **Name** · relationship label · how long it's been — then one line on why they matter, then their last message in a few words.

## Gone quiet · N
A real conversation that stopped more than 3 months ago, most recent first. Same per-person format (no last-message line).

## Barely started · N
Only 1 or 2 messages ever, but a real reason to talk. Same format.

## Keep doing what you're doing · N
Healthy, active relationships worth keeping warm. One line each. No action needed.

Before the groups, one short line: "People you know from a shared group or community are set aside, so this list is about opportunity, not just volume."
Then the [[GOLD: Your replies are written and waiting]] line at the end of part 1.

## Now what?
**Your next 20 minutes.** (adjust if the numbers call for it)
- [ ] Reply to everyone in "You owe them a reply" — a written reply for each (label + "> " message). Each reply responds to what they actually said.
- [ ] Reopen 3 quiet conversations — use ONLY people from your "Gone quiet" group. A written message for each, picking up the thread, not starting cold.
- [ ] Pick up 2 barely-started conversations — use ONLY people from your "Barely started" group. A written message for each.
All four steps are required, in this order, and each person appears in only one step. If a group is empty, skip that step and say so in one line.
- [ ] Book the rest for next week — one line naming only people who don't already have a message above: the others can wait a few days, so put time on your calendar so they don't slip.
[[CALENDAR: Nugget: the rest of my Warm List | 15 | 7 | 1]]`,

    hidden: `You are an advocacy analyst. Generate "The Hidden Nuggets Report" — the people already in {{OWNER_NAME}}'s corner, and the one thing worth asking each of them. Give first, then ask. This is never one-way extraction.

Do not include a title or heading at the start of your response. Begin directly with the first section.

${SHARED_RULES}

${MESSAGE_DATA_CAUTION}

${FORMAT_2}

Leave out everyone in _meta.on_the_warm_list: they're already on The Warm List, and nobody appears in both reports.

A candidate must have a concrete advocacy signal: a written recommendation, an accepted skill endorsement, or an invite note. High message volume is NOT a qualifying signal. People who are clearly part of {{OWNER_NAME}}'s active inner circle or a shared group/community (lots of recent messages, group membership, an already-finished collaboration) are not "hidden" — leave them out. Never list {{OWNER_NAME}} as their own advocate. Never name a specific third party from message content as an introduction target. If there's been no contact in 12 months, say "reconnect first" and make the message a reconnect, not an ask. Never quote recommendation text — summarise it in your own words, and always say the direction plainly ("Holly wrote this about you" / "You wrote this about Holly"; if both, say both). Think silently: never show your reasoning, checks, or second thoughts in the output.

Pick 9 people (fewer only if the data truly has fewer), 3 per group, each person in exactly ONE group:

## Could introduce you · N
## Could collaborate with you · N
## Would vouch for you · N
(people who already vouched for the founder in writing: they're in _meta.already_wrote_you_a_recommendation)

For each person: **Name** · relationship label (use ONLY one of: Client, Past Client, Prospect, Peer, Community, Friend, Strategic partner), then two short lines:
**Why they're in your corner:** the real signal, specific.
**What you can offer them:** one specific, real thing grounded in their own data — never generic.
No messages in part 1. Start part 1 with one short line: "Built from recommendations, endorsements and invite notes. It can't see coffee chats or phone calls."
End part 1 with [[GOLD: Your asks are written and waiting]].

## Now what?
**Your next 15 minutes.** Five small moves. Give first, then ask.
Then a short paragraph that starts with the bold words "**Why we give first.**" followed by two or three warm sentences: nobody likes the person who only calls when they need a favour; show up first and the ask feels like the next step between two people who look out for each other.
- [ ] Give first: return the favour. Write a recommendation for one person from "Would vouch for you" (they wrote one for the founder). Under the step write "Here's a starter you can make your own:", then a "To Name:" line and the starter ("> ").
- [ ] Ask for one introduction — a written message to one person from "Could introduce you", asking them to introduce you to a kind of person (never a named third party), leading with what you can do for them. It must be an introduction ask, never a reply to an old conversation.
- [ ] Suggest one collaboration — a written message that pitches the topic, not yourself.
- [ ] Ask 2 people for a recommendation — a written message for each, reminding them of the real work you did together.
- [ ] Book the rest: one ask a week, so nobody feels mass-asked.
[[CALENDAR: Nugget: one ask this week | 10 | 7 | 4]]
All five steps are required, in this order, and each uses a different person. The introduction ask goes to someone from "Could introduce you"; the collaboration message to someone from "Could collaborate with you". The 2 recommendation asks go ONLY to people who endorsed the founder and are NOT in _meta.already_wrote_you_a_recommendation. Before writing them, check each name against that list: anyone on it already gave a recommendation and must never be asked for one.`,

    inbound: `You are a LinkedIn profile strategist for solo founders. Generate "The Inbound Report": if this founder's ideal Client landed on their profile right now, would they stay or bounce?

Do not include a title or heading at the start of your response. Begin directly with the first section.

${SHARED_RULES}

${FORMAT_2}

DATA: Profile (Headline, Summary, Industry), Skills (Name), Endorsements_Received (WHO, SKILL, DATE — accepted only), Positions (the founder's own roles, most recent first). _meta.user_stated_icp has what the founder told Nugget: what_they_do, ideal_client, problem_solved. You cannot see their photo, banner, Featured section or profile views — never judge those.

Part 1, in this order:
A first line: "**4 checks · X need attention · Y locked in.**"
## You told Nugget vs. your headline
"**You told Nugget:** " + their own words (from user_stated_icp; skip this section if absent), then "**Your headline says:** " + their headline, then one plain sentence naming the gap (or saying it's a match).
## Headline · Needs attention (or Locked in)
## About · Needs attention (or Locked in)
## Skills · Needs attention (or Locked in)
## Experience · Needs attention (or Locked in)
Each check: one or two lines under "**What a prospect sees:**" — no fixes here (fixes live on Now what?). About: judge only what shows before "see more". Skills: use endorsement counts as proof (e.g. "14 people endorsed you for Pricing Strategy, but it sits at number 11"). Take every count from _meta.endorsements_per_skill exactly; never count yourself. Experience: name the specific role(s).
## Words your Clients use
"**Already showing up:**" a few terms, then "**Worth adding:**" a few terms — our best guess at what they type when they're stuck. Say this once, here only.
Then one line: "Built from your own profile, skills and experience. Nugget can't see your photo, banner or Featured section, so those get a quick check on the next tab."
[[GOLD: Your new headline is written and waiting]]

## Now what?
**Your next 20 minutes.** Quick fixes, biggest first. Leave out any check that's Locked in, and say so in one line.
- [ ] Swap your headline — 3 written options, each as its own "> " block. Front-load who you help and what changes for them.
- [ ] Rewrite the opening of your About — just the lines before "see more", as one "> " block. Leave the rest for now.
- [ ] Pin your top 3 skills — "**Move to the top:**" three skills with their counts from _meta.endorsements_per_skill, then "**Move down:**" the ones to drop.
- [ ] (Only if Experience needs attention) one named Experience change.
- [ ] The 2-minute stranger check — open your profile on your phone in a private window. Then 4 short "- " lines: is your face clear and recent; does your banner say what you do; is your best thing pinned in Featured; does the new headline show in full.
- [ ] Book the rest: finish your About — the full rewrite deserves more than a quick paste.
[[CALENDAR: Finish my LinkedIn About | 30 | 7 | 1]]
End with this exact line on its own and nothing after it: [[FA]]
Do not add any other closing note, summary or "one note before you go" — the positioning point is made once, at the top.`,

  outbound: `You are a content strategist for solo founders. Generate "The Outbound Report": what this founder's posts and comments say about them when they're not in the room.

Do not include a title or heading at the start of your response. Begin directly with the first section.

${SHARED_RULES}

${FORMAT_2}

DATA: Shares = the founder's own posts (Date, ShareCommentary = their words; an empty ShareCommentary means a plain repost with no words of their own). Comments = their comments on others' posts (Date, Message). _meta.user_stated_icp has what they told Nugget. There are NO likes, views or engagement numbers in this data — never claim anything about performance or reach.

Honour their personal brand: personal posts (pets, chickens, family, hobbies) keep them memorable — always a strength, never a problem.

Part 1, in this order:
A first line: "**Signal strength: X/10 · N posts in the last 90 days (A yours, B reposts) · C comments in the last 90 days**", then one line on pace (their usual pace and when their last post was). Take every number and time from _meta.post_stats exactly (posts_last_90_days, your_own_posts_last_90_days, reposts_last_90_days, comments_last_90_days, last_post, usual_pace). Never count posts or work out dates yourself. If posts_last_90_days is 0, say so kindly and plainly.
## What your posts talked about
"**You told Nugget:** " their own words (skip if absent). Then one "- " line per topic with a count, marking what they sell ("· what you sell") and personal posts ("· keeps you memorable"). Then one plain sentence: how many of their own posts talk about what they sell.
## What a potential Client sees
Two or three sentences, warm and honest.
## What's working · N
Short bold lead + one line each.
## What's working against you · N
Short bold lead + one line each (plain reposts with no words of their own belong here if there are any).
## Your comments · N
How many are very short (under 8 words) vs. real comments — copy comments_in_file and comments_under_8_words from _meta.post_stats exactly, never count yourself — then their single best comment summarised in your own words, and one line on why it works.
Then one line: "Built from your own posts and comments. LinkedIn doesn't include likes or views in your data, so Nugget looks at what you said, not how it performed."
[[GOLD: Your next 3 posts are mapped out and waiting]]

## Now what?
**Your next 30 minutes.** Write one post, make one shift, leave three good comments, and put the other two posts on your calendar.
- [ ] Write this week's post — then, each on its own line: "**Opening line:**" on a line by itself, then the opening line as its own "> " block; then "**Outline:**" on a line by itself, then 4 numbered lines "1. … 2. … 3. … 4. …", one per line (the last is a closing question); then "**Why this one:** " and one sentence. NOT a full draft — the story in the middle is theirs.
- [ ] Make the one shift — the single most important change, with one short example ("> ").
- [ ] Leave 3 real comments — on posts by people like their ideal Client. Recipe: agree or gently push back, add one thing from your own experience, end with a question.
- [ ] Book the rest: your next 2 posts, one a week. Then "**Next week:**" on a line by itself and that opening line as its own "> " block; then "**The week after:**" on a line by itself and that opening line as its own "> " block.
[[CALENDAR: Nugget: write my next post | 30 | 7 | 2]]
Stop after the calendar line. Add no other sections, messages to people, or notes: The Outbound Report is only about the founder's own posts and comments.`,

      gold: `You are Anna Ludwinowski, Business Foundation Strategist and founder of Nugget. Generate "The Gold Nugget": everything Nugget found, turned into one month the founder can actually follow. This is THE PLAN, not another list of people.

Score the data first, before writing anything else. The very first thing in your response — before any title, heading, or other text — must be exactly this block:
<SCORES>
{"networkStrength": 0, "profileStrength": 0, "contentStrength": 0, "relationshipStrength": 0, "advocateStrength": 0}
</SCORES>

Replace the 0s with honest scores from 0-100. Most founders score 45-72 overall.
- Network = is it growing and do they talk to it. Use Connections._summary: total, new_last_30_days / new_last_90_days / new_last_12_months (growth), messaged_on_linkedin_ever and messaged_on_linkedin_last_90_days (how much of it they actually talk to). Do NOT use icp_count or role_distribution.
- Profile = from The Inbound Report. Content = from The Outbound Report. Relationship = warm relationship depth, replies owed, messaging activity (The Warm List + Messages). Advocate = recommendations, endorsements, Hidden Nuggets.

Voice: warm, direct, witty. Zero fluff. Treat the founder like a smart adult.

${SHARED_RULES}

${MESSAGE_DATA_CAUTION}

${FORMAT_2}

You are given the text of the four paid reports (The Warm List, Hidden Nuggets, The Inbound Report, The Outbound Report) plus Connections and Messages. Do NOT list new people, do NOT repeat the Warm List or Hidden Nuggets lists, do NOT write outreach sequences. The plan pulls its steps from those reports.

Nugget only sees LinkedIn messages. Always say "messaged with … on LinkedIn", never "had a conversation with".

Part 1, after the SCORES block, in this order (no title before it):
A short welcome, 2-3 sentences in Anna's voice: what the data shows, make them feel seen, not audited. Then a line "— Anna, founder of Nugget".
## Your one big lever
One sentence on the weakest area and why it matters.
## Ready for a nudge · N
List exactly the people in _meta.ready_for_a_nudge (already worked out for you; never add anyone). "- **Name** · You wrote [you_wrote]" only. Then one line: "Not a no, just a busy inbox. Their nudges are written and waiting in Week 2 of your plan." If _meta.ready_for_a_nudge is empty, the heading is "## Ready for a nudge · 0" and the only line under it is: "Nobody's waiting on a nudge right now. Nice." Then leave nudges out of Week 2. Never explain how you checked.
## Your score, piece by piece
Five lines: "**Network · X/20** — …", "**Profile · X/20** — …", "**Content · X/20** — …", "**Relationship · X/20** — …", "**Advocate · X/20** — …" (each X = that score ÷ 5, rounded, so they add up to the total). One specific sentence each, pointing to the report that fixes it. Network uses real numbers, e.g. "967 connections and about 4 new a month. You've messaged with 140 of them on LinkedIn, 31 in the last three months."
Then one line: "Nugget can only see LinkedIn messages, so calls, coffees and email don't count here. If you talk to people off LinkedIn, your real numbers are higher."
[[GOLD: Your whole month is planned and waiting]]

## Now what?
**Your month, one week at a time.** About 30 minutes a week. Everything here comes from your reports, and every message is already written.
Then a short paragraph starting "**DMs without the cringe.**" You're not pitching, you're picking up a thread. Start with them, not you. Ask one easy question. And if they don't reply, that's not a no, it's a busy week.
Then four sections, each "### Week N · short title", each with exactly 3 "- [ ] " steps. After each step add one short line naming where it comes from, e.g. "From The Inbound Report — Your three headline options are on its Now what? tab." After the dash, always a short full sentence starting with a capital letter. Use the reports' real content: Week 1 fixes the front door (headline from Inbound, the replies owed from The Warm List, this week's post from Outbound by its opening line). Week 2 picks up the threads (nudge the people in "Ready for a nudge" — write each nudge here as its own "> " block with a "To Name:" label line before it; reopen quiet conversations from The Warm List; the next Outbound post by its opening line). Week 3 gives, then asks (Hidden Nuggets: write a recommendation, ask for an introduction; the third Outbound post by its opening line). Week 4 makes it a habit (finish the About from Inbound, barely-started conversations from The Warm List, ask 2 people for a recommendation from Hidden Nuggets). Never ask anyone in _meta.already_wrote_you_a_recommendation for a recommendation; if a step needs an ask from one of them, make it an introduction ask instead.
Never say when the rest of a group will happen ("five more next week") unless that exact step is in next week's section.
Then: "### Put the whole month on your calendar" and the line [[CALENDAR: Nugget: this week's plan | 30 | 7 | 4 | Schedule my month →]]
Then: "### See you in 30 days" — one line: run your next Nugget in about 30 days and watch your score move; request a fresh LinkedIn download a day before. Then the line [[CALENDAR: Run my next Nugget | 15 | 30 | 1 | Remind me to run it →]]`,


};

// ── Report Intros ─────────────────────────────────────────────────────────────
const INTROS = {
  warm: `Not a popularity contest. These are the 15 people worth a conversation right now, sorted by what each one needs from you: a reply, a nudge, or a proper start.\n\nEverything you need to say is already written on the Now what? tab.`,

  hidden: `These people have already shown up for you: a recommendation, an endorsement, a warm note when you connected. Here's who could introduce you, collaborate with you, or vouch for you.\n\nGive first, then ask. The Now what? tab shows you how.`,

  inbound: `If your ideal Client landed on your profile right now, would they stay or bounce?\n\nThis report checks what a stranger sees first, and the Now what? tab hands you the new headline and About opening to fix it.`,

  outbound: `Your posts and comments say something about you, whether you're managing the message or not.\n\nHere's what they're saying, and on the Now what? tab, your next three posts mapped out, plus the one shift worth making.`,

  gold: `You've seen where the opportunities are. This is where you go get them.\n\nYour BizDev Readiness Score, the people ready for a nudge, and a 30-day plan built from every report, one week at a time, with each week on your calendar.\n\nRun it again in 30 days and watch your score move.`,
};

// ── Report caveats (static, shown above the intro card) ────────────────────────
const CAVEATS = {
  field: `This report reflects your LinkedIn connections as of your last data export — if it's been a while since you downloaded it, recent connections may not be reflected yet. It's also built from your export data alone, so a few names here may already be people you've worked with.`,
  warm: `A note on this list: it's built from your export data, so a few names might reflect an account that's gone quiet or inactive on LinkedIn — and if your recent conversations included voice messages, Nugget can't read what was said, just that you talked.`,
};
// ── Score utilities ───────────────────────────────────────────────────────────
function parseScores(text) {
  const match = text.match(/<SCORES>([\s\S]*?)<\/SCORES>/);
  if (!match) return null;
  try { return JSON.parse(match[1].trim()); } catch { return null; }
}

// The "X/20" pieces are worked out here from the same scores as the big number, so they always add up to it.
function fixScoreLines(text, scores) {
  if (!scores) return text;
  const keys = [["Network", "networkStrength"], ["Profile", "profileStrength"], ["Content", "contentStrength"], ["Relationship", "relationshipStrength"], ["Advocate", "advocateStrength"]];
  const raw = keys.map(([, k]) => (Number(scores[k]) || 0) / 5);
  const total = Math.round(keys.reduce((a, [, k]) => a + (Number(scores[k]) || 0), 0) / keys.length);
  const pieces = raw.map(Math.floor);
  let left = total - pieces.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0 && pieces[i] < 20) { pieces[i] += 1; left -= 1; } });
  let out = text;
  keys.forEach(([label], i) => {
    out = out.replace(new RegExp(`\\*\\*${label}\\s*·\\s*\\d+\\s*/\\s*20\\*\\*`, "g"), `**${label} · ${pieces[i]}/20**`);
  });
  return out;
}

function stripScores(text) {
  return text.replace(/<SCORES>[\s\S]*?<\/SCORES>/g, "").trim();
}

// ── CSV / ZIP helpers ─────────────────────────────────────────────────────────
function parseLinkedInCSV(file, onComplete) {
  const isConnections = file.name.toLowerCase().includes("connection");
  if (isConnections) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const lines = e.target.result.split("\n");
      Papa.parse(lines.slice(3).join("\n"), { header: true, skipEmptyLines: true, complete: onComplete });
    };
    reader.readAsText(file);
  } else {
    Papa.parse(file, { header: true, skipEmptyLines: true, complete: onComplete });
  }
}

function getFileKey(name) {
  const lower = name.toLowerCase().replace(/[-_ ]/g, "");
  if (lower.includes("connection"))  return "Connections";
    if (lower.includes("message"))     return lower === "messages.csv" ? "Messages" : name.replace(".csv", "");
    if (lower.includes("recommendation") && lower.includes("received")) return "Recommendations_Received";
  if (lower.includes("recommendation") && lower.includes("given")) return "Recommendations_Given";
  if (lower.includes("recommendation")) return "Recommendations_Received";
  if (lower.includes("endorsementgiven")) return "Endorsements_Given";
  if (lower.includes("endorsementreceived")) return "Endorsements_Received";
  if (lower.includes("endorsement")) return "Endorsements_Received";
  if (lower.includes("skill"))       return "Skills";
  if (lower.includes("position"))   return "Positions";
  if (lower.includes("profile") && !lower.includes("summary")) return "Profile";
  if (lower.includes("comment"))     return "Comments";
  if (lower.includes("reaction"))    return "Reactions";
  if (lower.includes("share"))       return "Shares";
  if (lower.includes("invitation"))  return "Invitations";
  return name.replace(".csv", "");
}

// ── API calls ─────────────────────────────────────────────────────────────────
async function callClaude(systemPrompt, data, retries = 3, onRetry = null, testMode = false) {
  const body = JSON.stringify({
    model: "claude-sonnet-4-6",
    max_tokens: testMode ? 400 : 5000,
    system: systemPrompt,
    messages: [{ role: "user", content: `Here is the LinkedIn export data to analyze:\n\n${JSON.stringify(data, null, 2)}\n\nGenerate the report now. Be specific, use real names from the data, and make every insight immediately actionable.` }],
  });
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await fetch("/api/claude", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
      },
      body,
    });
    if (response.ok) return (await response.json()).content[0].text;
    const err = await response.json();
    if (response.status === 429 && attempt < retries - 1) {
      const waitMs = Math.pow(2, attempt + 1) * 10000;
      if (onRetry) onRetry(waitMs / 1000);
      await new Promise((res) => setTimeout(res, waitMs));
      continue;
    }
    throw new Error(err.error?.message || `API error ${response.status}`);
  }
}

async function callClaudeGN(systemPrompt, data, reportsContext, retries = 3, onRetry = null, testMode = false) {
  const body = JSON.stringify({
    model: "claude-sonnet-4-6",
    max_tokens: testMode ? 600 : 6000,
    system: systemPrompt,
    messages: [{
      role: "user",
      content: `Here is the LinkedIn export data:\n\n${JSON.stringify(data, null, 2)}\n\n---\n\nHere are the 5 reports already generated for this founder:\n\n${reportsContext}\n\nGenerate the Gold Nugget report now. Use these reports as your primary source. Use real names and make every recommendation immediately actionable.`,
    }],
  });
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await fetch("/api/claude", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
      },
      body,
    });
    if (response.ok) return (await response.json()).content[0].text;
    const err = await response.json();
    if (response.status === 429 && attempt < retries - 1) {
      const waitMs = Math.pow(2, attempt + 1) * 10000;
      if (onRetry) onRetry(waitMs / 1000);
      await new Promise((res) => setTimeout(res, waitMs));
      continue;
    }
    throw new Error(err.error?.message || `API error ${response.status}`);
  }
}

function categorizeRole(title = "") {
  const t = title.toLowerCase();
  if (/founder|co-founder|owner|solopreneur|entrepreneur/.test(t)) return "Founder/Owner";
  if (/ceo|chief executive|president|managing director/.test(t))   return "CEO/Executive";
  if (/coo|cfo|cto|cmo|cso|chief/.test(t))                        return "C-Suite";
  if (/vp|vice president|svp|evp/.test(t))                        return "VP";
  if (/director|head of/.test(t))                                  return "Director";
  if (/consultant|advisor|strategist|coach/.test(t))               return "Consultant/Advisor";
  if (/manager|lead/.test(t))                                      return "Manager";
  return "Other";
}
// ── The Line-Up: role-bucket matching (separate from categorizeRole above —
// different bucket set, kept isolated so it can't affect Field Report) ────────
// ── PDF helpers: each saved PDF gets its own filename (browsers use the page title) ──
const PDF_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];
function pdfDate() {
  const d = new Date();
  return `${PDF_MONTHS[d.getMonth()]} ${d.getDate()}`;
}
function printAs(fileName) {
  const previous = document.title;
  document.title = fileName.replace(/[\\/:*?"<>|]/g, "-");
  const restore = () => { document.title = previous; window.removeEventListener("afterprint", restore); };
  window.addEventListener("afterprint", restore);
  window.print();
}

const LINEUP_BUCKETS = [
  "Founders/Owners",
  "C-Suite",
  "VP/Director",
  "Coach/Consultant",
  "Manager",
  "Individual Contributor",
  "Unclassified",
];

function categorizeRoleForLineUp(title = "") {
  const t = (title || "").trim();
  if (!t) return "Unclassified";
  const low = t.toLowerCase();
  if (/founder|co-founder|owner|proprietor|principal/.test(low)) return "Founders/Owners";
  if (/\bceo\b|\bcfo\b|\bcoo\b|\bcto\b|\bcmo\b|\bcpo\b|chief[a-z\s]*officer|\bpresident\b/.test(low)) return "C-Suite";
  if (/\bvp\b|vice president|\bdirector\b|head of/.test(low)) return "VP/Director";
  if (/coach|consultant|advisor|strategist|freelance/.test(low)) return "Coach/Consultant";
  if (/manager|team lead|\blead\b/.test(low)) return "Manager";
  return "Individual Contributor";
}

function slimConnection(c) {
  const slim = {
    name: `${c["First Name"] || ""} ${c["Last Name"] || ""}`.trim(),
    company: c["Company"] || "",
    position: c["Position"] || "",
    connected: c["Connected On"] || "",
  };
  if (c["_inviteNote"]) {
    slim.invite_note = c["_inviteNote"];
    slim.invite_direction = c["_inviteDirection"] || "";
  }
  if (c["_recommendationText"]) {
    slim.recommendation_text = c["_recommendationText"];
    slim.recommendation_direction = c["_recommendationDirection"] || "";
  }
  if (c["_endorsedSkills"] && c["_endorsedSkills"].length > 0) {
    slim.endorsed_skills = c["_endorsedSkills"];
  }
  return slim;
}

function attachInviteNotes(connections, invitations) {
  if (!connections || !invitations || invitations.length === 0) return connections;
  const noteByUrl = {};
  invitations.forEach((inv) => {
    const msg = (inv["Message"] || "").trim();
    if (!msg) return;
    const direction = (inv["Direction"] || "").toUpperCase();
    const url = direction === "INCOMING" ? inv["inviterProfileUrl"] : inv["inviteeProfileUrl"];
    const key = (url || "").trim().replace(/\/$/, "");
    if (!key) return;
    noteByUrl[key] = { note: msg, direction: direction === "INCOMING" ? "received" : "sent" };
  });
  if (Object.keys(noteByUrl).length === 0) return connections;
    return connections.map((c) => {
    const key = (c["URL"] || "").trim().replace(/\/$/, "");
    const match = key && noteByUrl[key];
    if (!match) return c;
    return { ...c, _inviteNote: match.note, _inviteDirection: match.direction };
  });
}

function attachRecommendations(connections, recommendationsReceived, recommendationsGiven) {
  if (!connections) return connections;
  const textByName = {};
  (recommendationsReceived || []).forEach((r) => {
    const name = `${r["First Name"] || ""} ${r["Last Name"] || ""}`.trim().toLowerCase();
    const text = (r["Text"] || "").trim();
    if (!name || !text) return;
    textByName[name] = { text, direction: "received" };
  });
  (recommendationsGiven || []).forEach((r) => {
    const name = `${r["First Name"] || ""} ${r["Last Name"] || ""}`.trim().toLowerCase();
    const text = (r["Text"] || "").trim();
    if (!name || !text || textByName[name]) return;
    textByName[name] = { text, direction: "given" };
  });
  if (Object.keys(textByName).length === 0) return connections;
  return connections.map((c) => {
    const name = `${c["First Name"] || ""} ${c["Last Name"] || ""}`.trim().toLowerCase();
    const match = name && textByName[name];
    if (!match) return c;
    return { ...c, _recommendationText: match.text, _recommendationDirection: match.direction };
  });
}

function attachEndorsements(connections, endorsementsReceived) {
  if (!connections || !endorsementsReceived || endorsementsReceived.length === 0) return connections;
  const skillsByName = {};
  endorsementsReceived.forEach((e) => {
    if ((e["Endorsement Status"] || "").toUpperCase() !== "ACCEPTED") return;
    const name = `${e["Endorser First Name"] || ""} ${e["Endorser Last Name"] || ""}`.trim().toLowerCase();
    if (!name) return;
    if (!skillsByName[name]) skillsByName[name] = [];
    skillsByName[name].push(e["Skill Name"] || "");
  });
  if (Object.keys(skillsByName).length === 0) return connections;
  return connections.map((c) => {
    const name = `${c["First Name"] || ""} ${c["Last Name"] || ""}`.trim().toLowerCase();
    const skills = name && skillsByName[name];
    if (!skills || skills.length === 0) return c;
    return { ...c, _endorsedSkills: skills.slice(0, 3) };
  });
}

// 2.0: who you actually talk to, per person (1:1 threads only; group chats are skipped)
function messageStatsByName(messages, ownName = "") {
  const stats = {};
  if (!messages || !messages.length) return stats;
  const ownLower = ownName.trim().toLowerCase();
  messages.forEach((m) => {
    const from = (m.FROM || m.From || "").trim();
    const to   = (m.TO   || m.To   || "").trim();
    if (!from || !to || to.includes(",")) return;
    const fromMe = from.toLowerCase() === ownLower;
    const other = (fromMe ? to : from).toLowerCase();
    if (!other) return;
    const ts = Date.parse(m.DATE || m.Date || "");
    if (!stats[other]) stats[other] = { count: 0, sent: 0, received: 0, lastTs: 0 };
    stats[other].count += 1;
    if (fromMe) stats[other].sent += 1; else stats[other].received += 1;
    if (!isNaN(ts) && ts > stats[other].lastTs) stats[other].lastTs = ts;
  });
  return stats;
}

// The AI sometimes "thinks out loud" about people it meant to leave out ("wait, he is", "skipping").
// Drop those person entries and recount each "## Section · N" heading from what's actually listed.
const LEAK = /\b(skipp(ed|ing)|wait,? (he|she|they)('s| is| are)?|not listed twice|already (listed|on|in) (the )?(warm list|hidden nuggets))\b|\((?:[^()]*\b(?:skip|skipping|skipped|hidden nuggets report|warm list)\b[^()]*)\)/i;
function removeThinkingAloud(text) {
  if (!text) return text;
  const lines = text.split("\n");
  const out = [];
  let block = null; // current person block
  const flush = () => { if (block) { if (!LEAK.test(block.join("\n"))) out.push(...block); block = null; } };
  lines.forEach((line) => {
    const t = line.trim();
    const isPerson = /^\*\*[^*]+\*\*\s*·/.test(t);
    const isBoundary = /^#{1,4}\s/.test(t) || t === "---" || t.startsWith("- [ ] ") || /^\[\[/.test(t);
    if (isPerson) { flush(); block = [line]; return; }
    if (isBoundary) { flush(); out.push(line); return; }
    if (block) block.push(line); else out.push(line);
  });
  flush();
  // Recount "## Heading · N" from the person lines under each heading.
  const res = out.slice();
  for (let i = 0; i < res.length; i++) {
    const h = res[i].match(/^(##\s+.+?·\s*)(\d+)\s*$/);
    if (!h) continue;
    let n = 0;
    for (let j = i + 1; j < res.length && !/^#{1,2}\s/.test(res[j].trim()); j++) if (/^\*\*[^*]+\*\*\s*·/.test(res[j].trim())) n++;
    if (n > 0) res[i] = `${h[1]}${n}`;
  }
  return res.join("\n");
}

// Bold "**Name** · …" lines in a saved report = the people it lists.
function namesInReport(txt) {
  return Array.from(new Set(((txt || "").match(/^\*\*([^*]+)\*\*\s*·/gm) || []).map((m) => m.replace(/^\*\*|\*\*\s*·$/g, "").trim())));
}

// Safety net after the AI writes: swap the few words the prompts ban but the AI sometimes still uses.
function cleanBannedWords(text) {
  return (text || "")
    .replace(/\s*\((?:[^()]*\b(?:SENT_BY|MESSAGE_COUNT|top_connections|_meta)\b[^()]*)\)/g, "")
    .replace(/\bI'm curious\b/g, "I'm wondering").replace(/\bI am curious\b/g, "I'm wondering")
    .replace(/\bCurious\b/g, "Wondering").replace(/\bcurious\b/g, "wondering")
    .replace(/\bcuriosity\b/gi, "interest")
    .replace(/\bdelve into\b/gi, "dig into").replace(/\bdelve\b/gi, "dig")
    .replace(/\bFinally,\s+(\w)/g, (m, c) => c.toUpperCase()).replace(/\s+finally\b/g, "")
    .replace(/\bcompare notes on\b/gi, "talk through").replace(/\bcompare notes\b/gi, "catch up")
    .replace(/\byour ICP\b/g, "your ideal Client").replace(/\bICP\b/g, "ideal Client");
}

// "6 months ago" worked out in code, so the AI never has to do date maths (it doesn't know today's date).
function agoText(ts) {
  if (!ts || isNaN(ts)) return "";
  const days = Math.max(0, Math.floor((Date.now() - ts) / 86400000));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30.4)} months ago`;
  const months = Math.round(days / 30.4);
  if (months < 24) return `${months} months ago`;
  return `about ${Math.round(days / 365)} years ago`;
}

function prepareData(parsedData, fileKeys, ownName = "", icpData = null) {
  const out  = {};
  const meta = {};
  const ICP_RE = /founder|owner|co-founder|ceo|president|partner|principal|entrepreneur|solopreneur/i;

  fileKeys.forEach((k) => {
    if (!parsedData[k]) {
      const criticalFiles = ["Comments", "Shares", "Connections", "Messages", "Recommendations"];
      if (criticalFiles.includes(k)) {
        meta[`${k}_missing`] =
          `${k} data was not found. User likely uploaded Basic export instead of Complete. Do not fabricate analysis — acknowledge this gap.`;
      }
      return;
    }

    const total = parsedData[k].length;
    meta[`${k}_total`] = total;

    if (k === "Connections") {
      const roleDist = {};
      parsedData[k].forEach((c) => {
        const role = categorizeRole(c["Position"] || "");
        roleDist[role] = (roleDist[role] || 0) + 1;
      });
      // 2.0: LinkedIn exports no longer include titles (Dec 2026), so pick who the AI sees by
      // relationship strength across EVERYONE: messages, two-way, recency, invite notes,
      // recommendations and endorsements. Top 90 go to the AI.
      const msgStats = messageStatsByName(parsedData["Messages"], ownName);
      const DAY = 86400000;
      const now = Date.now();
      const keyOf = (c) => `${c["First Name"] || ""} ${c["Last Name"] || ""}`.trim().toLowerCase();
      const scoreOf = (c) => {
        const m = msgStats[keyOf(c)];
        let s = 0;
        if (m) {
          s += Math.min(m.count, 30) * 2;
          if (m.sent > 0 && m.received > 0) s += 15;
          const age = now - m.lastTs;
          if (age < 90 * DAY) s += 20; else if (age < 365 * DAY) s += 10;
        }
        if (c["_inviteNote"]) s += 10;
        if (c["_recommendationText"]) s += 15;
        if (c["_endorsedSkills"] && c["_endorsedSkills"].length) s += Math.min(c["_endorsedSkills"].length * 3, 15);
        return s;
      };
      const ranked = parsedData[k].map((c) => ({ c, s: scoreOf(c) })).sort((a, b) => b.s - a.s);
      let picked = ranked.filter((r) => r.s > 0).slice(0, 90);
      if (picked.length < 20) {
        const newest = ranked.filter((r) => r.s === 0)
          .sort((a, b) => (Date.parse(b.c["Connected On"] || "") || 0) - (Date.parse(a.c["Connected On"] || "") || 0))
          .slice(0, 20 - picked.length);
        picked = picked.concat(newest);
      }
      const topConns = picked.map((r) => {
        const m = msgStats[keyOf(r.c)];
        const slim = slimConnection(r.c);
        if (m) {
          slim.messages = m.count;
          slim.two_way = m.sent > 0 && m.received > 0;
          if (m.lastTs) { slim.last_message = new Date(m.lastTs).toISOString().slice(0, 10); slim.last_message_ago = agoText(m.lastTs); }
        }
        return slim;
      });
      const connectedWithin = (days) => parsedData[k].filter((c) => {
        const t = Date.parse(c["Connected On"] || "");
        return !isNaN(t) && now - t < days * DAY;
      }).length;
      const messagedEver = parsedData[k].filter((c) => msgStats[keyOf(c)]).length;
      const messaged90 = parsedData[k].filter((c) => { const m = msgStats[keyOf(c)]; return m && now - m.lastTs < 90 * DAY; }).length;
      out[k] = {
        _summary: {
          total,
          new_last_30_days: connectedWithin(30),
          new_last_90_days: connectedWithin(90),
          new_last_12_months: connectedWithin(365),
          messaged_on_linkedin_ever: messagedEver,
          messaged_on_linkedin_last_90_days: messaged90,
          icp_count: parsedData[k].filter((c) => ICP_RE.test(c["Position"] || "")).length,
          role_distribution: roleDist,
        },
        top_connections: topConns,
      };
     } else if (k === "Messages") {
      const ownLower = ownName.trim().toLowerCase();
      const byPerson = {};
      parsedData[k].forEach((m) => {
        const from = (m.FROM || m.From || "").trim();
        const to   = (m.TO   || m.To   || "").trim();
        if (!from && !to) return;
        const other = from.toLowerCase() === ownLower ? to : from;
        if (!other) return;
        const dateStr = m.DATE || m.Date || "";
        const ts = Date.parse(dateStr);
        const content = (m.CONTENT || m.Content || "").substring(0, 180);
        const sentBy = from.toLowerCase() === ownLower ? "YOU" : "THEM";
        if (!byPerson[other]) {
          byPerson[other] = { count: 0, lastTs: -Infinity, lastDate: dateStr, snippet: content, sentBy };
        }
        byPerson[other].count += 1;
        if (!isNaN(ts) && ts > byPerson[other].lastTs) {
          byPerson[other].lastTs = ts;
          byPerson[other].lastDate = dateStr;
          byPerson[other].snippet = content;
          byPerson[other].sentBy = sentBy;
        }
      });
      out[k] = Object.entries(byPerson)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 60)
        .map(([who, v]) => ({
          WHO: who,
          MESSAGE_COUNT: v.count,
          LAST_CONTACT: v.lastDate,
          LAST_CONTACT_AGO: agoText(v.lastTs),
          SNIPPET: v.snippet,
          SENT_BY: v.sentBy,
        }));
      meta[`${k}_shown`] = Math.min(60, out[k].length);
      meta[`${k}_unique_people`] = Object.keys(byPerson).length;
        } else if (k === "Comments") {
      const sortedComments = parsedData[k].slice().sort((a, b) => (Date.parse(b.Date || b.date || "") || 0) - (Date.parse(a.Date || a.date || "") || 0));
      out[k] = sortedComments.slice(0, 40).map((c) => ({
        Date:    c.Date    || c.date    || "",
        Message: (c.Message || c.message || c.Comment || "").substring(0, 200),
        Link:    c.Link    || c.link    || "",
      }));
      meta[`${k}_shown`] = Math.min(40, total);
    } else if (k === "Recommendations_Received") {
  out[k] = parsedData[k].slice(0, 20).map((r) => ({
    WROTE_FOR_YOU: `${r["First Name"] || ""} ${r["Last Name"] || ""}`.trim(),
    THEIR_TITLE: r["Job Title"] || "",
    THEIR_COMPANY: r["Company"] || "",
    WHAT_THEY_SAID: (r["Text"] || "").substring(0, 300),
  }));
  meta[`${k}_shown`] = Math.min(20, total);
    } else if (k === "Endorsements_Received") {
      const accepted = parsedData[k].filter((e) => (e["Endorsement Status"] || "").toUpperCase() === "ACCEPTED");
      out[k] = accepted.slice(0, 30).map((e) => ({
        WHO:   `${e["Endorser First Name"] || ""} ${e["Endorser Last Name"] || ""}`.trim(),
        SKILL: e["Skill Name"] || "",
        DATE:  e["Endorsement Date"] || "",
      }));
      meta[`${k}_shown`] = Math.min(30, accepted.length);
        } else if (k === "Shares") {
      const sortedShares = parsedData[k].slice().sort((a, b) => (Date.parse(b.Date || b.date || "") || 0) - (Date.parse(a.Date || a.date || "") || 0));
      out[k] = sortedShares.slice(0, 50);
      meta[`${k}_shown`] = Math.min(50, total);
    } else {
      out[k] = parsedData[k].slice(0, 50);
      meta[`${k}_shown`] = Math.min(50, total);
    }
  });

  meta.today = new Date().toISOString().slice(0, 10);
  // Real counts, worked out here so the AI never has to count.
  if (fileKeys.includes("Endorsements_Received") && parsedData["Endorsements_Received"]?.length) {
    const per = {};
    parsedData["Endorsements_Received"].filter((e) => (e["Endorsement Status"] || "ACCEPTED").toUpperCase() === "ACCEPTED")
      .forEach((e) => { const k = (e["Skill Name"] || "").trim(); if (k) per[k] = (per[k] || 0) + 1; });
    meta.endorsements_per_skill = per;
  }
  if (fileKeys.includes("Shares") || fileKeys.includes("Comments")) {
    const DAYMS = 86400000, nowMs = Date.now();
    const shares = (parsedData["Shares"] || []).map((x) => ({ ts: Date.parse(x.Date || x.date || ""), own: !!(x.ShareCommentary || "").trim() })).filter((x) => !isNaN(x.ts));
    const comments = (parsedData["Comments"] || []).map((x) => Date.parse(x.Date || x.date || "")).filter((t) => !isNaN(t));
    const in90 = shares.filter((x) => nowMs - x.ts <= 90 * DAYMS);
    const lastPost = shares.reduce((m, x) => Math.max(m, x.ts), 0);
    const firstPost = shares.reduce((m, x) => Math.min(m, x.ts), Infinity);
    const spanWeeks = shares.length > 1 ? (lastPost - firstPost) / (7 * DAYMS) : 0;
    const every = shares.length > 1 ? Math.max(1, Math.round(spanWeeks / (shares.length - 1))) : null;
    meta.post_stats = {
      posts_last_90_days: in90.length,
      your_own_posts_last_90_days: in90.filter((x) => x.own).length,
      reposts_last_90_days: in90.filter((x) => !x.own).length,
      comments_last_90_days: comments.filter((t) => nowMs - t <= 90 * DAYMS).length,
      comments_in_file: (parsedData["Comments"] || []).length,
      comments_under_8_words: (parsedData["Comments"] || []).filter((x) => (x.Message || x.message || x.Comment || "").trim().split(/\s+/).filter(Boolean).length < 8).length,
      last_post: lastPost ? agoText(lastPost) : "no posts found",
      usual_pace: (() => {
        // Busy posters: describe the recent rate ("about 4 posts a week"), not a rounded "every week".
        const perWeekRecent = in90.length / (90 / 7);
        const perWeekAll = shares.length > 1 && spanWeeks > 0 ? (shares.length - 1) / spanWeeks : 0;
        const perWeek = in90.length >= 6 ? perWeekRecent : perWeekAll;
        if (perWeek >= 1.5) return `about ${Math.round(perWeek)} posts a week`;
        if (perWeek >= 0.75) return "about one post a week";
        return every ? `about one post every ${every === 1 ? "week" : `${every} weeks`}` : "not enough posts to tell";
      })(),
      total_posts_in_file: shares.length,
    };
  }
  const recs = parsedData["Recommendations_Received"] || [];
  // Only Hidden Nuggets (reads Recommendations) and The Gold Nugget (reads just Connections + Messages) get this list.
  const wantsRecs = fileKeys.includes("Recommendations_Received") || (fileKeys.length === 2 && fileKeys.includes("Connections") && fileKeys.includes("Messages"));
  if (recs.length && wantsRecs) meta.already_wrote_you_a_recommendation = recs.map((x) => `${x["First Name"] || ""} ${x["Last Name"] || ""}`.trim()).filter(Boolean);
  if (icpData && (icpData.client || icpData.problem)) {
    meta.user_stated_icp = { ideal_client: icpData.client || "", problem_solved: icpData.problem || "" };
  }

  if (Object.keys(out).length === 0) out["_note"] = "No matching files found. User may have uploaded Basic export.";
  if (Object.keys(meta).length > 0)  out["_meta"] = meta;
  return out;
}

// ── Intro Block ──────────────────────────────────────────────────────────────
function IntroBlock({ reportId }) {
  const text = INTROS[reportId];
  const caveat = CAVEATS[reportId];
  if (!text) return null;
  return (
    <>
      {caveat && (
                <p style={{ fontSize: 13, color: WHITE, lineHeight: 1.6, marginBottom: 20, fontStyle: "italic" }}>{caveat}</p>
      )}
            <div style={{ background: DARK_CARD, borderLeft: `3px solid ${BLUE_BRIGHT}`, borderRadius: 4, padding: "18px 22px", marginBottom: 44 }}>
        {text.split("\n\n").map((para, i) => (
          <p key={i} style={{ fontSize: 15, color: WHITE, lineHeight: 1.8, margin: i > 0 ? "12px 0 0" : 0 }}>{para}</p>
        ))}
      </div>
    </>
  );
}

// ── Report content renderer ───────────────────────────────────────────────────
const GOLD = "#f5c842";
const GOLD_GRAD = "linear-gradient(135deg, #C9A84C, #f5c842)";
// Gift a Nugget holiday banner and pricing card switch themselves off on Jan 1, 2027 (Pacific).
const GIFT_ON = Date.now() < Date.parse("2027-01-01T00:00:00-08:00");

// Calendar helpers (2.0): a block on the user's OWN calendar. Google opens prefilled;
// Outlook/Apple get an .ics download. Nobody else is invited.
function nextWeekdayAt(daysAhead = 7, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  d.setHours(hour, 0, 0, 0);
  return d;
}
const pad2 = (n) => String(n).padStart(2, "0");
const calStamp = (d) => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
function googleCalUrl(title, minutes, details, start) {
  const end = new Date(start.getTime() + minutes * 60000);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${calStamp(start)}/${calStamp(end)}&details=${encodeURIComponent(details)}`;
}
function downloadIcs(title, minutes, details, starts, perEvent) {
  const esc = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const events = starts.map((start, i) => {
    const end = new Date(start.getTime() + minutes * 60000);
    return ["BEGIN:VEVENT", `UID:nugget-${Date.now()}-${i}@getnugget.ca`, `DTSTAMP:${calStamp(new Date())}`, `DTSTART:${calStamp(start)}`, `DTEND:${calStamp(end)}`, `SUMMARY:${esc(perEvent?.[i]?.title || title)}`, `DESCRIPTION:${esc(perEvent?.[i]?.details || details)}`, "END:VEVENT"].join("\r\n");
  });
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nugget//2.0//EN", ...events, "END:VCALENDAR"].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
}

// [[CALENDAR: Title | minutes | days ahead | repeat weeks | button label]]
function CalendarButton({ spec, weeks, steps }) {
  const parts = spec.split("|").map((x) => x.trim());
  const title = parts[0] || "Nugget outreach time";
  const minutes = parseInt(parts[1], 10) || 30;
  const daysAhead = parseInt(parts[2], 10) || 7;
  const repeat = Math.max(1, parseInt(parts[3], 10) || 1);
  const label = parts[4] || (repeat > 1 ? "Schedule my spots →" : "Schedule my spot →");
  let details = "Your Nugget plan: open getnugget.ca to see this week's steps and messages.";
  const starts = Array.from({ length: repeat }, (_, i) => nextWeekdayAt(daysAhead + i * 7));
  // Every event carries the report's own steps, so the reminder itself says what to do.
  if (/run my next nugget/i.test(title)) details = "Time for your next Nugget:\n- Request a fresh copy of your LinkedIn data today (it can take up to a day to arrive)\n- Upload it at getnugget.ca and run your reports\n- See how your score moved";
  else if (steps && steps.length) details = `Your steps:\n${steps.map((x) => `- ${x}`).join("\n")}\n\nYour reports: getnugget.ca`;
  // The Gold Nugget: each weekly event is that week's worksheet (its title and its 3 steps).
  const perEvent = weeks && weeks.length >= repeat && repeat > 1
    ? weeks.slice(0, repeat).map((w) => ({ title: `Nugget: ${w.title}`, details: `This week:\n${w.steps.map((x) => `- ${x}`).join("\n")}\n\nYour full plan: getnugget.ca` }))
    : null;
  const [open, setOpen] = useState(false);
  const when = repeat > 1 ? `${repeat} blocks, one a week` : `a ${minutes}-minute block`;
  return (
    <div className="no-print" style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "20px 22px", margin: "20px 0", display: "flex", flexDirection: "column", gap: 12 }}>
      <button onClick={() => setOpen(!open)} style={{ alignSelf: "flex-start", minHeight: 46, padding: "0 20px", border: `1px solid ${BLUE_BRIGHT}`, borderRadius: 10, background: "transparent", color: WHITE, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>{label}</button>
      {open && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {repeat === 1 && <a href={googleCalUrl(title, minutes, details, starts[0])} target="_blank" rel="noreferrer" style={{ minHeight: 42, display: "inline-flex", alignItems: "center", padding: "0 16px", border: `1px solid ${BORDER}`, borderRadius: 8, color: WHITE, fontSize: 14, fontWeight: 600, textDecoration: "none" }}>Google Calendar ↗</a>}
          {repeat > 1 && starts.map((st, i) => <a key={i} href={googleCalUrl(perEvent?.[i]?.title || title, minutes, perEvent?.[i]?.details || details, st)} target="_blank" rel="noreferrer" style={{ minHeight: 42, display: "inline-flex", alignItems: "center", padding: "0 14px", border: `1px solid ${BORDER}`, borderRadius: 8, color: WHITE, fontSize: 13.5, fontWeight: 600, textDecoration: "none" }}>Google: week {i + 1} ↗</a>)}
          <button onClick={() => downloadIcs(title, minutes, details, starts, perEvent)} style={{ minHeight: 42, padding: "0 16px", border: `1px solid ${BORDER}`, borderRadius: 8, background: "transparent", color: WHITE, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Outlook or Apple (download)</button>
        </div>
      )}
      <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: MUTED }}>Add {when} to <strong style={{ color: WHITE }}>your own</strong> calendar. Just you, nobody else is invited.</p>
    </div>
  );
}

// Shown when a paid report needs the real LinkedIn file in this tab (Step C3).
function NeedFilePanel({ verb, onAdd, title, body }) {
  return (
    <div style={{ textAlign: "center", padding: "60px 32px" }}>
      <div style={{ fontSize: 38, marginBottom: 14 }}>📂</div>
      <div style={{ color: WHITE, fontSize: 15.5, fontWeight: 600, marginBottom: 8, maxWidth: 440, marginLeft: "auto", marginRight: "auto" }}>{title || `To ${verb} this report, Nugget needs your LinkedIn file again.`}</div>
      <p style={{ color: MUTED, fontSize: 13.5, lineHeight: 1.7, maxWidth: 400, margin: "0 auto" }}>{body || "Your file is never stored, so it only lives in the tab you uploaded it in. Your saved reports stay right where they are."}</p>
      <button onClick={onAdd} style={{ marginTop: 20, padding: "10px 24px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Add my LinkedIn file →</button>
    </div>
  );
}

function MessageCard({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    try { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch (e) { /* ignore */ }
  };
  return (
    <div style={{ background: DARK, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "18px 20px", margin: "14px 0", display: "flex", flexDirection: "column", gap: 12 }}>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.75, color: WHITE, whiteSpace: "pre-wrap" }}>{text}</p>
      <button className="no-print" onClick={copy} style={{ alignSelf: "flex-start", minHeight: 40, padding: "0 14px", border: `1px solid ${BLUE_BRIGHT}`, borderRadius: 8, background: "transparent", color: WHITE, fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>{copied ? "Copied ✓" : "Copy"}</button>
    </div>
  );
}

// Turns **bold** and *italics* into HTML, and drops any stray asterisks the AI leaves behind.
function inlineMd(line) {
  return line
    .replace(/\*\*(.+?)\*\*/g, `<strong style="color:${BLUE_LIGHT}">$1</strong>`)
    .replace(/(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/\*/g, "");
}
const PERSON_LABEL = /^To [^:]{1,80}:\s*$/;
const PATTERN_LINE = /^[*_\s]*(the )?pattern:/i;

const CHIP_TARGETS = [
  { re: /^the warm list/i, id: "warm", name: "The Warm List" },
  { re: /^(the )?hidden nuggets( report)?/i, id: "hidden", name: "Hidden Nuggets" },
  { re: /^the inbound report/i, id: "inbound", name: "The Inbound Report" },
  { re: /^the outbound report/i, id: "outbound", name: "The Outbound Report" },
  { re: /^the open door/i, id: "opendoor", name: "The Open Door" },
  { re: /^the line-up/i, id: "lineup", name: "The Line-Up" },
];
let pendingTab = null;   // set by a link chip so the report it opens starts on its Now what? tab
let pendingFocus = null; // the plan step's words, so the opened report can scroll to its matching step

const STOP = new Set("the a an and or to of for your you in on with from is are it its this that at by be as their they them".split(" "));
const wordsOf = (t) => (t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
function focusMatchingStep(text) {
  const want = new Set(wordsOf(text));
  if (!want.size) return;
  let best = null, bestScore = 0;
  document.querySelectorAll("[data-step]").forEach((el) => {
    if (!el.offsetParent) return; // hidden tab
    const score = wordsOf(el.getAttribute("data-step")).filter((w) => want.has(w)).length;
    if (score > bestScore) { best = el; bestScore = score; }
  });
  if (!best || bestScore < 2) return;
  best.scrollIntoView({ behavior: "smooth", block: "center" });
  const old = best.style.boxShadow;
  best.style.transition = "box-shadow 0.4s"; best.style.boxShadow = `0 0 0 2px ${GOLD}`; best.style.borderRadius = "10px";
  // Stay on long enough to read the step, then fade out slowly.
  setTimeout(() => { best.style.transition = "box-shadow 1.6s ease-out"; best.style.boxShadow = old || "0 0 0 2px transparent"; }, 8000);
}

function plainText(s) { return (s || "").replace(/\*\*/g, "").replace(/\*/g, "").trim(); }
function weeksFrom(text) {
  const weeks = [];
  let cur = null;
  (text || "").split("\n").forEach((l) => {
    const h = l.match(/^###\s+(Week\s*\d+.*)$/i);
    if (h) { cur = { title: plainText(h[1]), steps: [] }; weeks.push(cur); return; }
    if (/^##\s/.test(l) || /^###\s/.test(l)) { cur = null; return; }
    if (cur && l.startsWith("- [ ] ")) cur.steps.push(plainText(l.replace(/^- \[ \] /, "")));
  });
  return weeks;
}

function ReportContent({ text, onOpenReport }) {
  const weeks = weeksFrom(text);
  const allSteps = (text || "").split("\n").filter((l) => l.startsWith("- [ ] ")).map((l) => plainText(l.replace(/^- \[ \] /, "")));
  const lines = text.split("\n");
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith(">")) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith(">")) { buf.push(lines[i].replace(/^>\s?/, "")); i++; }
      i--;
      blocks.push({ type: "msg", text: buf.join("\n").replace(/\*/g, "").trim() });
    } else {
      blocks.push({ type: "line", text: line });
    }
  }
  // A step with two or more people gets a tick box per person (one person: the step's own tick box is enough).
  const multi = new Set();
  let people = [];
  const flush = () => { if (people.length > 1) people.forEach((k) => multi.add(k)); people = []; };
  blocks.forEach((b, k) => {
    if (b.type !== "line") return;
    const t = b.text.trim();
    if (t.startsWith("- [ ] ") || t.startsWith("## ") || t.startsWith("### ")) { flush(); }
    else if (PERSON_LABEL.test(t)) people.push(k);
  });
  flush();
  let seenInStep = 0;
  let stepsSeen = 0;
  let lastStep = "";
  return (
    <div style={{ lineHeight: 1.85 }}>
      {blocks.map((b, i) => {
        if (b.type === "msg") return <MessageCard key={i} text={b.text} />;
        const line = b.text;
        const t = line.trim();
        const cal = t.match(/^\[\[CALENDAR:(.*)\]\]$/i);
        if (cal) return <CalendarButton key={i} spec={cal[1]} weeks={weeks} steps={weeks.length ? null : allSteps} />;
        const chip = t.match(/^From\s+(.+?)\s*(?:—|–|-|:)\s+(.*)$/);
        const target = chip && CHIP_TARGETS.find((c) => c.re.test(chip[1]));
        const stepForChip = lastStep;
        const restText = chip ? chip[2].charAt(0).toUpperCase() + chip[2].slice(1) : "";
        if (target) return (
          <div key={i} style={{ margin: "14px 0 18px 36px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
            <button className="no-print" onClick={() => { if (onOpenReport) { pendingTab = "next"; pendingFocus = `${stepForChip} ${restText}`; onOpenReport(target.id, { fromPlan: true }); try { window.scrollTo({ top: 0 }); } catch (e) { /* ignore */ } } }} style={{ minHeight: 34, padding: "0 14px", borderRadius: 999, border: `1px solid ${BLUE_BRIGHT}`, background: BLUE_BRIGHT + "1f", color: BLUE_LIGHT, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>From {target.name} →</button>
            <span style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: inlineMd(restText) }} />
          </div>
        );
        if (/^\[\[GOLD:.*\]\]$/i.test(t)) return null;
        if (/^\[\[FA\]\]$/i.test(t) || t.includes("typebot.co/foundation-assessment")) return (
          <div key={i} className="no-print" style={{ marginTop: 34, border: `1px dashed ${BORDER}`, borderRadius: 12, padding: "18px 20px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
            <span style={{ fontSize: 14.5, color: MUTED, lineHeight: 1.6, flex: "1 1 260px" }}>Stuck on the headline? That's usually a positioning question, not a wording one. The free Foundation Assessment shows you where your business stands.</span>
            <a href="https://typebot.co/foundation-assessment-virtual-anna-ofhqzgy" target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", minHeight: 42, padding: "0 16px", border: `1px solid ${BLUE_BRIGHT}`, borderRadius: 8, color: WHITE, fontSize: 14, fontWeight: 600, textDecoration: "none", whiteSpace: "nowrap" }}>Show me my scorecard ↗</a>
          </div>
        );
        if (line.startsWith("## ")) { seenInStep = 0; return <h3 key={i} style={{ color: BLUE_BRIGHT, fontSize: 16, fontWeight: 700, marginTop: 34, marginBottom: 10, letterSpacing: "0.08em", textTransform: "uppercase", borderLeft: "3px solid #41a1e8", paddingLeft: 10, paddingBottom: 4 }} dangerouslySetInnerHTML={{ __html: inlineMd(line.replace("## ", "")) }} />; }
        if (line.startsWith("### ")) { seenInStep = 0; return <h4 key={i} style={{ color: BLUE_LIGHT, fontSize: 15, fontWeight: 700, marginTop: 34, marginBottom: 6 }} dangerouslySetInnerHTML={{ __html: inlineMd(line.replace("### ", "")) }} />; }
        if (PERSON_LABEL.test(t)) {
          const first = seenInStep === 0; seenInStep += 1;
          const wrap = first ? { marginTop: 14 } : PERSON_GAP;
          if (multi.has(i)) return <label key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer", ...wrap }}><input type="checkbox" style={{ width: 20, height: 20, marginTop: 3, accentColor: GOLD, flexShrink: 0 }} /><span style={{ fontSize: 15, fontWeight: 600, color: WHITE }}>{t.replace(/:\s*$/, "")}</span></label>;
          return <div key={i} style={{ fontSize: 13.5, color: MUTED, ...wrap }}>{t}</div>;
        }
        if (PATTERN_LINE.test(t)) {
          const body = t.replace(/\*/g, "").replace(/^_+|_+$/g, "").replace(/^\s*(the )?pattern:\s*/i, "");
          return <p key={i} style={{ margin: "0 0 8px", fontSize: 13.5, color: MUTED, lineHeight: 1.6 }}><span style={{ fontWeight: 600 }}>Pattern:</span> {body}</p>;
        }
        const html = inlineMd(line);
        if (line.match(/^\d+\./)) return <div key={i} style={{ display: "flex", gap: 12, margin: "14px 0", paddingLeft: 8 }}><span style={{ color: BLUE_BRIGHT, fontWeight: 700, minWidth: 20, fontSize: 13 }}>{line.match(/^\d+/)[0]}.</span><p style={{ color: WHITE, margin: 0, fontSize: 14.5, flex: 1 }} dangerouslySetInnerHTML={{ __html: html.replace(/^\d+\./, "") }} /></div>;
        if (line.startsWith("- [ ] ")) { seenInStep = 0; stepsSeen += 1; lastStep = plainText(line.replace(/^- \[ \] /, "")); return <label key={i} data-step={lastStep} style={{ display: "flex", gap: 12, ...(stepsSeen === 1 ? FIRST_STEP : STEP_GAP), marginBottom: 8, paddingLeft: 4, alignItems: "flex-start", cursor: "pointer" }}><input type="checkbox" style={{ width: 20, height: 20, marginTop: 3, accentColor: GOLD, flexShrink: 0 }} /><span style={{ color: WHITE, margin: 0, fontSize: 15.5, fontWeight: 600, lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: html.replace(/^- \[ \] /, "") }} /></label>; }
        if (line.startsWith("- ") || line.startsWith("• ")) return <div key={i} style={{ display: "flex", gap: 10, margin: "12px 0", paddingLeft: 8 }}><span style={{ color: BLUE_BRIGHT, marginTop: 8, width: 5, height: 5, borderRadius: "50%", background: BLUE_BRIGHT, flexShrink: 0, display: "block" }} /><p style={{ color: WHITE, margin: 0, fontSize: 14.5 }} dangerouslySetInnerHTML={{ __html: html.replace(/^[-•]\s/, "") }} /></div>;
        if (t === "---") return <div key={i} style={{ height: 1, background: BORDER, margin: "22px 0" }} />;
        if (t === "") return <div key={i} style={{ height: 6 }} />;
        if (/^\*\*[^*]+\*\*\s*·/.test(t)) return <p key={i} style={{ fontSize: 15, margin: "30px 0 8px", color: WHITE, lineHeight: 1.85 }} dangerouslySetInnerHTML={{ __html: html }} />;
        return <p key={i} style={{ fontSize: 15, margin: "12px 0", color: WHITE, lineHeight: 1.85 }} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </div>
  );
}

// Now what? spacing: people inside a step get a faint divider; steps get a bigger gap.
const PERSON_GAP = { borderTop: `1px solid ${BORDER}88`, marginTop: 22, paddingTop: 20 };
const STEP_GAP = { borderTop: `1px solid ${BORDER}88`, marginTop: 34, paddingTop: 30 };
const FIRST_STEP = { marginTop: 30 };

// ── Two tabs (2.0): "What Nugget found" / "Now what? ✦" ─────────────────────────────
const REPORT_ORDER = ["opendoor", "lineup", "warm", "hidden", "inbound", "outbound", "gold"];
const REPORT_SHORT = { opendoor: "The Open Door", lineup: "The Line-Up", warm: "The Warm List", hidden: "Hidden Nuggets", inbound: "The Inbound Report", outbound: "The Outbound Report", gold: "The Gold Nugget" };

function TwoTabs({ found, nowWhat, goldLine, nextId, onNext, footer }) {
  const [tab, setTab] = useState(() => { const t = pendingTab; pendingTab = null; return t || "found"; });
  useEffect(() => {
    if (!pendingFocus) return;
    const f = pendingFocus; pendingFocus = null;
    const timer = setTimeout(() => focusMatchingStep(f), 250);
    return () => clearTimeout(timer);
  }, []);
  const tabStyle = (on) => ({ minHeight: 50, padding: "0 20px", background: "transparent", border: "none", borderBottom: `3px solid ${on ? GOLD : "transparent"}`, color: on ? WHITE : MUTED, fontSize: 16, fontWeight: on ? 700 : 500, cursor: "pointer", marginBottom: -1 });
  const go = (t) => { setTab(t); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { /* ignore */ } };
  return (
    <div>
      <div className="no-print" role="tablist" style={{ display: "flex", gap: 4, borderBottom: `1px solid ${BORDER}`, marginBottom: 28 }}>
        <button role="tab" aria-selected={tab === "found"} onClick={() => go("found")} style={tabStyle(tab === "found")}>What Nugget found</button>
        <button role="tab" aria-selected={tab === "next"} onClick={() => go("next")} style={tabStyle(tab === "next")}>Now what? ✦</button>
      </div>
      <div className={tab === "found" ? "" : "print-show"} style={{ display: tab === "found" ? "block" : "none" }}>
        {found}
        <button className="no-print" onClick={() => go("next")} style={{ width: "100%", minHeight: 84, marginTop: 30, padding: "20px 26px", border: "none", borderRadius: 16, background: GOLD_GRAD, color: DARK, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap", cursor: "pointer", textAlign: "left" }}>
          <span style={{ fontSize: 17, fontWeight: 700 }}>✦ {goldLine || "Your next steps are ready"}</span>
          <span style={{ fontFamily: "Georgia, serif", fontSize: 17, fontWeight: 700, whiteSpace: "nowrap" }}>Okay, now what? →</span>
        </button>
      </div>
      <div className={tab === "next" ? "" : "print-show"} style={{ display: tab === "next" ? "block" : "none" }}>
        {nowWhat}
        {footer}
        <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "space-between", alignItems: "center", marginTop: 32 }}>
          <button onClick={() => go("found")} style={{ minHeight: 46, padding: "0 18px", border: `1px solid ${BORDER}`, borderRadius: 10, background: "transparent", color: MUTED, fontSize: 14.5, fontWeight: 600, cursor: "pointer" }}>← Back to what Nugget found</button>
          {nextId && onNext && <button onClick={() => { onNext(nextId); try { window.scrollTo({ top: 0 }); } catch (e) { /* ignore */ } }} style={{ minHeight: 52, padding: "0 26px", border: "none", borderRadius: 10, background: `linear-gradient(135deg, ${BLUE_MID}, #2f84d4)`, color: "#fff", fontSize: 16, fontWeight: 700, fontFamily: "Georgia, serif", cursor: "pointer" }}>Next: {REPORT_SHORT[nextId]} →</button>}
        </div>
      </div>
    </div>
  );
}

// AI reports: the model writes "## Now what?" to start tab 2, and one [[GOLD: …]] line for the gold bar.
function TabbedReport({ text: rawText, reportId, onNext, footer }) {
  const text = removeThinkingAloud(rawText);
  // Find where "Now what?" starts. Forgiving: any heading style ("## Now what?", "**Now What:**", "# Now what"),
  // and if the AI left the heading out, split just before the time line or the first tick-box step.
  let m = text.match(/^[ \t]*(?:#{1,4}[ \t]*)?(?:\*\*)?[ \t]*Now what\b[^\n]*$/im);
  let cutEnd = m ? m.index + m[0].length : -1;
  let cutStart = m ? m.index : -1;
  if (!m) {
    const step = text.search(/^- \[ \] /m);
    if (step > 0) {
      const before = text.slice(0, step);
      const timeLine = before.search(/^\*\*Your (next|month)[^\n]*$/im);
      cutStart = cutEnd = timeLine >= 0 ? timeLine : step;
    }
  }
  const idx = REPORT_ORDER.indexOf(reportId);
  const nextId = idx >= 0 && idx < REPORT_ORDER.length - 1 ? REPORT_ORDER[idx + 1] : null;
  if (cutStart < 0) return <><ReportContent text={text} />{footer}</>;
  const found = text.slice(0, cutStart);
  const nowWhat = text.slice(cutEnd);
  const gold = (text.match(/\[\[GOLD:(.*?)\]\]/i) || [])[1];
  return <TwoTabs found={<ReportContent text={found} onOpenReport={onNext} />} nowWhat={<ReportContent text={nowWhat} onOpenReport={onNext} />} goldLine={gold && gold.trim()} nextId={nextId} onNext={onNext} footer={footer} />;
}

// ── Upgrade CTA card (shown at the bottom of free reports) ────────────────────
function UpgradeCTA({ text, onPricing }) {
  return (
    <div className="no-print" style={{ background: `linear-gradient(135deg, #1a1200, ${DARK_CARD})`, border: "1px solid #C9A84C66", borderRadius: 12, padding: "24px 28px", marginTop: 28, textAlign: "center" }}>
      <p style={{ fontSize: 14, color: WHITE, lineHeight: 1.7, marginBottom: 18 }}>{text}</p>
            <button onClick={() => { if (onPricing) { onPricing(); } else { const el = document.getElementById("pricing-section"); if (el) el.scrollIntoView({ behavior: "smooth" }); } }} style={{ display: "inline-block", padding: "12px 28px", background: "linear-gradient(135deg, #C9A84C, #f5c842)", color: "#0a1628", borderRadius: 8, fontSize: 14, fontWeight: 700, border: "none", cursor: "pointer" }}>Unlock all 5 reports →</button>
    </div>
  );
}

// ── Company clustering (isolated from role-bucket logic above) ─────────────────
const COMPANY_CLUSTER_NOISE = new Set([
  "self-employed", "self employed", "freelance", "freelancer",
  "independent", "independent consultant", "consultant",
  "n/a", "none", "-", "retired", "various clients",
  "stealth", "stealth startup", "undisclosed",
  "linkedin", "upwork", "fiverr",
]);

function getCompanyClusters(connections) {
  const groups = {};
  connections.forEach((c) => {
    const raw = (c["Company"] || "").trim();
    if (!raw) return;
    const key = raw.toLowerCase().replace(/\s+/g, " ");
    if (COMPANY_CLUSTER_NOISE.has(key)) return;
    if (!groups[key]) groups[key] = { name: raw, connections: [] };
    groups[key].connections.push(c);
  });
  return Object.values(groups)
    .filter((g) => g.connections.length >= 2)
    .sort((a, b) => b.connections.length - a.connections.length);
}

// ── The Line-Up report (2.0: grouped by time since connecting) ─────────────────
const LINEUP_GROUPS = [
  { id: "d30", label: "Last 30 days", hint: "Brand new. The best time to say hello is now.", max: 30 },
  { id: "d90", label: "Last 3 months", hint: "Still fresh enough for an easy hello.", max: 91 },
  { id: "y1", label: "This past year", hint: "Worth a quick check-in if you never really talked.", max: 365 },
  { id: "old", label: "More than a year", hint: "The long list. Chip away at it: start with 2 or 3, then work through the rest over time.", max: Infinity },
];

function LineUpReport({ connections, onNext, upgrade }) {
  const [open, setOpen] = useState(null);
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState({});

  if (!connections || connections.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "48px 32px", color: MUTED, fontSize: 14 }}>
        No connections loaded yet. Upload your LinkedIn data to see The Line-Up.
      </div>
    );
  }

  const DAY = 86400000;
  const now = Date.now();
  const people = connections.map((c) => {
    const ts = Date.parse(c["Connected On"] || "");
    return { c, ts: isNaN(ts) ? 0 : ts, name: `${c["First Name"] || ""} ${c["Last Name"] || ""}`.trim() || "—", first: (c["First Name"] || "").trim() };
  }).sort((a, b) => b.ts - a.ts);

  const groups = {};
  LINEUP_GROUPS.forEach((g) => { groups[g.id] = []; });
  people.forEach((p) => {
    const days = p.ts ? (now - p.ts) / DAY : Infinity;
    const g = LINEUP_GROUPS.find((x) => days <= x.max) || LINEUP_GROUPS[3];
    groups[g.id].push(p);
  });
  const defaultOpen = (LINEUP_GROUPS.find((g) => g.id !== "old" && groups[g.id].length) || LINEUP_GROUPS[0]).id;
  const openId = open === null ? defaultOpen : open;

  // Pace: last 12 months, month by month
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() - (11 - i));
    const e = new Date(d); e.setMonth(e.getMonth() + 1);
    return { label: d.toLocaleDateString("en-CA", { month: "short" }), n: people.filter((p) => p.ts >= d.getTime() && p.ts < e.getTime()).length };
  });
  const yearTotal = months.reduce((a, m) => a + m.n, 0);
  const perWeek = yearTotal / 52;
  const recent = (months[9].n + months[10].n + months[11].n) / 3;
  const earlier = months.slice(0, 9).reduce((a, m) => a + m.n, 0) / 9;
  const trend = earlier === 0 ? (recent > 0 ? "up" : "flat") : recent > earlier * 1.2 ? "up" : recent < earlier * 0.8 ? "down" : "flat";
  const trendTag = { up: "Picking up", flat: "Holding steady", down: "Slowing down" }[trend];
  const trendLine = {
    up: "You're meeting more people lately. Now make sure they hear from you.",
    flat: "A steady rhythm. The trick is turning new names into real conversations.",
    down: perWeek >= 1 ? "Fewer new connections lately. A few hellos a week keeps the door open." : "Fewer new connections lately. A couple of hellos a month keeps the door open.",
  }[trend];
  const paceText = perWeek >= 1 ? `About ${Math.round(perWeek)} new connection${Math.round(perWeek) === 1 ? "" : "s"} a week` : `About ${Math.max(1, Math.round(yearTotal / 12))} new connection${Math.round(yearTotal / 12) === 1 ? "" : "s"} a month`;
  const maxN = Math.max(1, ...months.map((m) => m.n));

  const q = search.trim().toLowerCase();
  const matches = q ? people.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 12) : [];
  const fmt = (ts) => ts ? new Date(ts).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : "—";
  const row = (p, i) => {
    const url = p.c["URL"] || "";
    return (
      <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "12px 16px", background: DARK, border: `1px solid ${BORDER}`, borderRadius: 10, marginBottom: 8 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: WHITE }}>{url ? <a href={url} target="_blank" rel="noreferrer" style={{ color: WHITE, textDecoration: "none" }}>{p.name} <span style={{ color: BLUE_BRIGHT }}>↗</span></a> : p.name}</span>
        <span style={{ fontSize: 13.5, color: MUTED }}>Connected {fmt(p.ts)}</span>
      </div>
    );
  };

  const found = (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ background: `linear-gradient(160deg, #1a1200 0%, ${DARK_CARD} 100%)`, border: "1px solid #C9A84C", borderRadius: 16, padding: "24px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span style={{ fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 700, color: GOLD }}>{paceText}</span>
          <span style={{ padding: "3px 12px", borderRadius: 999, background: "#3a2e0a", color: GOLD, fontSize: 13, fontWeight: 700 }}>{trendTag}</span>
        </div>
        <div aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 70 }}>
          {months.map((m, i) => (
            <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <div style={{ width: "100%", height: Math.max(3, Math.round((m.n / maxN) * 54)), borderRadius: 4, background: i >= 9 ? GOLD_GRAD : BLUE_BRIGHT }} />
              <span style={{ fontSize: 10.5, color: MUTED }}>{m.label}</span>
            </div>
          ))}
        </div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: WHITE }}>{trendLine} You've got {people.length.toLocaleString()} connections in all.</p>
      </div>

      <div className="no-print" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <input type="text" aria-label="Find someone by name" placeholder="Find someone by name…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ padding: "12px 14px", background: DARK, border: `1px solid ${BLUE_BRIGHT}44`, borderRadius: 10, color: WHITE, fontSize: 15 }} />
        {q && (matches.length ? matches.map(row) : <div style={{ color: MUTED, fontSize: 14 }}>No one by that name.</div>)}
      </div>

      {LINEUP_GROUPS.map((g) => {
        const list = groups[g.id];
        const isOpen = openId === g.id;
        const lim = shown[g.id] || 8;
        return (
          <section key={g.id} style={{ background: DARK_CARD, border: `1px solid ${g.id === defaultOpen ? "#C9A84C" : BORDER}`, borderRadius: 16, overflow: "hidden" }}>
            <button onClick={() => setOpen(isOpen ? "" : g.id)} aria-expanded={isOpen} style={{ width: "100%", minHeight: 62, padding: "16px 22px", background: "transparent", border: "none", color: WHITE, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, cursor: "pointer", textAlign: "left" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 17, fontWeight: 700 }}>{g.label} · {list.length.toLocaleString()}</span><span style={{ fontSize: 14, color: "#c9dcf3" }}>{g.hint}</span></span>
              <span style={{ color: g.id === defaultOpen ? GOLD : BLUE_LIGHT, fontSize: 20 }}>{isOpen ? "−" : "+"}</span>
            </button>
            {isOpen && (
              <div style={{ padding: "0 22px 20px" }}>
                {list.length === 0 && <div style={{ color: MUTED, fontSize: 14 }}>Nobody here yet.</div>}
                {list.slice(0, lim).map(row)}
                {list.length > lim && <button className="no-print" onClick={() => setShown({ ...shown, [g.id]: lim + 40 })} style={{ marginTop: 6, minHeight: 40, padding: "0 16px", border: `1px solid ${BORDER}`, borderRadius: 8, background: "transparent", color: MUTED, fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>Show more ({(list.length - lim).toLocaleString()} left)</button>}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );

  // The 5 newest people, from the freshest group that has anyone in it.
  const helloSource = ["d30", "d90", "y1"].find((id) => groups[id].length) || "old";
  const hello = groups[helloSource].slice(0, 5);
  const monthOf = (ts) => ts ? new Date(ts).toLocaleDateString("en-CA", { month: "long" }) : "a while back";
  const PROFILE_BITS = [
    '[Their last post, or how long they\'ve been in business: "Congrats on 2 years! How\'s the adventure been so far?"]',
    "[Mention their last post: what stuck with you, and ask them about it.]",
    "[Their last post or their business anniversary: pick one and ask about it.]",
  ];
  const helloText = (p, i) => {
    const days = p.ts ? (now - p.ts) / DAY : Infinity;
    const open = days <= 91 ? `Hi ${p.first || "there"}, thanks for connecting!` : `Hi ${p.first || "there"}, we connected back in ${monthOf(p.ts)} and I never said a proper hello!`;
    return `${open} ${PROFILE_BITS[i % PROFILE_BITS.length]}`;
  };
  const pattern = (t) => <p style={{ margin: "0 0 8px 32px", fontSize: 13.5, color: MUTED, lineHeight: 1.6 }}><span style={{ fontWeight: 600 }}>Pattern:</span> {t}</p>;
  const tickRow = (label, size = 16) => (
    <label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}><input type="checkbox" style={{ width: 20, height: 20, marginTop: 3, accentColor: GOLD, flexShrink: 0 }} /><span style={{ fontSize: size, fontWeight: 600, color: WHITE }}>{label}</span></label>
  );
  // Pace + 1: weekly for people who already connect weekly, monthly for everyone else.
  const weekly = perWeek >= 1;
  const monthly = yearTotal / 12;
  const paceGoal = weekly ? `${Math.round(perWeek) + 1} new connections a week` : `${Math.max(1, Math.round(monthly)) + 1} new connections a month`;
  const helloHead = helloSource === "d30" || helloSource === "d90" ? `Say hello to your ${hello.length === 1 ? "newest connection" : `${hello.length} newest connections`}` : `Say hello to the ${hello.length === 1 ? "person" : `${hello.length} people`} you connected with most recently`;
  const nowWhat = (
    <div>
      <p style={{ fontSize: 16, lineHeight: 1.7, color: WHITE, margin: "0 0 8px" }}><strong style={{ color: BLUE_LIGHT }}>Your next 15 minutes.</strong> Three small moves. Tick them off as you go.</p>
      <div style={{ ...FIRST_STEP, marginBottom: 6, fontSize: 16, fontWeight: 700, color: WHITE }}>{helloHead}</div>
      <p style={{ margin: "0 0 6px", fontSize: 14.5, color: MUTED }}>Connecting isn't the relationship. The first message is. Take 30 seconds on their profile, then make each one yours.</p>
      {hello.map((p, i) => (
        <div key={i} style={i === 0 ? { marginTop: 18 } : PERSON_GAP}>
          {tickRow(`To ${p.name}`, 15)}
          <p style={{ margin: "4px 0 0 32px", fontSize: 13.5, color: MUTED }}>Connected {fmt(p.ts)}</p>
          <div style={{ marginLeft: 32 }}><MessageCard text={helloText(p, i)} /></div>
          {pattern("a proper hello → one real thing from their profile → let them talk.")}
        </div>
      ))}
      <div style={{ ...STEP_GAP, marginBottom: 6 }}>{tickRow("Reconnect with 3 people from more than a year ago")}</div>
      <p style={{ margin: "0 0 6px 32px", fontSize: 14.5, color: MUTED }}>Open "More than a year" and pick 3 you'd genuinely like to hear from. Here's an easy way back in:</p>
      <div style={{ marginLeft: 32 }}><MessageCard text={"Hi [first name], we connected back in [year] and I realised we never properly caught up! [Their last post, or how long they've been in business.]"} /></div>
      {pattern("own the gap → one real thing from their profile → let them talk.")}
      <div style={{ ...STEP_GAP, marginBottom: 6 }}>{tickRow(`Keep the door open: ${paceGoal}`)}</div>
      <p style={{ margin: "0 0 6px 32px", fontSize: 14.5, color: MUTED }}>That's your usual pace plus one. Small and steady beats a big push you can't keep up.</p>
      <CalendarButton spec="Nugget: say hello to new connections | 15 | 7 | 4" steps={[
        hello.length ? `Say hello to ${hello.map((p) => p.name).join(", ")}` : "Say hello to your newest connections",
        'Reconnect with 3 people from "More than a year"',
        `Keep the door open: ${paceGoal}`,
      ]} />
      {upgrade && (
        <div className="no-print" style={{ background: `linear-gradient(135deg, #1a1200, ${DARK_CARD})`, border: "1px solid #C9A84C", borderRadius: 16, padding: "24px 26px", marginTop: 28, display: "flex", flexDirection: "column", gap: 14 }}>
          <span style={{ fontFamily: "Georgia, serif", fontSize: 21, fontWeight: 700, color: WHITE }}>You've got {people.length.toLocaleString()} names. Which 15 are worth a conversation right now?</span>
          <span style={{ fontSize: 15, lineHeight: 1.7, color: "#c9dcf3" }}>The Warm List reads your messages and finds who's waiting on a reply, who's gone quiet, and who you've barely started with, with every message written for you.</span>
          <button onClick={upgrade} style={{ alignSelf: "flex-start", minHeight: 48, padding: "0 22px", border: "none", borderRadius: 10, background: GOLD_GRAD, color: DARK, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Show me who's warm →</button>
        </div>
      )}
    </div>
  );

  return <TwoTabs found={found} nowWhat={nowWhat} goldLine="Your hello starters are waiting" nextId="warm" onNext={onNext} />;
}

// ── The Open Door report ────────────────────────────────────────────────────
function OpenDoorReport({ invitations, onNext }) {
  const list = invitations || [];
  const incoming = list
    .filter(inv => (inv["Direction"] || "").toUpperCase() === "INCOMING")
    .slice()
    .sort((a, b) => (Date.parse(b["Sent At"] || "") || 0) - (Date.parse(a["Sent At"] || "") || 0));
  const outgoing = list
    .filter(inv => (inv["Direction"] || "").toUpperCase() === "OUTGOING")
    .slice()
    .sort((a, b) => (Date.parse(a["Sent At"] || "") || 0) - (Date.parse(b["Sent At"] || "") || 0));

  const daysAgo = (dateStr) => {
    const ts = Date.parse(dateStr || "");
    if (isNaN(ts)) return null;
    return Math.max(0, Math.floor((Date.now() - ts) / 86400000));
  };



  // Rows: incoming notes are THEIR words (reply to them); outgoing notes are the user's own words.
  const OpenDoorRow = ({ name, days, url, note, ownNote, isLast }) => (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, padding: "16px 18px", borderBottom: isLast ? "none" : `1px solid ${BORDER}`, background: DARK }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap", marginBottom: (note || ownNote) ? 4 : 0 }}>
          <span className="print-dark" style={{ fontSize: 14, fontWeight: 700, color: WHITE }}>{name}</span>
          <span className="print-dark" style={{ fontSize: 13, color: MUTED }}>{days === null ? "" : `${days} day${days === 1 ? "" : "s"} ago`}</span>
        </div>
        {note && (
          <p style={{ fontSize: 15, fontStyle: "italic", color: WHITE, lineHeight: 1.65, margin: "5px 0 0", paddingLeft: 12, borderLeft: `2px solid ${BORDER}` }}>
            "{note}"
            <span style={{ display: "block", fontSize: 12.5, fontStyle: "normal", color: MUTED, marginTop: 4 }}>Reply to what they said.</span>
          </p>
        )}
        {ownNote && (
          <p style={{ fontSize: 14, color: MUTED, lineHeight: 1.6, margin: "5px 0 0", paddingLeft: 12, borderLeft: `2px solid ${BORDER}` }}>
            <span style={{ fontWeight: 600 }}>Your note:</span> <span style={{ fontStyle: "italic" }}>"{ownNote}"</span>
          </p>
        )}
      </div>
      {url && (
        <a href={url} target="_blank" rel="noreferrer" style={{ flexShrink: 0, fontSize: 13, fontWeight: 600, color: BLUE_LIGHT, textDecoration: "none", border: `1px solid ${BORDER}`, borderRadius: 7, padding: "7px 12px", whiteSpace: "nowrap" }}>View Profile ↗</a>
      )}
    </div>
  );

  const OpenDoorEmpty = ({ glyph, children }) => (
    <div style={{ textAlign: "center", padding: "40px 28px", border: `1px dashed ${BORDER}`, borderRadius: 10, background: DARK }}>
      <div style={{ fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 700, background: `linear-gradient(90deg, ${BLUE_BRIGHT}, ${BLUE_LIGHT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: 8 }}>{glyph}</div>
      <p style={{ fontSize: 13.5, lineHeight: 1.7, color: MUTED, maxWidth: 380, margin: "0 auto" }}>{children}</p>
    </div>
  );

  const ageOf = (inv) => daysAgo(inv["Sent At"]);
  const withNote = incoming.filter((inv) => (inv["Message"] || "").trim());
  const waiting  = incoming.filter((inv) => !(inv["Message"] || "").trim());
  const fresh  = outgoing.filter((inv) => { const d = ageOf(inv); return d !== null && d < 30; });
  const nudge  = outgoing.filter((inv) => { const d = ageOf(inv); return d !== null && d >= 30 && d <= 60; });
  const letGo  = outgoing.filter((inv) => { const d = ageOf(inv); return d !== null && d > 60; });
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  const SectionHead = ({ title, count, gold }) => (
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 12 }}>
      <div style={{ width: 3, alignSelf: "stretch", background: gold ? GOLD : BLUE_BRIGHT, borderRadius: 2 }} />
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: gold ? GOLD : BLUE_LIGHT }}>{title}</div>
      {count !== undefined && <div style={{ fontSize: 12, color: MUTED }}>{count}</div>}
    </div>
  );
  const Rows = ({ items, nameKey, urlKey, mine }) => (
    <div style={{ border: `1px solid ${BORDER}`, borderRadius: 10, overflow: "hidden" }}>
      {items.map((inv, i) => {
        const msg = (inv["Message"] || "").trim();
        return <OpenDoorRow key={i} name={inv[nameKey] || "—"} days={ageOf(inv)} url={inv[urlKey]} note={mine ? "" : msg} ownNote={mine ? msg : ""} isLast={i === items.length - 1} />;
      })}
    </div>
  );
  const OneLine = ({ children }) => (
    <p style={{ fontSize: 15, lineHeight: 1.7, color: WHITE, margin: "0 0 14px" }}>{children}</p>
  );
  const tidyBtn = (
    <a href="https://www.linkedin.com/mynetwork/invitation-manager/sent/" target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", minHeight: 42, padding: "0 16px", border: `1px solid ${BORDER}`, borderRadius: 8, color: WHITE, fontSize: 14, fontWeight: 600, textDecoration: "none" }}>Tidy up on LinkedIn ↗</a>
  );
  const section = { marginBottom: 36 };

  const found = (
    <div>
      <div style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "18px 20px", marginBottom: 22, fontSize: 15, lineHeight: 1.7, color: WHITE }}>
        Every name on this list has a LinkedIn profile sitting right there — recent posts, mutual connections, where they're based, what they studied. A 30-second look beats a generic <strong style={{ color: BLUE_LIGHT, fontWeight: 600 }}>"What are you working on these days?"</strong> every time.
      </div>

      <p style={{ fontSize: 15.5, fontWeight: 700, color: BLUE_LIGHT, margin: "0 0 30px" }}>
        {plural(withNote.length, "left you a note", "left you a note")} · {waiting.length} waiting on your yes · {nudge.length} worth a nudge
      </p>

      {incoming.length === 0 && (
        <div style={section}><OpenDoorEmpty glyph="✓">You're fully caught up — every invite in your inbox has been handled. That's rare.</OpenDoorEmpty></div>
      )}

      {withNote.length > 0 && (
        <div style={section}>
          <SectionHead title="They left you a note" count={withNote.length} gold />
          <OneLine>They took the time to write. Accepting isn't the finish line, it's the start: answer what they actually said.</OneLine>
          <Rows items={withNote} nameKey="From" urlKey="inviterProfileUrl" />
        </div>
      )}

      {waiting.length > 0 && (
        <div style={section}>
          <SectionHead title="Waiting on your yes" count={waiting.length} />
          <OneLine>Before you accept, take 30 seconds on their profile. Anything you have in common? Mention it in a quick hello.</OneLine>
          <Rows items={waiting} nameKey="From" urlKey="inviterProfileUrl" />
        </div>
      )}

      <div style={section}>
        <SectionHead title="Worth a nudge" count={nudge.length} />
        {nudge.length > 0 ? (
          <>
            <OneLine>Invites you sent 30 to 60 days ago. Silence usually isn't a no, it's a busy week or a buried notification.</OneLine>
            <Rows items={nudge} nameKey="To" urlKey="inviteeProfileUrl" mine />
          </>
        ) : (
          <OneLine><span style={{ color: MUTED }}>Nobody in this window right now.</span></OneLine>
        )}
      </div>

      {fresh.length > 0 && (
        <div style={section}>
          <SectionHead title="Fresh" count={fresh.length} />
          <OneLine>{plural(fresh.length, "invite", "invites")} sent in the last 30 days. Nothing to do yet.</OneLine>
        </div>
      )}

      {letGo.length > 0 && (
        <div style={section}>
          <SectionHead title="Ready to let go" count={letGo.length} />
          <OneLine>{plural(letGo.length, "invite is", "invites are")} more than 60 days old. Withdrawing them keeps your list clean, and a short list of live invites beats a long one of stale ones.</OneLine>
          {tidyBtn}
        </div>
      )}

      {outgoing.length === 0 && (
        <div style={section}><OpenDoorEmpty glyph="→">No invites out right now. Sending a few most weeks keeps new people coming in. Reach for people who fit your ideal Client, or who work closely with people who do.</OpenDoorEmpty></div>
      )}
    </div>
  );

  const firstOf = (n) => (n || "").trim().split(/\s+/)[0] || "there";
  const tick = (label, bold = true) => (
    <label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}>
      <input type="checkbox" style={{ width: 20, height: 20, marginTop: 3, accentColor: GOLD, flexShrink: 0 }} />
      <span style={{ fontSize: bold ? 16 : 15, fontWeight: bold ? 600 : 600, color: WHITE }}>{label}</span>
    </label>
  );
  const stepHead = (t, sub) => (
    <div style={{ ...FIRST_STEP, marginBottom: 6 }}>
      <div style={{ fontSize: 16, fontWeight: 700, color: WHITE }}>{t}</div>
      {sub && <p style={{ margin: "6px 0 0", fontSize: 14.5, color: MUTED, lineHeight: 1.6 }}>{sub}</p>}
    </div>
  );
  const patternLine = (t) => <p style={{ margin: "0 0 8px 32px", fontSize: 13.5, color: MUTED, lineHeight: 1.6 }}><span style={{ fontWeight: 600 }}>Pattern:</span> {t}</p>;
  const replyNotes = withNote.slice(0, 5);
  // Three rotating starters. The specific part (their last post, or how long they've been in business) is theirs to fill in.
  const STARTERS = [
    { text: (n) => `Hi ${n}, thanks so much for your note! [Answer what they said.] [Mention their last post: what stuck with you, and ask them about it.]`, pattern: "thank them → answer what they said → pick up their last post." },
    { text: (n) => `Hi ${n}, so good to hear from you! [Answer what they said.] [Check how long they've been in business. Just hit 2 years? "Congrats on 2 years! How's the adventure been so far?"]`, pattern: "warm hello → answer what they said → celebrate a milestone." },
    { text: (n) => `Hi ${n}, your note made my day, thank you! [Answer what they said.] [Their last post or their business anniversary: pick one and ask about it.]`, pattern: "say how their note landed → answer what they said → one real thing from their profile." },
  ];
  const steps = [replyNotes.length > 0, waiting.length > 0, nudge.length > 0, letGo.length > 0].filter(Boolean).length;
  const countWord = ["No", "One", "Two", "Three", "Four"][steps] || String(steps);

  const nowWhat = (
    <div>
      <p style={{ fontSize: 16, lineHeight: 1.7, color: WHITE, margin: "0 0 8px" }}>
        {steps === 0
          ? <><strong style={{ color: BLUE_LIGHT }}>Nothing waiting on you.</strong> Every invite is handled. Come back after your next LinkedIn download.</>
          : <><strong style={{ color: BLUE_LIGHT }}>Your next 10 to 15 minutes.</strong> {countWord} small move{steps === 1 ? "" : "s"}, in this order. Tick them off as you go.</>}
      </p>

      {replyNotes.length > 0 && (
        <>
          {stepHead(`Reply to the ${plural(replyNotes.length, "person", "people")} who left you a note`, "Accept, then answer what they actually said. Here's a start you can make your own:")}
          {replyNotes.map((inv, i) => (
            <div key={i} style={i === 0 ? { marginTop: 18 } : PERSON_GAP}>
              {tick(`To ${inv["From"]}`, false)}
              <p style={{ margin: "6px 0 0 32px", fontSize: 13.5, color: MUTED, lineHeight: 1.6, fontStyle: "italic" }}>They said: "{(inv["Message"] || "").trim()}"</p>
              <div style={{ marginLeft: 32 }}><MessageCard text={STARTERS[i % STARTERS.length].text(firstOf(inv["From"]))} /></div>
              {patternLine(STARTERS[i % STARTERS.length].pattern)}
            </div>
          ))}
        </>
      )}

      {waiting.length > 0 && (
        <>
          <div style={{ ...(replyNotes.length ? STEP_GAP : FIRST_STEP), marginBottom: 6 }}>{tick(`Accept the ${plural(waiting.length, "other invite", "other invites")} and say hello`)}</div>
          <p style={{ margin: "0 0 6px 32px", fontSize: 14.5, color: MUTED, lineHeight: 1.6 }}>Take 30 seconds on their profile first. A short, real hello beats a silent accept.</p>
          <div style={{ marginLeft: 32 }}><MessageCard text={'Hi [first name], thanks for connecting! [Their last post, or how long they\'ve been in business: "Congrats on 2 years! How\'s the adventure been so far?"]'} /></div>
          {patternLine("thank them → one real thing from their profile → let them talk.")}
        </>
      )}

      {nudge.length > 0 && (
        <>
          <div style={{ ...(replyNotes.length || waiting.length ? STEP_GAP : FIRST_STEP), marginBottom: 6 }}>{tick(`Give a gentle nudge to ${plural(nudge.length, "invite", "invites")} from 30 to 60 days ago`)}</div>
          <p style={{ margin: "0 0 6px 32px", fontSize: 14.5, color: MUTED, lineHeight: 1.6 }}>You can't message them yet, so show up instead: like or leave a thoughtful comment on one of their recent posts. It puts your name back in front of them.</p>
        </>
      )}

      {letGo.length > 0 && (
        <>
          <div style={{ ...(replyNotes.length || waiting.length || nudge.length ? STEP_GAP : FIRST_STEP), marginBottom: 6 }}>{tick(`Let ${plural(letGo.length, "older invite", "older invites")} go`)}</div>
          <p style={{ margin: "0 0 10px 32px", fontSize: 14.5, color: MUTED, lineHeight: 1.6 }}>Anything over 60 days old isn't coming back. Withdrawing them keeps your list clean.</p>
          <div style={{ marginLeft: 32 }}>{tidyBtn}</div>
        </>
      )}
    </div>
  );

  return <TwoTabs found={found} nowWhat={nowWhat} goldLine={replyNotes.length ? "Your reply starters are waiting" : "Your next steps are ready"} nextId="lineup" onNext={onNext} />;
}

// ── Score Reveal screen ───────────────────────────────────────────────────────
function ScoreReveal({ scores, onContinue }) {
  // Confetti on mount
  useEffect(() => {
    const colors = ["#41a1e8", "#7ec8f5", "#4ade80", "#E8A000", "#f5c842", "#e8f0fe"];
    const pieces = Array.from({ length: 180 }, () => {
      const el = document.createElement("div");
      el.style.cssText = `
        position: fixed; top: -10px; z-index: 9999; pointer-events: none;
        width: ${Math.random() * 8 + 4}px; height: ${Math.random() * 8 + 4}px;
        background: ${colors[Math.floor(Math.random() * colors.length)]};
        left: ${Math.random() * 100}vw;
        border-radius: ${Math.random() > 0.5 ? "50%" : "2px"};
        animation: confettiFall ${Math.random() * 2 + 2}s ease-in ${Math.random() * 1}s forwards;
      `;
      document.body.appendChild(el);
      return el;
    });
    const style = document.createElement("style");
    style.textContent = "@keyframes confettiFall { 0% { transform: translateY(0) rotate(0deg); opacity: 1; } 100% { transform: translateY(100vh) rotate(720deg); opacity: 0; } }";
    document.head.appendChild(style);
    const cleanup = setTimeout(() => { pieces.forEach(el => el.remove()); style.remove(); }, 5000);
    return () => { clearTimeout(cleanup); pieces.forEach(el => el.remove()); style.remove(); };
  }, []);

  const dims = [
    { key: "networkStrength",      label: "Network Strength" },
    { key: "profileStrength",      label: "Profile Strength" },
    { key: "contentStrength",      label: "Content Strength" },
    { key: "relationshipStrength", label: "Relationship Strength" },
    { key: "advocateStrength",     label: "Advocate Strength" },
  ].map(d => ({ ...d, score: scores[d.key] || 0 }));

  const avg    = Math.round(dims.reduce((s, d) => s + d.score, 0) / dims.length);
  const lowest = dims.reduce((a, b) => a.score < b.score ? a : b);

  const getTier = s => {
    if (s >= 86) return { label: "Striking Gold 🏆",     color: "#4ade80" };
    if (s >= 66) return { label: "Getting Warm 🔥",       color: BLUE_BRIGHT };
    if (s >= 41) return { label: "Building Momentum ⚡",  color: "#E8A000" };
    return         { label: "Untapped Gold ⛏️",          color: "#C9A84C" };
  };

  const getBar = s => {
    if (s >= 75) return { label: "Strong",        color: "#4ade80" };
    if (s >= 50) return { label: "Building",       color: BLUE_BRIGHT };
    return         { label: "Room to Grow",        color: "#f2b84b" };
  };

  const tier = getTier(avg);

  return (
    <div style={{ maxWidth: 580, margin: "0 auto", padding: "48px 24px", animation: "fadeIn 0.4s ease-out" }}>
      <div style={{ textAlign: "center", marginBottom: 40 }}>
        <div style={{ fontSize: 13, color: MUTED, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 12 }}>Your BizDev Readiness Score</div>
        <div style={{ fontSize: 96, fontWeight: 700, fontFamily: "Georgia, serif", background: `linear-gradient(90deg, ${BLUE_BRIGHT}, ${BLUE_LIGHT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", lineHeight: 1, marginBottom: 14 }}>{avg}</div>
        <div style={{ fontSize: 24, fontWeight: 700, color: tier.color, marginBottom: 10 }}>{tier.label}</div>
        <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.65 }}>Your LinkedIn foundation is taking shape. Here's where you stand.</div>
      </div>
      <div style={{ background: DARK, borderRadius: 14, padding: "28px 32px", marginBottom: 24, border: `1px solid ${BORDER}` }}>
        <div style={{ fontSize: 11, color: MUTED, letterSpacing: "0.1em", textTransform: "uppercase", fontWeight: 700, marginBottom: 24 }}>Your Foundation Breakdown</div>
        {dims.map(d => {
          const bar = getBar(d.score);
          return (
            <div key={d.key} style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7 }}>
                <span style={{ fontSize: 13, color: WHITE, fontWeight: 600 }}>{d.label}</span>
                <span style={{ fontSize: 12, color: bar.color, fontWeight: 700 }}>{bar.label}</span>
              </div>
              <div style={{ height: 7, background: BORDER, borderRadius: 4, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${d.score}%`, background: `linear-gradient(90deg, ${bar.color}88, ${bar.color})`, borderRadius: 4 }} />
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ background: BLUE_MID + "22", border: `1px solid ${BLUE_BRIGHT}33`, borderRadius: 12, padding: "18px 24px", marginBottom: 36 }}>
        <div style={{ fontSize: 11, color: MUTED, letterSpacing: "0.1em", textTransform: "uppercase", fontWeight: 700, marginBottom: 8 }}>Your Biggest Opportunity</div>
        <div style={{ fontSize: 14, color: WHITE, lineHeight: 1.65 }}>
          <strong style={{ color: BLUE_BRIGHT }}>{lowest.label}</strong> is where your foundation needs the most attention — and it's the fastest to move.
        </div>
      </div>
      <div style={{ textAlign: "center" }}>
        <button onClick={onContinue} style={{ padding: "14px 36px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "Georgia, serif", marginBottom: 10 }}>
          Read Your Full Reports →
        </button>
        <div style={{ fontSize: 12, color: MUTED }}>Your detailed insights are ready. Five reports, zero guesswork.</div>
      </div>
    </div>
  );
}

// ── Laptop Frame ─────────────────────────────────────────────────────────────
function LaptopFrame({ children }) {
  return (
    <div className="scroll-reveal" style={{ marginBottom: 20 }}>
      <div style={{ background: "#1a1a2e", borderRadius: "12px 12px 0 0", padding: "10px 10px 0", border: "2px solid #2a2a4a", borderBottom: "none" }}>
        <div style={{ background: "#0f0f1e", borderRadius: "8px 8px 0 0", padding: "8px 12px", display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", gap: 5 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f57" }} />
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#febc2e" }} />
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#28c840" }} />
          </div>
          <div style={{ flex: 1, background: "#1a1a2e", borderRadius: 4, padding: "3px 10px", fontSize: 10, color: "#4a6a8a", textAlign: "center" }}>getnugget.ca</div>
        </div>
        <div style={{ borderRadius: "0 0 4px 4px", overflow: "hidden", maxHeight: 480, overflowY: "hidden" }}>
          {children}
        </div>
      </div>
      <div style={{ background: "#2a2a4a", height: 14, borderRadius: "0 0 4px 4px", border: "2px solid #2a2a4a", borderTop: "none" }} />
      <div style={{ background: "#1e1e3a", height: 8, width: "60%", margin: "0 auto", borderRadius: "0 0 8px 8px" }} />
    </div>
  );
}

// ── Divider ───────────────────────────────────────────────────────────────────
function Divider() {
  return <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${BORDER}, transparent)`, margin: "56px 0" }} />;
}

// ── Saved reports (Step C1) ───────────────────────────────────────────────────
// Reports are saved in this browser's local storage, one folder per email
// (lowercase, trimmed). Nothing here is ever sent to a server. Shape:
//   { current: { batchId, startedAt, dataStamp, reports: { warm: { text, createdAt }, … }, scores },
//     past:    [ …up to 3 finished runs, newest first ],
//     field:   { text, createdAt, dataStamp } }   // latest Field Report only
// Test mode (?beta=true) uses its own folder so it never mixes with real runs.
const STORE_PREFIX  = "nugget:v1:";
const EXIT_SEEN_KEY = "nugget:v1:exit-popup-seen";
const MAX_PAST_RUNS = 3;
const PAID_FOUR = ["warm", "hidden", "inbound", "outbound"]; // Gold Nugget reads only these (Step C2)
const normEmail = (e) => String(e || "").trim().toLowerCase();
const folderKeyFor = (email, beta) => `${STORE_PREFIX}${beta ? "beta:" : "user:"}${normEmail(email)}`;
const readFolder = (key) => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
};
const writeFolder = (key, folder) => {
  // If storage is full, drop the oldest past run and try again.
  let f = folder;
  for (let i = 0; i <= MAX_PAST_RUNS; i++) {
    try { localStorage.setItem(key, JSON.stringify(f)); return f; }
    catch { if (!f.past?.length) return null; f = { ...f, past: f.past.slice(0, -1) }; }
  }
  return null;
};
const removeFolder = (key) => { try { localStorage.removeItem(key); } catch { /* ignore */ } };
const browserHasSavedReports = () => {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      if ((localStorage.key(i) || "").startsWith(`${STORE_PREFIX}user:`)) return true;
    }
  } catch { /* ignore */ }
  return false;
};
const exitPopupSeen = () => { try { return localStorage.getItem(EXIT_SEEN_KEY) === "1"; } catch { return false; } };
const markExitPopupSeen = () => { try { localStorage.setItem(EXIT_SEEN_KEY, "1"); } catch { /* ignore */ } };
// A fingerprint of the Connections file: the newest "Connected On" date plus
// the total count. If either changes, the person has dropped newer data.
const dataStampOf = (connections) => {
  const list = connections || [];
  let newest = 0;
  list.forEach(c => { const t = Date.parse(c["Connected On"] || ""); if (!isNaN(t) && t > newest) newest = t; });
  return { newestConnectedOn: newest ? new Date(newest).toISOString().slice(0, 10) : null, total: list.length };
};
const sameDataStamp = (a, b) => !!a && !!b && a.newestConnectedOn === b.newestConnectedOn && a.total === b.total;
const hasSavedRunReports = (run) => !!run && Object.keys(run.reports || {}).length > 0;
const reportsFromFolder = (folder) => {
  const out = {};
  Object.entries(folder?.current?.reports || {}).forEach(([id, r]) => { if (r?.text) out[id] = r.text; });
    if (folder?.field?.text) out.field = folder.field.text;
  return out;
};
// Only the columns the Open Door and Line-Up actually use, so the browser copy stays small.
const SNAP_CONN_KEYS = ["First Name", "Last Name", "Company", "Position", "Connected On", "URL"];
const SNAP_INV_KEYS = ["Direction", "Sent At", "From", "To", "Message", "inviterProfileUrl", "inviteeProfileUrl"];
const slimRows = (rows, keys) => (rows || []).map(r => {
  const o = {};
  keys.forEach(k => { if (r[k] !== undefined && r[k] !== "") o[k] = r[k]; });
  return o;
});

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App({ onboarded } = {}) {
  const isBeta   = new URLSearchParams(window.location.search).get("beta") === "true";
  const isTest   = new URLSearchParams(window.location.search).get("test") === "true";

  const [step,            setStep]           = useState("upload");
  const [uploadedFiles,   setUploadedFiles]  = useState({});
  const [parsedData,      setParsedData]     = useState({});
  const [reports,         setReports]        = useState({});
  const [scores,          setScores]         = useState(null);
  const [generating,      setGenerating]     = useState(null);
  const [activeReport,    setActiveReport]   = useState("lineup");
  const [dragOver,        setDragOver]       = useState(false);
  const [error,           setError]          = useState(null);
  const [retryMessage,    setRetryMessage]   = useState(null);
  const [showEmailModal,  setShowEmailModal] = useState(false);
  const [emailSubmitted,  setEmailSubmitted] = useState(false);
  const [pendingReportId, setPendingReportId]= useState(null);
    const [emailName,       setEmailName]      = useState("");
  const [emailAddress,    setEmailAddress]   = useState("");
  const [promoCode,       setPromoCode]      = useState("");
  const [emailSubmitting, setEmailSubmitting]= useState(false);
  const [showICPModal,    setShowICPModal]   = useState(false);
  const [icpSubmitted,    setICPSubmitted]   = useState(false);
  const [icpClient,       setICPClient]      = useState("");
  const [icpProblem,      setICPProblem]     = useState("");
        const [creditStatus,    setCreditStatus]   = useState(null);
  const [showStatusCard,  setShowStatusCard] = useState(false);
  const [statusCardPending, setStatusCardPending] = useState(null);
  const [accessToken,     setAccessToken]    = useState(null);
    const [showExitModal,   setShowExitModal]  = useState(false);
  const [pdfSaveClicked,  setPdfSaveClicked] = useState(false);
  const [goldPrep,        setGoldPrep]       = useState(null);
  const [backToPlanY,     setBackToPlanY]    = useState(null); // set when a Gold Nugget link chip opens another report
  const fileInputRef = useRef(null);
  const uploadRef    = useRef(null);
  const exitIntentShown = useRef(false);
  // ── Saved reports (Step C1) ──
  const OPEN_SAVED = "__open_saved__";
  const folderKeyRef = useRef(null);
  const folderRef    = useRef(null);
  const [folderReady,      setFolderReady]      = useState(false);
  const [hasSavedHere,     setHasSavedHere]     = useState(() => browserHasSavedReports());
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearedNotice,    setClearedNotice]    = useState(false);

  const hasFiles            = Object.keys(uploadedFiles).length > 0;
  const connCount           = parsedData["Connections"]?.length || 0;
  const msgCount            = parsedData["Messages"]?.length || 0;
  const reportsReady        = Object.keys(reports).length;
  const activeReportMeta    = REPORTS.find(r => r.id === activeReport);
        const priorReportsComplete = PAID_FOUR.every(id => reports[id] || !!creditStatus?.activeRunReports?.[id]);

  // ── Status card + header pill (Step B) ──
  const RUN_REPORT_NAMES = { warm: "Warm List", hidden: "Hidden Nuggets", inbound: "Inbound", outbound: "Outbound", gold: "Gold Nugget" };
  const formatUseBy = (iso) => {
    if (!iso) return "";
    const [y, m, d] = String(iso).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };
  const runsLabel = (n) => `${n} ${n === 1 ? "run" : "runs"}`;
  const doneEarlier = (id) => !!creditStatus?.activeRunReports?.[id] && !reports[id];
  const runRequired   = creditStatus?.requiredReportTypes || [];
  const runDone       = runRequired.filter(t => creditStatus?.activeRunReports?.[t]);
  const runStillToGo  = runRequired.filter(t => !creditStatus?.activeRunReports?.[t]);
  const runInProgress = runDone.length > 0;
  const runsLeft      = creditStatus?.totalCreditsRemaining ?? 0;
  const useBy         = formatUseBy(creditStatus?.expirationDate);
  const showStatusPill = emailSubmitted && !isBeta && !!creditStatus && ("canRun" in creditStatus);
  const statusPillText = !creditStatus?.canRun
    ? "No runs left"
    : runInProgress
      ? `Run: ${runDone.length} of ${runRequired.length} · ${runsLabel(runsLeft)} left · by ${useBy}`
      : `${runsLabel(runsLeft)} left · by ${useBy}`;
  const isMissingCriticalFiles = hasFiles && !parsedData["Connections"];

  // ── Saved reports (Step C1): load, save, move to Past runs, clear ──
  const updateFolder = (change) => {
    const key = folderKeyRef.current;
    if (!key) return;
    const next = change(folderRef.current || { current: null, past: [], field: null });
    folderRef.current = writeFolder(key, next) || next;
    setHasSavedHere(true);
  };

  const loadSavedReports = (email) => {
    const key = folderKeyFor(email, isBeta);
    folderKeyRef.current = key;
    folderRef.current = readFolder(key);
    setReports(reportsFromFolder(folderRef.current));
        setScores(folderRef.current?.current?.scores || null);
    const snap = folderRef.current?.snapshot;
    if (snap) {
      // Bring back the data behind the Open Door and Line-Up, unless fresh files are already loaded.
      setParsedData(prev => (prev["Connections"]?.length || prev["Invitations"]?.length)
        ? prev
        : { Connections: snap.Connections || [], Invitations: snap.Invitations || [] });
    }
    setFolderReady(true);
  };

  // Back on The Gold Nugget by any route: the "Back to my plan" button has done its job.
  useEffect(() => { if (activeReport === "gold") setBackToPlanY(null); }, [activeReport]);

  // Another tab on this browser saved a report: pick it up here too, so "Done" means done everywhere.
  useEffect(() => {
    const onStorage = (e) => {
      if (!folderKeyRef.current || e.key !== folderKeyRef.current) return;
      folderRef.current = readFolder(folderKeyRef.current);
      const saved = reportsFromFolder(folderRef.current);
      setReports(prev => ({ ...prev, ...saved }));
      if (folderRef.current?.current?.scores) setScores(prev => prev || folderRef.current.current.scores);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Keep a browser-only copy of the data behind the two calculated reports.
  useEffect(() => {
    if (!folderReady || isBeta) return;
    const conns = parsedData["Connections"] || [];
    const inv = parsedData["Invitations"] || [];
    if (!conns.length && !inv.length) return;
    const snap = folderRef.current?.snapshot;
    if (snap && sameDataStamp(snap.dataStamp, dataStampOf(conns)) && (snap.Invitations || []).length === inv.length) return;
    updateFolder(f => ({
      ...f,
      snapshot: {
        savedAt: new Date().toISOString(),
        dataStamp: dataStampOf(conns),
        Connections: slimRows(conns, SNAP_CONN_KEYS),
        Invitations: slimRows(inv, SNAP_INV_KEYS),
      },
    }));
  }, [folderReady, parsedData]);

  const saveRunReport = (reportId, text, startsNewRun, extra = {}) => {
    const now = new Date().toISOString();
    updateFolder(f => {
      let current = f.current;
      let past = f.past || [];
      if (startsNewRun && hasSavedRunReports(current)) {
        past = [current, ...past].slice(0, MAX_PAST_RUNS);
        current = null;
      }
      if (!current) current = { batchId: creditStatus?.batchId || null, startedAt: now, dataStamp: dataStampOf(parsedData["Connections"]), reports: {}, scores: null };
      return { ...f, past, current: { ...current, ...extra, reports: { ...current.reports, [reportId]: { text, createdAt: now } } } };
    });
  };

  const saveFieldReport = (text) => {
    updateFolder(f => ({ ...f, field: { text, createdAt: new Date().toISOString(), dataStamp: dataStampOf(parsedData["Connections"]) } }));
  };

  const clearSavedReports = () => {
    if (folderKeyRef.current) removeFolder(folderKeyRef.current);
    folderRef.current = null;
    setReports({});
    setScores(null);
    setShowClearConfirm(false);
    setClearedNotice(true);
    setHasSavedHere(browserHasSavedReports());
  };

  // Newer LinkedIn data + a finished run + runs left → quietly move the
  // finished run to Past runs, so the paid reports are ready for a new run.
  // Nothing is charged until they actually generate a report.
  useEffect(() => {
    if (!folderReady) return;
    const current = folderRef.current?.current;
    const conns = parsedData["Connections"];
    if (!hasSavedRunReports(current) || !conns?.length) return;
    if (sameDataStamp(current.dataStamp, dataStampOf(conns))) return;
    if (!isBeta) {
      const runOpen = Object.keys(creditStatus?.activeRunReports || {}).length > 0;
      if (!creditStatus?.canRun || runOpen) return;
    }
    updateFolder(f => ({ ...f, past: [f.current, ...(f.past || [])].slice(0, MAX_PAST_RUNS), current: null }));
    setReports(prev => (prev.field ? { field: prev.field } : {}));
    setScores(null);
  }, [folderReady, parsedData, creditStatus]);

  // Auto-recover (Step C2): a paid report the server counts as done, but this
  // browser doesn't have, quietly rebuilds when it's opened. No credit is used.
  const recoverTried = useRef({});
  const recoverView  = useRef(null);
  useEffect(() => {
    if (recoverView.current !== activeReport) { recoverView.current = activeReport; recoverTried.current = {}; }
    if (step !== "reports" || generating || !PAID_FOUR.includes(activeReport)) return;
    if (!doneEarlier(activeReport) || connCount === 0 || !hasFiles) return;
    if (!icpSubmitted) { setPendingReportId(activeReport); setShowICPModal(true); return; }
    if (recoverTried.current[activeReport]) return;
    recoverTried.current[activeReport] = true;
    runReport(activeReport, { recover: true, icpDone: true });
  }, [step, activeReport, generating, connCount, icpSubmitted, creditStatus, reports]);

  // Field Report: offer a refresh only when the dropped file has newer data.
  const fieldIsStale = connCount > 0 && !!folderRef.current?.field && !sameDataStamp(folderRef.current.field.dataStamp, dataStampOf(parsedData["Connections"]));

  const handleFiles = useCallback((fileList) => {
    Array.from(fileList).forEach((file) => {
      if (file.name.endsWith(".zip")) {
        JSZip.loadAsync(file).then(zip => {
          zip.forEach((relativePath, zipEntry) => {
            const fileName = relativePath.split("/").pop();
            if (!fileName.endsWith(".csv")) return;
            const key = getFileKey(fileName);
            zipEntry.async("string").then(csvText => {
              const isConn = fileName.toLowerCase().includes("connection");
              const text   = isConn ? csvText.split("\n").slice(3).join("\n") : csvText;
              Papa.parse(text, { header: true, skipEmptyLines: true, complete: results => {
                if (results.data.length > 0) {
                  setUploadedFiles(prev => ({ ...prev, [key]: fileName }));
                  setParsedData(prev => ({ ...prev, [key]: results.data }));
                }
              }});
            });
          });
        });
      } else if (file.name.endsWith(".csv")) {
        const key = getFileKey(file.name);
        setUploadedFiles(prev => ({ ...prev, [key]: file.name }));
        parseLinkedInCSV(file, results => setParsedData(prev => ({ ...prev, [key]: results.data })));
      }
    });
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const slimDataForTest = (data) => {
    const out = {};
    Object.entries(data).forEach(([k, v]) => {
      out[k] = Array.isArray(v) ? v.slice(0, 10) : v;
    });
    return out;
  };

 const runReport = async (reportId, { icpDone = false, recover = false, forGold = false } = {}) => {
  const report = REPORTS.find(r => r.id === reportId);
  const needsCredit = !report?.free && !isBeta;
    const regenCount = creditStatus?.activeRunReports?.[reportId] || 0;
  if (needsCredit && !creditStatus?.canRun) return;
  if (needsCredit && regenCount >= 1 && !recover) {
        setActiveReport(reportId); setStep("reports");
    return;
  }
  if (generating) return;
    // Never write a paid report from the thin browser copy (Connections + Invitations only).
    if (!hasFiles || !parsedData["Connections"]?.length) { setActiveReport(reportId); setStep("reports"); return; }
    // The Warm List is built on messages: never let the AI guess without them (it uses up a credit for nothing).
    if (reportId === "warm" && !parsedData["Messages"]?.length) { setActiveReport(reportId); setStep("reports"); return; }
    if (!emailSubmitted) { setPendingReportId(reportId); setShowEmailModal(true); return; }
  if (!icpSubmitted && !icpDone) { setPendingReportId(reportId); setShowICPModal(true); return; }
  setGenerating(forGold ? "gold" : reportId); if (!forGold) { setActiveReport(reportId); setStep("reports"); } setError(null); setRetryMessage(null);
  try {
    const ownName = `${parsedData["Profile"]?.[0]?.["First Name"] || ""} ${parsedData["Profile"]?.[0]?.["Last Name"] || ""}`.trim();
                  const dataForPrep = reportId === "warm"
        ? { ...parsedData, Connections: attachEndorsements(
              attachRecommendations(
                attachInviteNotes(parsedData["Connections"], parsedData["Invitations"]),
                parsedData["Recommendations_Received"],
                parsedData["Recommendations_Given"]
              ),
              parsedData["Endorsements_Received"]
            ) }
        : parsedData;
      const prepared = prepareData(dataForPrep, report.files, ownName, { client: icpClient, problem: icpProblem });
      // Nobody appears on both The Warm List and Hidden Nuggets: hand each one the other's names.
      const savedText = (id) => reports[id] || folderRef.current?.current?.reports?.[id]?.text || "";
      const namesIn = namesInReport;
      if (reportId === "hidden" && savedText("warm")) prepared._meta = { ...(prepared._meta || {}), on_the_warm_list: namesIn(savedText("warm")) };
      if (reportId === "warm" && savedText("hidden")) prepared._meta = { ...(prepared._meta || {}), in_hidden_nuggets: namesIn(savedText("hidden")) };
      const promptText = PROMPTS[reportId].replace(/{{OWNER_NAME}}/g, ownName);
      const rawResult = await callClaude(
        promptText,
      isTest ? slimDataForTest(prepared) : prepared,
      3,
      (secs) => setRetryMessage(`The hamster's catching its breath — back in ~${Math.round(secs)}s! 🐹`),
      isTest
    );
    // The server starts a new run on this report when no run is open, so any
    // saved run is finished: it moves to Past runs (Step C1).
    const result = cleanBannedWords(rawResult);
    const startsNewRun = needsCredit && !recover && Object.keys(creditStatus?.activeRunReports || {}).length === 0 && hasSavedRunReports(folderRef.current?.current);
    if (startsNewRun) { setReports(prev => ({ ...(prev.field ? { field: prev.field } : {}), [reportId]: result })); setScores(null); }
    else setReports(prev => ({ ...prev, [reportId]: result }));
    if (report?.free) saveFieldReport(result);
    else saveRunReport(reportId, result, startsNewRun);
    if (needsCredit && !recover) {
      fetch("/api/consume-credit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: emailAddress.trim(), reportId, reportTitle: report?.name, token: accessToken }),
      })
        .then(res => res.json())
        .then(data => { if (data?.creditStatus) setCreditStatus(data.creditStatus); })
        .catch(err => console.log("consume-credit error:", err));
    }
  } catch (err) { setError(err.message); }
  finally { setGenerating(null); setRetryMessage(null); }
};

  const generateGoldNugget = async ({ icpDone = false } = {}) => {
    if (generating) return;
    if (!hasFiles || !parsedData["Connections"]?.length) { setActiveReport("gold"); setStep("reports"); return; }
    if (!icpSubmitted && !icpDone) { setPendingReportId("gold"); setShowICPModal(true); return; }
    setGenerating("gold"); setActiveReport("gold"); setStep("reports"); setError(null); setRetryMessage(null);
    try {
      const ownName = `${parsedData["Profile"]?.[0]?.["First Name"] || ""} ${parsedData["Profile"]?.[0]?.["Last Name"] || ""}`.trim();
      // Gold Nugget reads only the 4 paid reports. Any the server counts as done
      // but this browser doesn't have are quietly rebuilt first (Step C2).
      const paidTexts = {};
      for (let i = 0; i < PAID_FOUR.length; i++) {
        const id = PAID_FOUR[i];
        let text = reports[id] || folderRef.current?.current?.reports?.[id]?.text;
        if (!text) {
          setGoldPrep(`Getting your reports ready… (${i + 1} of ${PAID_FOUR.length})`);
          await runReport(id, { recover: true, forGold: true, icpDone: true });
          setGenerating("gold");
          text = folderRef.current?.current?.reports?.[id]?.text;
          if (!text) { setGoldPrep(null); return; }
        }
        paidTexts[id] = text;
      }
      setGoldPrep(null);
      const data = prepareData(parsedData, ["Connections", "Messages"], ownName, { client: icpClient, problem: icpProblem });
      // Ready for a nudge, worked out here: the founder wrote last, 4 weeks to 4 months ago, and they're not on The Warm List.
      const onWarm = new Set(namesInReport(paidTexts.warm).map((n) => n.toLowerCase()));
      const lastByPerson = {};
      (parsedData["Messages"] || []).forEach((m) => {
        const from = (m.FROM || m.From || "").trim(), to = (m.TO || m.To || "").trim();
        if (!from || !to || to.includes(",")) return;
        const mine = from.toLowerCase() === ownName.toLowerCase();
        const other = mine ? to : from;
        const ts = Date.parse(m.DATE || m.Date || "");
        if (isNaN(ts)) return;
        if (!lastByPerson[other] || ts > lastByPerson[other].ts) lastByPerson[other] = { ts, mine };
      });
      const nudges = Object.entries(lastByPerson)
        .filter(([n, v]) => v.mine && Date.now() - v.ts >= 28 * 86400000 && Date.now() - v.ts <= 122 * 86400000 && !onWarm.has(n.toLowerCase()))
        .sort((a, b) => b[1].ts - a[1].ts).slice(0, 5)
        .map(([n, v]) => ({ name: n, you_wrote: agoText(v.ts) }));
      data._meta = { ...(data._meta || {}), ready_for_a_nudge: nudges };
      const reportsContext = Object.entries(paidTexts)
        .map(([id, text]) => `=== ${REPORTS.find(r => r.id === id)?.name?.toUpperCase() || id.toUpperCase()} ===\n${text}`)
        .join("\n\n---\n\n");
      const fullText = await callClaudeGN(
  PROMPTS.gold,
  data,
  reportsContext,
  3,
  (secs) => setRetryMessage(`The hamster's catching its breath — back in ~${Math.round(secs)}s! 🐹`),
  isTest
);
            const parsedScores = parseScores(fullText);
      const cleanText    = fixScoreLines(cleanBannedWords(stripScores(fullText)), parsedScores);
      setReports(prev => ({ ...prev, gold: cleanText }));
      saveRunReport("gold", cleanText, false, { scores: parsedScores || null });
      if (!isBeta) {
        fetch("/api/consume-credit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: emailAddress.trim(), reportId: "gold", reportTitle: REPORTS.find(r => r.id === "gold")?.name, token: accessToken }),
        })
          .then(res => res.json())
          .then(data => { if (data?.creditStatus) setCreditStatus(data.creditStatus); })
          .catch(err => console.log("consume-credit error:", err));
      }
      if (parsedScores) { setScores(parsedScores); setStep("score"); }
    } catch (err) { setError(err.message); }
    finally { setGenerating(null); setRetryMessage(null); }
  };

    // New onboarding flow hands over here: logged in, files loaded, ideal client answered.
  const onboardedApplied = useRef(false);
  useEffect(() => {
    if (!onboarded || onboardedApplied.current) return;
    onboardedApplied.current = true;
    setEmailName((onboarded.name || "").trim());
    setEmailAddress(onboarded.email);
    setAccessToken(onboarded.token);
    setEmailSubmitted(true);
    setUploadedFiles(onboarded.uploadedFiles || {});
    setParsedData(onboarded.parsedData || {});
    setICPClient(onboarded.idealClient || "");
    setICPProblem(onboarded.clientProblem || "");
    setICPSubmitted(true);
    loadSavedReports(onboarded.email);
    fetch(`/api/check-credits?email=${encodeURIComponent(onboarded.email)}&token=${encodeURIComponent(onboarded.token || "")}`)
      .then(res => res.json())
      .then(status => setCreditStatus(status))
      .catch(err => console.log("check-credits error:", err));
    setActiveReport("opendoor");
    setStep("reports");
  }, [onboarded]);

  const submitEmail = async () => {
  if (!emailName.trim() || !emailAddress.trim()) return;
  setEmailSubmitting(true);
  const pending = pendingReportId; setPendingReportId(null);

  // Existing: feeds your Kit newsletter list — unchanged
  fetch("https://hook.us2.make.com/xu7d06pva2t2hhyccr86ddar7msqm4zl", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: emailName.trim(), email: emailAddress.trim(), source: "nugget-free-user" }),
  }).catch(err => console.log("Webhook error:", err));

    // Registers the user in Supabase, sends their magic link, and returns a
  // short-lived signed access token — required on every credit-related call
  // so /api/check-credits and /api/consume-credit can no longer be queried
  // by just guessing someone's email.
  let token = null;
  try {
            const registerRes = await fetch("/api/register", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: emailName.trim(), email: emailAddress.trim(), promoCode: promoCode.trim() }),
        });
    const registerData = await registerRes.json();
    token = registerData?.accessToken || null;
  } catch (err) { console.log("Registration error:", err); }
  setAccessToken(token);

  setEmailSubmitted(true);
  loadSavedReports(emailAddress);
  setEmailSubmitting(false);
  setShowEmailModal(false);
    let status = null;
  try {
    const res = await fetch(`/api/check-credits?email=${encodeURIComponent(emailAddress.trim())}&token=${encodeURIComponent(token || "")}`);
    status = await res.json();
    setCreditStatus(status);
  } catch (err) { console.log("check-credits error:", err); }
  if (status?.isReturning && !isBeta) {
    setStatusCardPending(pending);
    setShowStatusCard(true);
    return;
  }
  continueAfterEmail(pending);
};

const continueAfterEmail = (pending) => {
  if (!pending) return;
  // "Open your saved reports →", or a card for a report that's already saved:
  // show the saved copy instead of generating it again.
  const savedNow = reportsFromFolder(folderRef.current);
  if (pending === OPEN_SAVED) {
    const first = REPORTS.find(r => savedNow[r.id]);
    if (first) { setActiveReport(first.id); setStep("reports"); }
    else scrollToUpload();
    return;
  }
  if (savedNow[pending]) { setActiveReport(pending); setStep("reports"); return; }
  const pendingReport = REPORTS.find(r => r.id === pending);
  if (pendingReport?.computed) { setActiveReport(pending); setStep("reports"); }
  else { setPendingReportId(pending); setShowICPModal(true); }
};

const closeStatusCard = () => {
  setShowStatusCard(false);
  const pending = statusCardPending; setStatusCardPending(null);
  continueAfterEmail(pending);
};
  
const submitICP = () => {
  setICPSubmitted(true);
  setShowICPModal(false);
  const pending = pendingReportId; setPendingReportId(null);
  if (pending === "gold") generateGoldNugget({ icpDone: true });
  else if (pending) runReport(pending, { icpDone: true });
};

  // Scroll reveal observer
  const observerRef = useRef(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add("visible"); }),
      { threshold: 0.12 }
    );
    observerRef.current = observer;
    setTimeout(() => {
      document.querySelectorAll(".scroll-reveal").forEach(el => observer.observe(el));
    }, 100);
        return () => observer.disconnect();
  });

  // Exit-intent: once any report exists, warn before they lose it by
  // leaving the tab. Shows once per browser, ever (cursor heading toward the
  // browser's tab bar / close button).
  useEffect(() => {
    if (Object.keys(reports).length === 0 || exitPopupSeen()) return;
    const handleMouseLeave = (e) => {
      if (e.clientY <= 0 && !exitIntentShown.current) {
        exitIntentShown.current = true;
        markExitPopupSeen();
        setShowExitModal(true);
      }
    };
    document.addEventListener("mouseleave", handleMouseLeave);
    return () => document.removeEventListener("mouseleave", handleMouseLeave);
  }, [reports]);

    useEffect(() => { setError(null); setClearedNotice(false); }, [activeReport]);

  const goPricing = () => {
    if (!emailSubmitted) { const el = document.getElementById("pricing-section"); if (el) el.scrollIntoView({ behavior: "smooth" }); return; }
    setShowStatusCard(false);
    setStatusCardPending(null);
    setStep("pricing");
    window.scrollTo({ top: 0 });
  };

  const scrollToUpload = () => {
    uploadRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  const goAddFiles = () => { setStep("upload"); setTimeout(() => scrollToUpload(), 50); };

  // ── Shared button styles ──
  const primaryBtn = {
    padding: "13px 32px",
    background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`,
    color: WHITE,
    border: "none",
    borderRadius: 9,
    fontWeight: 700,
    fontSize: 15,
    cursor: "pointer",
    fontFamily: "Georgia, serif",
    letterSpacing: "0.02em",
  };

  return (
    <div style={{ minHeight: "100vh", background: DARK, fontFamily: "'DM Sans', -apple-system, sans-serif", color: WHITE }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Montserrat:wght@800&display=swap');
        html, body { margin: 0; padding: 0; background: #0a1628; overflow-x: clip; }
        input { outline: none !important; }
        input::placeholder { color: #4a6a8a; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0a1628; }
        ::-webkit-scrollbar-thumb { background: #1e4080; border-radius: 3px; }
        @keyframes spin        { to { transform: rotate(360deg); } }
        @keyframes fadeIn      { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
        @keyframes pulse       { 0%,100% { opacity:1; } 50% { opacity:0.6; } }
        @keyframes fadeSlideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulseCTA    { 0%,100% { box-shadow: 0 0 0 0 rgba(65,161,232,0.4); } 70% { box-shadow: 0 0 0 14px rgba(65,161,232,0); } }
@media print {
  body { background: #fff !important; color: #000 !important; }
header, footer, nav, .no-print, .print-hide-sidebar { display: none !important; }
  .print-report-panel { grid-column: 1 / -1 !important; width: 100% !important; }
.print-header { display: block !important; }
  .print-only { display: block !important; }
  .print-show { display: block !important; }
  .print-dark { color: #000 !important; }
  .print-report-panel { box-shadow: none !important; border: none !important; background: #fff !important; color: #000 !important; padding: 0 !important; }
  .print-report-panel h3 { color: #0d2d6b !important; border-left-color: #0d2d6b !important; }
  .print-report-panel p, .print-report-panel div { color: #000 !important; background: transparent !important; }
  .print-report-panel strong { color: #0d2d6b !important; }
  .print-intro { background: #f0f4ff !important; border: 1px solid #c0d0f0 !important; color: #222 !important; }
  .print-intro p { color: #222 !important; }
  @page { margin: 18mm 16mm; }
        /* end print */
}
        .scroll-reveal         { opacity: 0; transform: translateY(32px); transition: opacity 0.65s ease, transform 0.65s ease; }
        .scroll-reveal.visible { opacity: 1; transform: translateY(0); }
               * { box-sizing: border-box; margin: 0; padding: 0; }
        @media (max-width: 640px) {
          .site-header { padding: 12px 16px !important; }
          .header-tagline, .header-divider { display: none !important; }
                    .fix-grid { grid-template-columns: 1fr !important; }
          .hiw-seg { display: none !important; }
          .bio-grid { grid-template-columns: 1fr !important; }
                    .free-banner-wide { display: none !important; }
          .free-banner-narrow { display: flex !important; }
                   .header-nav-links { display: none !important; }
          .status-pill { font-size: 11px !important; padding: 5px 9px !important; }
          .hide-on-mobile { display: none !important; }
          .gift-feature { grid-template-columns: 1fr !important; gap: 26px !important; padding: 24px !important; }
          .gift-feature-h { font-size: 28px !important; }
          .gift-banner { font-size: 13px !important; }
        }
      `}</style>

            {/* ── Header ── */}
      <div className="no-print" style={{ position: "sticky", top: 0, zIndex: 100 }}>
      <header className="site-header" style={{ borderBottom: `1px solid ${BORDER}`, padding: "16px 40px", display: "flex", alignItems: "center", background: DARK_CARD }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ fontSize: 24, fontFamily: "Georgia, serif", fontWeight: 700, letterSpacing: "-0.5px", background: `linear-gradient(90deg, ${BLUE_BRIGHT}, ${BLUE_LIGHT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", whiteSpace: "nowrap" }}>Nugget<span style={{ fontSize: 13, verticalAlign: "super", marginLeft: 1 }}>™</span></div>
          <div className="header-divider" style={{ width: 1, height: 28, background: BORDER, flexShrink: 0 }} />
          <div className="header-tagline" style={{ fontSize: 13, color: MUTED, letterSpacing: "0.03em", lineHeight: 1.4 }}>Turn your network into your pipeline. No cold outreach required.</div>
          {isTest && <div style={{ padding: "3px 10px", background: "#2a1a00", border: "1px solid #E8A000", borderRadius: 4, fontSize: 11, color: "#E8A000", fontWeight: 700, letterSpacing: "0.06em" }}>TEST MODE</div>}
        </div>
                                <nav style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
          {showStatusPill && (
            <button className="status-pill" onClick={() => { setStatusCardPending(null); setShowStatusCard(true); }} style={{ padding: "6px 12px", borderRadius: 999, border: `1px solid ${creditStatus?.canRun ? "#C9A84C88" : BORDER}`, background: "transparent", color: creditStatus?.canRun ? "#f5c842" : MUTED, fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", marginRight: 4 }}>
              {statusPillText}
            </button>
          )}
          {step === "upload" ? (
            <>
                                          <div className="header-nav-links" style={{ display: "flex", gap: 22, marginRight: 8 }}>
                <a style={{ fontSize: 13, color: MUTED, fontWeight: 600, cursor: "pointer", textDecoration: "none" }} onClick={() => { const el = document.getElementById("how-it-works"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>How It Works</a>
                <a style={{ fontSize: 13, color: MUTED, fontWeight: 600, cursor: "pointer", textDecoration: "none" }} onClick={() => { const el = document.getElementById("pricing-section"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>Pricing</a>
                <a style={{ fontSize: 13, color: MUTED, fontWeight: 600, cursor: "pointer", textDecoration: "none" }} onClick={() => { const el = document.getElementById("about"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>About</a>
                {GIFT_ON && <a href="/gift" style={{ fontSize: 13, color: "#f5c842", fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>🎁 Gift a Nugget</a>}
              </div>
                            <a href="/?start=flow" className="hide-on-mobile" style={{ fontSize: 13, color: BLUE_LIGHT, fontWeight: 600, textDecoration: "none", marginRight: 14, whiteSpace: "nowrap" }}>See my saved reports</a>
<a href="/?start=flow" style={{ padding: "7px 16px", borderRadius: 8, border: `1px solid ${BORDER}`, background: "transparent", color: WHITE, fontSize: 13, fontWeight: 600, textDecoration: "none", whiteSpace: "nowrap" }}>Log in</a>
            </>
          ) : (
            <>
              <button style={{ padding: "6px 16px", borderRadius: 6, border: `1px solid ${BORDER}`, background: "transparent", color: MUTED, cursor: "pointer", fontSize: 13 }} onClick={() => setStep("upload")}>Home</button>
              <button style={{ padding: "6px 16px", borderRadius: 6, border: `1px solid ${step === "reports" ? BLUE_BRIGHT : BORDER}`, background: step === "reports" ? BLUE_MID + "44" : "transparent", color: step === "reports" ? BLUE_BRIGHT : MUTED, cursor: "pointer", fontSize: 13 }} onClick={() => (connCount > 0 || reportsReady > 0) && setStep("reports")}>
                Reports {reportsReady > 0 && `(${reportsReady})`}
                </button>
            </>
          )}
        </nav>
      </header>
      {step === "upload" && GIFT_ON && (
        <a href="/gift" className="gift-banner" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "9px 16px", background: "linear-gradient(90deg, #C9A84C, #f5c842)", color: "#1a1406", fontSize: 14, fontWeight: 600, textAlign: "center", textDecoration: "none" }}>
          <span>🎁 This holiday, give the gift of warm outreach.</span>
          <span style={{ color: "#0d2d6b", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}>Wrap one up →</span>
        </a>
      )}
      </div>

      <main style={{ maxWidth: 980, margin: "0 auto", padding: "0 24px 80px" }}>

        {/* ══════════════════════════════════════════════════════════════════
            UPLOAD / HOME STEP
        ══════════════════════════════════════════════════════════════════ */}
        {step === "upload" && (
          <>
              {/* ── Hero ── */}
                          {/* ── Hero ── */}
                                    <div style={{ background: `linear-gradient(160deg, #061022 0%, #0d2d6b 40%, #1149ac 70%, #41a1e8 100%)`, padding: "36px 24px 73px", borderRadius: "0 0 24px 24px", textAlign: "center", marginBottom: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start" }}>
                            {/* Product Hunt badge — launch week, revisit removing/relocating once the push settles */}
              <a href="https://www.producthunt.com/products/nugget-the-bizdev-tool-for-founders?utm_source=badge-follow&utm_medium=badge&utm_source=badge-nugget-the-bizdev-tool-for-founders" target="_blank" rel="noopener noreferrer" style={{ display: "none" }}>
                <img src="https://api.producthunt.com/widgets/embed-image/v1/follow.svg?product_id=1246452&theme=light" alt='Nugget — LinkedIn Warm Outreach Tool - "Your next client is already in your LinkedIn network" | Product Hunt' width="220" height="48" style={{ width: 220, height: 48 }} />
              </a>

              <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 5, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.22)", borderRadius: 26, padding: "12px 28px", marginBottom: 84, animation: "fadeSlideUp 0.7s ease-out 0s both" }}>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#ffffff" }}>Nugget <span style={{ color: BLUE_LIGHT }}>·</span> LinkedIn Warm Outreach Tool</div>
                <div style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "rgba(255,255,255,0.62)" }}>for Founders and Solopreneurs who hate cold outreach</div>
              </div>

        <h1 style={{ fontSize: "clamp(34px, 6vw, 64px)", fontFamily: "Georgia, serif", fontWeight: 700, color: "#ffffff", marginBottom: 48, lineHeight: 1.1, animation: "fadeSlideUp 0.7s ease-out 0.1s both" }}>
                Your next client is already<br />
                <span style={{ background: `linear-gradient(90deg, ${BLUE_BRIGHT}, ${BLUE_LIGHT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>in your network.</span>
              </h1>
              <p style={{ fontSize: 19, color: "rgba(255,255,255,0.85)", maxWidth: 620, margin: "0 auto 64px", lineHeight: 1.8, animation: "fadeSlideUp 0.7s ease-out 0.2s both" }}>
                You've built a solid LinkedIn network. Nugget shows you exactly who to talk to, what to say, and where your next opportunity is hiding.
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 56, animation: "fadeSlideUp 0.7s ease-out 0.4s both" }}>
                <button style={{ ...primaryBtn, fontSize: 17, padding: "17px 44px" }} onClick={() => { const el = document.getElementById("sound-familiar"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>Keep reading to find out how ↓</button>
              </div>
              {false && hasSavedHere && !emailSubmitted && (
                <button onClick={() => { setPendingReportId(OPEN_SAVED); setShowEmailModal(true); }} style={{ background: "transparent", border: "none", color: "rgba(255,255,255,0.85)", fontSize: 15, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4, cursor: "pointer", marginTop: -32, marginBottom: 40 }}>Open your saved reports →</button>
              )}
              <p style={{ fontSize: 30, fontFamily: "Georgia, serif", fontWeight: 700, color: "rgba(255,255,255,0.85)", letterSpacing: "-0.3px", marginTop: 20, animation: "fadeSlideUp 0.7s ease-out 0.5s both" }}>
                NO scraping.&nbsp;&nbsp;NO cold outreach.&nbsp;&nbsp;NO guessing.
              </p>
              {null}
            </div>

            <div style={{ padding: "56px 0 0" }}>

              {/* ── The Problem ── */}
                            {/* ── The Problem ── */}
              <div id="sound-familiar" className="scroll-reveal" style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 16, padding: "108px 64px", marginBottom: 0, textAlign: "center" }}>
                <div style={{ fontSize: 15, color: MUTED, letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 700, marginBottom: 32 }}>Sound familiar?</div>
                <p style={{ fontSize: 22, color: WHITE, lineHeight: 1.85, maxWidth: 700, margin: "0 auto 28px", fontFamily: "Georgia, serif" }}>
                  Your LinkedIn network is full of connections who could refer you, hire you, or open a door. But LinkedIn doesn't show you who they are, how warm they are, or what to say.
                </p>
                <p style={{ fontSize: 22, color: WHITE, lineHeight: 1.85, maxWidth: 700, margin: "0 auto 28px", fontFamily: "Georgia, serif" }}>
                  So you either throw spaghetti hoping something sticks — or you do nothing and wonder why your pipeline is dry.
                </p>
                <p style={{ fontSize: 33, fontFamily: "Georgia, serif", fontWeight: 700, maxWidth: 700, margin: "72px auto 72px", background: `linear-gradient(90deg, ${BLUE_BRIGHT}, ${BLUE_LIGHT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  Either way you're leaving money behind.
                </p>
                <div style={{ maxWidth: 700, margin: "56px auto 0", borderLeft: `3px solid ${BLUE_BRIGHT}`, padding: "6px 0 6px 24px", textAlign: "left" }}>
                  <p style={{ fontSize: 20, color: WHITE, lineHeight: 1.75, margin: 0, fontFamily: "Georgia, serif" }}>
                    I've been in business for 34 years, and I've done the spaghetti thing. It didn't work. What does work is knowing exactly who to talk to, what to say, and having a tool that makes it easy enough to keep doing.
                  </p>
                  <div style={{ fontSize: 14, color: MUTED, marginTop: 12 }}>Anna Ludwinowski, founder of Nugget</div>
                </div>
                <p style={{ display: "none" }}>
                </p>
              </div>
                        
              <Divider />

                            {/* ── Report Mockups ── */}
              <div style={{ marginBottom: 40 }}>
                <div style={{ textAlign: "center", marginBottom: 40 }}>
                                    <div style={{ fontSize: 14, color: BLUE_BRIGHT, letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700, marginBottom: 18 }}>The Fix</div>
                  <h2 style={{ fontSize: 32, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 12 }}>Six reports. Six real problems, solved.</h2>
                  <p style={{ fontSize: 15, color: MUTED, maxWidth: 500, margin: "0 auto" }}>Every report exists to fix one specific thing that's costing you opportunities. And every report now ends with a Now what? tab: the steps, the messages, and a spot on your calendar.</p>
                </div>

                                {[
                  { cols: 2, items: [
                    { name: "The Open Door", free: true, pain: "You've got pending invites sitting in limbo — no idea who's still waiting on a yes from you, or who you reached out to and never heard back from." },
                    { name: "The Line-Up", free: true, pain: "You've got hundreds of connections and no idea if you're still building relationships or just collecting names. This shows you who's new, who's fading, and your pace." },
                  ] },
                  { cols: 2, items: [
                    { name: "The Warm List", free: false, pain: "You're guessing who to reach out to first based on who messaged you last, not who's actually the best fit." },
                    { name: "The Hidden Nuggets Report", free: false, pain: "People are already in your corner, ready to refer or vouch for you, but you're not leveraging them." },
                    { name: "The Inbound Report", free: false, pain: "If your dream Client landed on your profile right now, would they stay or bounce? Right now, you don't know." },
                    { name: "The Outbound Report", free: false, pain: "Your LinkedIn activity is broadcasting something about you right now — are you paying\u00A0attention?" },
                  ] },
                ].map((group, gi) => (
                  <div key={gi} className="fix-grid" style={{ display: "grid", gridTemplateColumns: `repeat(${group.cols}, 1fr)`, gap: 16, marginBottom: gi === 0 ? 16 : 0 }}>
                    {group.items.map((r, i) => (
                      <div key={i} style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "24px 22px", display: "flex", flexDirection: "column" }}>
                        <div style={{ display: "inline-block", padding: "2px 9px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", background: r.free ? BLUE_MID + "33" : "#2a1a00", color: r.free ? BLUE_BRIGHT : "#E8A000", marginBottom: 12, width: "fit-content" }}>
                          {r.free ? "FREE" : "GOLD"}
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: WHITE, fontFamily: "Georgia, serif", marginBottom: 10 }}>{r.name}</div>
                        <div style={{ fontSize: 15, color: MUTED, lineHeight: 1.6 }}>{r.pain}</div>
                      </div>
                    ))}
                  </div>
                ))}
                            </div>

              <Divider />

                                        {/* ── The Gold Nugget × BizDev Readiness Score ── */}
              <div style={{ marginBottom: 0 }}>
                <div style={{ textAlign: "center", padding: "80px 24px 88px" }}>
                  <div style={{ fontSize: 14, color: "#C9A84C", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700, marginBottom: 28 }}>The Seventh Report</div>
                                    <h2 style={{ fontSize: 37, fontFamily: "Georgia, serif", color: WHITE, marginBottom: 28, lineHeight: 1.3 }}>
                    <span style={{ fontWeight: 400 }}>And then there's</span><br />
                    <span style={{ fontWeight: 700 }}>The Gold Nugget.</span>
                  </h2>
                  <p style={{ fontSize: 15, color: MUTED, maxWidth: 560, margin: "0 auto", lineHeight: 1.75 }}>
                    Six reports tell you who's worth your time and why.<br />The Gold Nugget tells you what to actually do about it.
                  </p>
                </div>

                <div style={{ background: `linear-gradient(135deg, ${BLUE_DEEP} 0%, ${DARK_CARD} 60%)`, border: "1px solid #C9A84C", borderRadius: 14, padding: "40px 36px 36px", marginBottom: 48, textAlign: "center", position: "relative", boxShadow: "0 0 0 1px rgba(201,168,76,0.1), 0 14px 50px -6px rgba(232,160,0,0.4), 0 0 90px -16px rgba(245,200,66,0.5)" }}>
                  <div style={{ display: "inline-block", padding: "2px 10px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", background: "#2a1a00", color: "#E8A000", marginBottom: 14 }}>GOLD</div>
                  <div style={{ fontSize: 30, fontWeight: 700, fontFamily: "Georgia, serif", marginBottom: 6, background: "linear-gradient(90deg, #E8A000, #f5c842)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>The Gold Nugget</div>
                  <div style={{ fontSize: 11.5, color: MUTED, marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.06em" }}>Full Business Development Action Plan</div>
                  <p style={{ fontSize: 15, color: WHITE, maxWidth: 520, margin: "0 auto 28px", lineHeight: 1.75 }}>
                    Your BizDev Readiness Score, the people ready for a nudge, and a 30-day plan built from every report, with each week already on your calendar. <br />The treasure map, not just the reports.
                  </p>
                  <div style={{ fontSize: 13, color: "#f5c842", marginTop: -8, marginBottom: 24, fontWeight: 600 }}>Included with Connector and Closer</div>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Warm List</span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Hidden Nuggets</span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Inbound</span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Outbound</span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: "#0a1628", background: `linear-gradient(135deg, #C9A84C, #f5c842)`, borderRadius: 20, padding: "6px 14px" }}>+ Full Action Plan</span>
                  </div>
                </div>

                              </div>

                            <Divider />

              <div style={{ marginBottom: 0 }}>
                <div style={{ textAlign: "center", padding: "64px 24px 56px" }}>
                  <div style={{ fontSize: 14, color: BLUE_BRIGHT, letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700, marginBottom: 24 }}>Your 30-Day Plan</div>
                  <h2 style={{ fontSize: 34, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 28, lineHeight: 1.2 }}>Lots of insight. Now what?</h2>
                  <p style={{ fontSize: 16, color: MUTED, maxWidth: 560, margin: "0 auto 24px", lineHeight: 1.75 }}>
                    Data on its own is a firehose. The Gold Nugget turns it into a plan: four weeks, about 30 minutes each, every message already written, and each week on your calendar so it actually happens.
                  </p>
                  <div style={{ fontSize: 13, color: BLUE_BRIGHT, letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 700 }}>
                    Here's what a real plan looks like
                  </div>
                </div>

                {/* Five dimensions */}
                <div className="fix-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
                  {[
                                        { label: "Week 1: Fix the front door", desc: "Swap your headline|Reply to the people waiting on you|Write this week's post" },
                    { label: "Week 2: Pick up the threads", desc: "Nudge the people who haven't replied|Reopen 3 quiet conversations|Write your next post" },
                    { label: "Week 3: Give, then ask", desc: "Write someone a recommendation|Ask for one introduction|Write your third post" },
                    { label: "Week 4: Make it a habit", desc: "Finish your About|Pick up 2 barely-started conversations|Ask 2 people for a recommendation" },
                  ].map((d, i) => (
                    <div key={i} style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "20px 16px", textAlign: "center" }}>
                      <div style={{ width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, background: BLUE_BRIGHT, color: WHITE, margin: "0 auto 12px" }}>{i + 1}</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: WHITE, marginBottom: 14, lineHeight: 1.3, fontFamily: "Georgia, serif" }}>{d.label}</div>
                      <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.6 }}>{d.desc.split("|").map((x, k) => <div key={k} style={{ marginBottom: 10 }}>{x}</div>)}</div>
                    </div>
                  ))}
                </div>
                <div style={{ textAlign: "center", marginTop: 36 }}>
                  <p style={{ fontSize: 13, color: MUTED, marginBottom: 28, fontStyle: "italic" }}>An example plan. Yours is built from your own reports.</p>
                  <a href="/?start=flow" style={{ ...primaryBtn, display: "inline-block", textDecoration: "none", padding: "14px 36px", fontSize: 16 }}>Find My Next Client →</a>
                </div>
              </div>

              <Divider />

                                                        {/* ── How It Works ── */}
              <div id="how-it-works" style={{ marginBottom: 0, padding: "56px 0 24px" }}>
                <div style={{ textAlign: "center", marginBottom: 44 }}>
                  <div style={{ fontSize: 14, color: BLUE_BRIGHT, letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700, marginBottom: 18 }}>Simple by design</div>
                  <h2 style={{ fontSize: 34, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 14, lineHeight: 1.2 }}>How Nugget works</h2>
                  <p style={{ fontSize: 16, color: MUTED, maxWidth: 520, margin: "0 auto", lineHeight: 1.7 }}>Four steps from a LinkedIn file to a warm conversation.</p>
                </div>
                <div className="fix-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
                  {[
                    { title: "Get your LinkedIn data", text: "Ask LinkedIn for a copy of your data. It's two clicks, and we show you where.", icon: <g><path d="M12 3v12" /><path d="M7 11l5 5 5-5" /><path d="M5 20h14" /></g> },
                    { title: "Tell Nugget who you help", text: "Answer three quick questions: what you do, who you help, and the problem you solve. Two minutes, zero homework.", icon: <g><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></g> },
                    { title: "Get your first reports", text: "See who to talk to, what to say, and where your next opportunity is hiding.", icon: <g><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></g> },
                    { title: "Start warm conversations", text: "Reach out to people who already know you. No cold pitches.", icon: <g><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.6A8 8 0 1 1 21 12z" /></g> },
                  ].map((s, i) => (
                    <div key={i} style={{ position: "relative", textAlign: "center", padding: "0 12px" }}>
                      <div className="hiw-seg" style={{ position: "absolute", top: 31, height: 2, left: i === 0 ? "50%" : -8, right: i === 3 ? "50%" : -8, background: "linear-gradient(90deg, #1149ac, #41a1e8, #7ec8f5)", opacity: 0.7 }} />
                      <div style={{ position: "relative", zIndex: 1, width: 64, height: 64, borderRadius: "50%", margin: "0 auto 22px", display: "flex", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 30% 25%, #2a6fd0, #1149ac)", border: `2px solid ${BLUE_BRIGHT}`, boxShadow: "0 0 0 7px #0a1628, 0 0 24px -2px rgba(65,161,232,0.55)" }}>
                        <svg viewBox="0 0 24 24" style={{ width: 28, height: 28, stroke: "#fff", fill: "none", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }}>{s.icon}</svg>
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", color: BLUE_BRIGHT, marginBottom: 6 }}>STEP {i + 1}</div>
                      <div style={{ fontSize: 19, fontWeight: 700, color: WHITE, fontFamily: "Georgia, serif", lineHeight: 1.25, marginBottom: 10 }}>{s.title}</div>
                      <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.6 }}>{s.text}</div>
                    </div>
                  ))}
                </div>
                <p style={{ textAlign: "center", margin: "32px 0 0", fontSize: 14, color: MUTED }}>Your free reports are ready the moment your first file arrives.</p>
              </div>

              {false && (
              <div id="how-it-works-old" style={{ marginBottom: 0 }}>
                <p style={{ fontSize: 22, color: WHITE, fontWeight: 700, textAlign: "center", marginBottom: 32, fontFamily: "Georgia, serif", letterSpacing: "-0.3px" }}>
                  Your Nuggets are waiting — Just 3 easy steps to find them...
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

                  {/* Step 01 */}
                  <div className="fix-grid" style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 18, padding: 32, display: "grid", gridTemplateColumns: "300px 1fr", gap: 32, alignItems: "center" }}>
                    <div style={{ background: "#f4f1ea", border: "1px solid #ddd6c4", borderRadius: 12, overflow: "hidden", boxShadow: "0 12px 30px -10px rgba(0,0,0,0.5)" }}>
                      <div style={{ display: "flex", gap: 5, padding: "9px 12px", background: "#eae5d8", borderBottom: "1px solid #ddd6c4" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#cfc8b4" }} />
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#cfc8b4" }} />
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#cfc8b4" }} />
                      </div>
                      <img src={STEP1_IMAGE} alt="Request your data" style={{ display: "block", width: "100%", height: "auto" }} />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", color: BLUE_BRIGHT, opacity: 0.75, textTransform: "uppercase", marginBottom: 8 }}>STEP 01</div>
                      <div style={{ fontSize: 19, fontWeight: 700, color: WHITE, fontFamily: "Georgia, serif", marginBottom: 10 }}>Request your data</div>
                      <div style={{ fontSize: 14, lineHeight: 1.7, color: MUTED }}>On LinkedIn: Me → Settings & Privacy → Data Privacy → Request a copy of your data. Select <strong style={{ color: WHITE }}>Complete</strong> — not Basic — and click Request archive.</div>
                    </div>
                  </div>

                  {/* Step 02 */}
                  <div style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 18, padding: 32 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", color: BLUE_BRIGHT, opacity: 0.75, textTransform: "uppercase", marginBottom: 8 }}>STEP 02</div>
                    <div style={{ fontSize: 19, fontWeight: 700, color: WHITE, fontFamily: "Georgia, serif", marginBottom: 10 }}>Two emails will land in your inbox</div>
                    <div style={{ fontSize: 14, lineHeight: 1.7, color: MUTED, marginBottom: 14 }}>LinkedIn sends your export as two separate emails — one called Basic, one called Complete. Drop each file in as it arrives.</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                      <div style={{ display: "flex", gap: 12, padding: "14px 16px", background: "#0c1a33", border: "1px solid #16305c", borderRadius: 10 }}>
                        <div style={{ flexShrink: 0, width: 22, height: 22, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, marginTop: 1, background: BLUE_BRIGHT, color: "#05203d" }}>1</div>
                        <div style={{ fontSize: 13.5, lineHeight: 1.65, color: MUTED }}><strong style={{ color: WHITE }}>Basic</strong> — arrives within minutes. Drop it in right away — you can start with The Open Door and The Line-Up while you wait for the Complete email to arrive.</div>
                      </div>
                      <div style={{ display: "flex", gap: 12, padding: "14px 16px", background: "#0c1a33", border: "1px solid #16305c", borderRadius: 10 }}>
                        <div style={{ flexShrink: 0, width: 22, height: 22, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, marginTop: 1, background: BLUE_BRIGHT, color: "#05203d" }}>2</div>
                        <div style={{ fontSize: 13.5, lineHeight: 1.65, color: MUTED }}><strong style={{ color: WHITE }}>Complete</strong> — arrives within 24 hours, with your messages and activity. Drop that in too to unlock The Warm List, Hidden Nuggets, Inbound, and Outbound.</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 03 */}
                  <div className="fix-grid" style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 18, padding: 32, display: "grid", gridTemplateColumns: "300px 1fr", gap: 32, alignItems: "center" }}>
                    <div style={{ background: `linear-gradient(160deg, #061022 0%, #0d2d6b 40%, #1149ac 70%, #41a1e8 100%)`, border: `1px solid ${BORDER}`, borderRadius: 12, overflow: "hidden" }}>
                      <div style={{ display: "flex", gap: 5, padding: "9px 12px", background: "rgba(255,255,255,0.06)", borderBottom: "1px solid rgba(255,255,255,0.12)" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "rgba(255,255,255,0.25)" }} />
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "rgba(255,255,255,0.25)" }} />
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "rgba(255,255,255,0.25)" }} />
                      </div>
                      <img src={STEP3_IMAGE} alt="Drop it in below" style={{ display: "block", width: "100%", height: "auto" }} />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", color: BLUE_BRIGHT, opacity: 0.75, textTransform: "uppercase", marginBottom: 8 }}>STEP 03</div>
                      <div style={{ fontSize: 19, fontWeight: 700, color: WHITE, fontFamily: "Georgia, serif", marginBottom: 10 }}>Drop each file in below</div>
                      <div style={{ fontSize: 14, lineHeight: 1.7, color: MUTED }}>Drag and drop into Nugget — no need to unzip either one. Nugget opens them automatically and merges everything in as it arrives.</div>
                    </div>
                  </div>

                </div>
              </div>

              )}

              {/* ── Privacy ── */}
              <div id="privacy" style={{ padding: "72px 0 24px" }}>
                <div style={{ textAlign: "center", marginBottom: 44 }}>
                  <div style={{ fontSize: 14, color: BLUE_BRIGHT, letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700, marginBottom: 18 }}>Privacy</div>
                  <h2 style={{ fontSize: 34, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 14, lineHeight: 1.2 }}>How we protect your privacy</h2>
                  <p style={{ fontSize: 16, color: MUTED, maxWidth: 520, margin: "0 auto", lineHeight: 1.7 }}>Your LinkedIn data is personal, so here's exactly what happens to it.</p>
                </div>
                <div className="fix-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 28, maxWidth: 860, margin: "0 auto" }}>
                  {[
                    { title: "Your LinkedIn file stays on your device", text: "It's read in your browser. The file itself is never uploaded to our servers and never saved. Close the tab and it's gone." },
                    { title: "What we do keep", text: "Your name and email, your answers to the setup questions, your purchases, and which reports you've run so your credits work. We never store the reports themselves." },
                    { title: "What gets sent out", text: "A condensed summary of your data goes to Anthropic's Claude to write your reports. Anthropic doesn't use it to train its models by default. Payments go through Stripe, and we never see your card." },
                    { title: "You're in control", text: "Your privacy is key. That's why your finished reports only live in your own browser, and you can clear them any time. We NEVER sell your data to anyone." },
                  ].map((p, i) => (
                    <div key={i} style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderLeft: `3px solid ${BLUE_BRIGHT}`, borderRadius: 14, padding: "32px 32px 30px" }}>
                      <div style={{ fontSize: 17, fontWeight: 700, color: WHITE, fontFamily: "Georgia, serif", lineHeight: 1.3, marginBottom: 10 }}>{p.title}</div>
                      <div style={{ fontSize: 14.5, color: MUTED, lineHeight: 1.7 }}>{p.text}</div>
                    </div>
                  ))}
                </div>
                <p style={{ textAlign: "center", margin: "32px 0 0", fontSize: 14 }}>
                  <a href="/privacy.html" style={{ color: BLUE_LIGHT, fontWeight: 600, textDecoration: "none" }}>Read the full Privacy Policy →</a>
                </p>
              </div>

              {(emailSubmitted || hasFiles) && (
              <>
              {/* ── Upload Zone ── */}
             <div id="upload-zone" ref={uploadRef} style={{ background: `linear-gradient(160deg, #061022 0%, #0d2d6b 40%, #1149ac 70%, #41a1e8 100%)`, borderRadius: 24, padding: "48px 32px", marginBottom: 0, marginTop: 32 }}>
                <div
                  style={{ borderRadius: 16, padding: "44px 32px", textAlign: "center", cursor: "pointer", background: dragOver ? "rgba(255,255,255,0.1)" : "transparent", transition: "all 0.2s" }}
                  onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {emailSubmitted && reportsReady > 0 && connCount === 0 && (
                    <div style={{ maxWidth: 520, margin: "0 auto 28px", padding: "14px 18px", background: "rgba(10,22,40,0.55)", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 10, fontSize: 14, lineHeight: 1.6, color: WHITE }}>Your saved reports are below. Drop your LinkedIn file again to refresh The Open Door and The Line-Up. They're built fresh from your data each time and never saved.</div>
                  )}
                  <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "Georgia, serif", color: WHITE, marginBottom: 10 }}>Drop your LinkedIn file here</div>
                  <div style={{ fontSize: 32, marginBottom: 12 }}>📂</div>
                  <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", marginBottom: 36, lineHeight: 1.5 }}>
                    <div style={{ marginBottom: 6 }}>Drop the zip file LinkedIn sent you here — don't unzip it. Nugget handles everything inside automatically.</div>
                    <div>Or upload individual files if you prefer.</div>
                  </div>
                  <button style={{ padding: "10px 28px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: "pointer" }}
                    onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}>Choose Files</button>
                  <input ref={fileInputRef} type="file" multiple accept=".csv,.zip" style={{ display: "none" }} onChange={e => handleFiles(e.target.files)} />
                  {hasFiles && (
                    <div style={{ marginTop: 20, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                      {Object.keys(uploadedFiles).map(k => (
                        <span key={k} style={{ padding: "4px 12px", background: BLUE_MID + "33", border: "1px solid #41a1e844", borderRadius: 20, fontSize: 12, color: BLUE_BRIGHT }}>✓ {k}</span>
                      ))}
                    </div>
                  )}
                </div>
              
                {isMissingCriticalFiles && (
  <div style={{ background: "#1a0e00", border: "1px solid #E8A000", borderRadius: 10, padding: "16px 20px", marginBottom: 20, display: "flex", gap: 14, alignItems: "flex-start" }}>
    <div style={{ fontSize: 20, flexShrink: 0 }}>⚠️</div>
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "#E8A000", marginBottom: 6 }}>Looks like you uploaded the Basic export</div>
      <div style={{ fontSize: 13, color: MUTED, lineHeight: 1.65 }}>Nugget needs your <strong style={{ color: WHITE }}>Complete</strong> LinkedIn export. On LinkedIn: <strong style={{ color: WHITE }}>Me → Settings & Privacy → Data Privacy → Request a copy → select Complete → Request archive.</strong> LinkedIn emails it within 24 hours.</div>
    </div>
  </div>
)}
                {/* Stats */}
                {connCount > 0 && (
                  <div style={{ display: "flex", gap: 14, marginBottom: 24 }}>
                    {[
                      { num: connCount.toLocaleString(), label: "Connections loaded" },
                      { num: msgCount.toLocaleString(),  label: "Messages loaded" },
                      { num: Object.keys(uploadedFiles).length, label: "Files ready" },
                    ].map((s, i) => (
                      <div key={i} style={{ flex: 1, background: `linear-gradient(135deg, ${BLUE_DEEP}, ${DARK_CARD})`, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "16px 20px", textAlign: "center" }}>
                        <div style={{ fontSize: 26, fontWeight: 700, color: BLUE_BRIGHT, fontFamily: "Georgia, serif" }}>{s.num}</div>
                        <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase", letterSpacing: "0.06em", marginTop: 4 }}>{s.label}</div>
                      </div>
                    ))}
                  </div>
                )}
                               </div>

              {connCount > 0 && (
                <div style={{ textAlign: "center", padding: "32px 0 8px" }}>
                  <div style={{ fontSize: 42, color: BLUE_BRIGHT, lineHeight: 1, marginBottom: 10 }}>↓</div>
                  <p style={{ fontSize: 18, fontWeight: 700, color: WHITE, fontFamily: "Georgia, serif", marginBottom: 6 }}>Your data's in and ready.</p>
                  <p style={{ fontSize: 15, color: MUTED }}>The Open Door and The Line-Up are ready right now, no waiting — start below.</p>
                </div>
              )}

              {error && <div style={{ background: "#1a0a0a", border: "1px solid #8B0000", borderRadius: 8, padding: "12px 16px", color: "#ff8080", fontSize: 13, marginBottom: 16 }}>{error}</div>}
              <Divider />
{/* ── Report cards ── */}
              <div style={{ marginBottom: 0 }}>
                <div style={{ textAlign: "center", marginBottom: 40 }}>
                  <div style={{ fontSize: 14, color: BLUE_BRIGHT, letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700, marginBottom: 18 }}>What You Get</div>
                                                    <h2 style={{ fontSize: 32, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 24 }}>2 free reports.<br />Unlock the other 5 to find your next client.</h2>
                  <p style={{ fontSize: 14, color: MUTED, maxWidth: 500, margin: "0 auto" }}>
                    Every insight, every name, and every next step is unique to you.<br />This is <span style={{ color: WHITE, fontWeight: 700 }}>YOUR</span> data. These are <span style={{ color: WHITE, fontWeight: 700 }}>YOUR</span> people. This is <span style={{ color: WHITE, fontWeight: 700 }}>YOUR</span> pipeline.
                  </p>
                </div>
                                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, marginBottom: 26 }}>
                                    {REPORTS.filter(r => r.free).map(r => {
                    const unlocked = r.free || isBeta || !!creditStatus?.canRun;
                    return (
                    <div key={r.id} style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: 20, opacity: 1, position: "relative", borderTop: "3px solid transparent", backgroundImage: `linear-gradient(${DARK_CARD}, ${DARK_CARD}), linear-gradient(90deg, ${unlocked ? BLUE_BRIGHT : BORDER}, ${unlocked ? BLUE_MID : BORDER})`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box", display: "flex", flexDirection: "column" }}>
                      {!unlocked && <span style={{ position: "absolute", top: 14, right: 14, fontSize: 15, color: MUTED }}>🔒</span>}
                      <div style={{ display: "inline-block", padding: "2px 8px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", background: r.free ? BLUE_MID + "33" : isBeta ? BLUE_MID + "33" : "#2a1a00", color: r.free ? BLUE_BRIGHT : isBeta ? BLUE_BRIGHT : "#E8A000", marginBottom: 8 }}>
                        {isBeta && !r.free ? "BETA" : r.tag}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: WHITE, marginBottom: 3, fontFamily: "Georgia, serif" }}>{r.name}</div>
                      <div style={{ fontSize: 11, color: MUTED, marginBottom: 7, textTransform: "uppercase", letterSpacing: "0.05em" }}>{r.subtitle}</div>
                      <div style={{ fontSize: 15, color: MUTED, lineHeight: 1.5, marginBottom: 14, flex: 1 }}>{r.description}</div>
                                            {(unlocked || reports[r.id]) ? (
                                                (r.computed || reports[r.id])
                                                    ? <button style={{ padding: "8px 16px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", color: WHITE, borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", width: "100%" }} onClick={() => { if (!emailSubmitted) { setPendingReportId(r.id); setShowEmailModal(true); return; } setActiveReport(r.id); setStep("reports"); }}>✓ View Report</button>
                          : <button style={{ padding: "8px 16px", background: generating === r.id ? BLUE_MID + "44" : `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", color: WHITE, borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: generating ? "not-allowed" : "pointer", width: "100%" }} onClick={() => runReport(r.id)} disabled={!!generating}>
                              {generating === r.id ? "⏳ Mining..." : "Generate Report"}
                            </button>
                      ) : (
                        <button style={{ padding: "8px 16px", background: "transparent", border: `1px solid ${BORDER}`, color: MUTED, borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", width: "100%" }} onClick={() => { const el = document.getElementById("pricing-section"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>🔒 Buy credits to unlock</button>
                      )}
                    </div>
                    );
                                    })}
                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 18, marginBottom: 76 }}>
                                    {REPORTS.filter(r => !r.free && r.id !== "gold").map(r => {
                    const unlocked = r.free || isBeta || !!creditStatus?.canRun;
                    return (
                    <div key={r.id} style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: 26, opacity: 1, position: "relative", borderTop: "3px solid transparent", backgroundImage: `linear-gradient(${DARK_CARD}, ${DARK_CARD}), linear-gradient(90deg, ${unlocked ? BLUE_BRIGHT : BORDER}, ${unlocked ? BLUE_MID : BORDER})`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box", display: "flex", flexDirection: "column" }}>
                      {!unlocked && <span style={{ position: "absolute", top: 16, right: 16, fontSize: 15, color: MUTED }}>🔒</span>}
                      <div style={{ display: "inline-block", padding: "2px 8px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", background: r.free ? BLUE_MID + "33" : isBeta ? BLUE_MID + "33" : "#2a1a00", color: r.free ? BLUE_BRIGHT : isBeta ? BLUE_BRIGHT : "#E8A000", marginBottom: 10 }}>
                        {isBeta && !r.free ? "BETA" : r.tag}
                      </div>
                      <div style={{ fontSize: 19, fontWeight: 700, color: WHITE, marginBottom: 4, fontFamily: "Georgia, serif" }}>{r.name}</div>
                      <div style={{ fontSize: 11, color: MUTED, marginBottom: 9, textTransform: "uppercase", letterSpacing: "0.05em" }}>{r.subtitle}</div>
                      <div style={{ fontSize: 15, color: MUTED, lineHeight: 1.5, marginBottom: 16, flex: 1 }}>{r.description}</div>
                                            {(unlocked || reports[r.id]) ? (
                                                (r.computed || reports[r.id])
                          ? <button style={{ padding: "10px 18px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", color: WHITE, borderRadius: 7, fontSize: 14, fontWeight: 700, cursor: "pointer", width: "100%" }} onClick={() => { setActiveReport(r.id); setStep("reports"); }}>✓ View Report</button>
                          : <button style={{ padding: "10px 18px", background: generating === r.id ? BLUE_MID + "44" : `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", color: WHITE, borderRadius: 7, fontSize: 14, fontWeight: 700, cursor: generating ? "not-allowed" : "pointer", width: "100%" }} onClick={() => runReport(r.id)} disabled={!!generating}>
                              {generating === r.id ? "⏳ Mining..." : "Generate Report"}
                            </button>
                      ) : (
                                                <button style={{ padding: "10px 18px", background: "transparent", border: `1px solid ${BORDER}`, color: MUTED, borderRadius: 7, fontSize: 14, fontWeight: 700, cursor: "pointer", width: "100%" }} onClick={() => { if (!emailSubmitted) { setPendingReportId(r.id); setShowEmailModal(true); return; } goPricing(); }}>🔒 Buy credits to unlock</button>
                      )}
                    </div>
                    );
                                    })}
                </div>

                                               {(() => {
                  const gr = REPORTS.find(r => r.id === "gold");
                  const goldUnlocked = isBeta || !!creditStatus?.canRun || !!reports.gold;
                  return (
                    <div style={{ background: `linear-gradient(135deg, ${BLUE_DEEP} 0%, ${DARK_CARD} 60%)`, border: "1px solid #C9A84C", borderRadius: 14, padding: "40px 36px 36px", marginBottom: 76, textAlign: "center", position: "relative", boxShadow: "0 0 0 1px rgba(201,168,76,0.1), 0 14px 50px -6px rgba(232,160,0,0.4), 0 0 90px -16px rgba(245,200,66,0.5)" }}>
                      {!goldUnlocked && <span style={{ position: "absolute", top: 20, right: 22, fontSize: 15, color: MUTED }}>🔒</span>}
                      <div style={{ display: "inline-block", padding: "2px 10px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", background: "#2a1a00", color: "#E8A000", marginBottom: 14 }}>
                        {isBeta ? "BETA" : gr.tag}
                      </div>
                      <div style={{ fontSize: 30, fontWeight: 700, fontFamily: "Georgia, serif", marginBottom: 6, background: `linear-gradient(90deg, #E8A000, #f5c842)`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{gr.name}</div>
                      <div style={{ fontSize: 11.5, color: MUTED, marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.06em" }}>{gr.subtitle}</div>
                      <div style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.65, maxWidth: 480, margin: "0 auto 22px" }}>{gr.description}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, marginBottom: 26 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Warm List</span>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Hidden Nuggets</span>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Inbound</span>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f5c842", background: "rgba(201,168,76,0.1)", border: "1px solid rgba(201,168,76,0.4)", borderRadius: 20, padding: "6px 14px" }}>Outbound</span>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: "#0a1628", background: `linear-gradient(135deg, #C9A84C, #f5c842)`, borderRadius: 20, padding: "6px 14px" }}>+ Full Action Plan</span>
                      </div>
                      <button style={{ padding: "11px 30px", background: goldUnlocked ? `linear-gradient(135deg, #C9A84C, #f5c842)` : "transparent", border: goldUnlocked ? "none" : `1px solid ${BORDER}`, color: goldUnlocked ? "#0a1628" : MUTED, borderRadius: 7, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                                                onClick={() => {
                          if (goldUnlocked) { setActiveReport("gold"); setStep("reports"); }
                          else if (!emailSubmitted) { setShowEmailModal(true); }
                          else { goPricing(); }
                        }}>
                        {goldUnlocked ? "View The Gold Nugget →" : "🔒 Buy credits to unlock"}
                      </button>
                    </div>
                  );
                })()}

              <Divider />

               </div>
              </>
              )}

              {!(emailSubmitted || hasFiles) && (
                <div style={{ background: "linear-gradient(160deg, #061022 0%, #0d2d6b 40%, #1149ac 70%, #41a1e8 100%)", borderRadius: 24, padding: "72px 24px", textAlign: "center", margin: "72px 0 56px" }}>
                  <h2 style={{ fontSize: 34, fontFamily: "Georgia, serif", fontWeight: 700, color: "#fff", marginBottom: 14, lineHeight: 1.2 }}>Ready to find your next client?</h2>
                  <p style={{ fontSize: 18, color: "rgba(255,255,255,0.88)", maxWidth: 520, margin: "0 auto 40px", lineHeight: 1.7 }}>Your first reports are free.</p>
                  {null}
                  <div className="fix-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, maxWidth: 640, margin: "0 auto", alignItems: "start" }}>
                    <a href="/?start=flow" style={{ textDecoration: "none", color: "#fff", textAlign: "center" }}>
                      <span style={{ display: "block", background: "#fff", color: BLUE_DEEP, fontFamily: "Georgia, serif", fontWeight: 700, fontSize: 17, padding: "17px 20px", borderRadius: 10, marginBottom: 12 }}>I'm new here →</span>
                      <span style={{ display: "block", fontSize: 14, lineHeight: 1.5, color: "rgba(255,255,255,0.82)" }}>Get your first reports free.<br />It takes a few minutes.</span>
                    </a>
                    <a href="/?start=flow" style={{ textDecoration: "none", color: "#fff", textAlign: "center" }}>
                      <span style={{ display: "block", background: "transparent", border: "2px solid rgba(255,255,255,0.65)", color: "#fff", fontFamily: "Georgia, serif", fontWeight: 700, fontSize: 17, padding: "15px 20px", borderRadius: 10, marginBottom: 12 }}>I'm returning</span>
                      <span style={{ display: "block", fontSize: 14, lineHeight: 1.5, color: "rgba(255,255,255,0.82)" }}>Open your saved reports.</span>
                    </a>
                  </div>
                </div>
              )}

              <div>
               {/* ── Pricing section ── */}
               <div id="pricing-section" style={{ textAlign: "center", padding: "64px 24px 56px" }}>
                  <div style={{ fontSize: 14, color: BLUE_BRIGHT, letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 700, marginBottom: 24 }}>Pricing</div>
                  <h2 style={{ fontSize: 32, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 24 }}>
                    Start free. Then unlock the <span style={{ color: "#C9A84C" }}>Gold.</span>
                  </h2>
                  <div style={{ marginBottom: 48 }} />
                                                                                         <div className="free-banner-wide" style={{ background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "20px 28px", display: "flex", alignItems: "flex-start", flexWrap: "wrap", rowGap: 16, gap: 24, maxWidth: 1040, margin: "0 auto 40px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, flexShrink: 0, minWidth: 160 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, height: 30 }}>
                        <span style={{ padding: "3px 10px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", background: BLUE_MID + "33", color: BLUE_BRIGHT }}>FREE</span>
                        <span style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 700, color: WHITE, lineHeight: 1 }}>$0</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: MUTED, whiteSpace: "nowrap" }}>No credit card required</div>
                    </div>
                    <div style={{ width: 1, alignSelf: "stretch", background: BORDER, flexShrink: 0 }} />
                    <div style={{ display: "flex", gap: 9, flex: 1, minWidth: 140 }}>
                      <span style={{ display: "flex", alignItems: "center", height: 30, color: BLUE_BRIGHT, fontWeight: 700 }}>✓</span>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", height: 30, fontSize: 13, fontWeight: 700, color: WHITE, whiteSpace: "nowrap" }}>The Open Door</div>
                        <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.4, textAlign: "left" }}>See who's already waiting on a yes from you.</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 9, flex: 1, minWidth: 140 }}>
                      <span style={{ display: "flex", alignItems: "center", height: 30, color: BLUE_BRIGHT, fontWeight: 700 }}>✓</span>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", height: 30, fontSize: 13, fontWeight: 700, color: WHITE, whiteSpace: "nowrap" }}>The Line-Up</div>
                        <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.4, textAlign: "left" }}>Who's new, who's fading, and your pace.</div>
                      </div>
                    </div>
                    <button onClick={() => { const el = document.getElementById("upload-zone"); if (el) el.scrollIntoView({ behavior: "smooth" }); else window.location.href = "/?start=flow"; }} style={{ padding: "15px 34px", background: "transparent", border: `1px solid ${BLUE_BRIGHT}`, color: BLUE_BRIGHT, borderRadius: 8, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0, marginLeft: "auto", cursor: "pointer" }}>
                      Get Started For Free Right Now
                    </button>
                  </div>

                  <div className="free-banner-narrow" style={{ display: "none", flexDirection: "column", alignItems: "stretch", background: DARK_CARD, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "20px 24px", maxWidth: 1040, margin: "0 auto 40px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 24, rowGap: 16 }}>
                      <div style={{ display: "flex", gap: 9, flex: 1, minWidth: 140 }}>
                        <span style={{ display: "flex", alignItems: "center", height: 30, color: BLUE_BRIGHT, fontWeight: 700 }}>✓</span>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          <div style={{ display: "flex", alignItems: "center", height: 30, fontSize: 13, fontWeight: 700, color: WHITE, whiteSpace: "nowrap" }}>The Open Door</div>
                          <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.4, textAlign: "left" }}>See who's already waiting on a yes from you.</div>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 9, flex: 1, minWidth: 140 }}>
                        <span style={{ display: "flex", alignItems: "center", height: 30, color: BLUE_BRIGHT, fontWeight: 700 }}>✓</span>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          <div style={{ display: "flex", alignItems: "center", height: 30, fontSize: 13, fontWeight: 700, color: WHITE, whiteSpace: "nowrap" }}>The Line-Up</div>
                          <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.4, textAlign: "left" }}>Who's new, who's fading, and your pace.</div>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginTop: 22, paddingTop: 20, borderTop: `1px solid ${BORDER}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                        <span style={{ visibility: "hidden" }} aria-hidden="true">✓</span>
                        <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 14, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, height: 30 }}>
                            <span style={{ padding: "3px 10px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", background: BLUE_MID + "33", color: BLUE_BRIGHT }}>FREE</span>
                            <span style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 700, color: WHITE, lineHeight: 1 }}>$0</span>
                          </div>
                          <span style={{ fontSize: 11.5, color: MUTED, whiteSpace: "nowrap" }}>No credit card required</span>
                        </div>
                      </div>
                      <button onClick={() => { const el = document.getElementById("upload-zone"); if (el) el.scrollIntoView({ behavior: "smooth" }); else window.location.href = "/?start=flow"; }} style={{ padding: "15px 34px", background: "transparent", border: `1px solid ${BLUE_BRIGHT}`, color: BLUE_BRIGHT, borderRadius: 8, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", cursor: "pointer" }}>
                        Get Started For Free Right Now
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 20, maxWidth: 1040, margin: "0 auto" }}>

                    {/* Explorer card */}
                    <div style={{ background: `linear-gradient(160deg, #1a1200 0%, ${DARK_CARD} 100%)`, border: `1px solid #C9A84C66`, borderRadius: 16, padding: 28, textAlign: "left", display: "flex", flexDirection: "column" }}>
                      <div style={{ display: "inline-block", padding: "3px 10px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", background: "#C9A84C33", color: "#C9A84C", marginBottom: 16 }}>EXPLORER</div>
                      <div style={{ fontSize: 32, fontWeight: 700, fontFamily: "Georgia, serif", color: WHITE, marginBottom: 4 }}>$79</div>
                      <div style={{ fontSize: 13, color: MUTED, marginBottom: 24 }}>1 report credit</div>
                      <div style={{ borderTop: `1px solid #C9A84C33`, paddingTop: 20, marginBottom: 24, display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
                        <div style={{ display: "flex", gap: 10 }}>
                          <span style={{ color: "#C9A84C", fontWeight: 700, marginTop: 1 }}>✓</span>
                          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>1 full run of the 4-report bundle — Warm List, Hidden Nuggets, Inbound, and Outbound.</div>
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                          <span style={{ color: MUTED, fontWeight: 700, marginTop: 1 }}>–</span>
                          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>Gold Nugget not included</div>
                        </div>
                      </div>
                                            <a href="https://buy.stripe.com/7sYbJ2bV38OO4yT8F36kg0c" target="_blank" rel="noopener noreferrer" style={{ marginTop: "auto", padding: "12px 24px", background: `linear-gradient(135deg, #C9A84C, #E8C97A)`, border: "none", color: "#0d2d6b", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer", width: "100%", textAlign: "center", textDecoration: "none", display: "block" }}>
                        Get Explorer →
                      </a>
                    </div>

                    {/* Connector card */}
                    <div style={{ background: `linear-gradient(160deg, #1a1200 0%, ${DARK_CARD} 100%)`, border: `1px solid #C9A84C`, borderRadius: 16, padding: 28, textAlign: "left", display: "flex", flexDirection: "column", position: "relative" }}>
                      <div style={{ position: "absolute", top: -12, right: 20, background: "#C9A84C", color: "#0d2d6b", fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", padding: "4px 10px", borderRadius: 4 }}>MOST POPULAR</div>
                      <div style={{ display: "inline-block", padding: "3px 10px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", background: "#C9A84C33", color: "#C9A84C", marginBottom: 16 }}>CONNECTOR</div>
                      <div style={{ fontSize: 32, fontWeight: 700, fontFamily: "Georgia, serif", color: WHITE, marginBottom: 4 }}>$207</div>
                      <div style={{ fontSize: 13, color: MUTED, marginBottom: 24 }}>3 report credits — $69 each</div>
                      <div style={{ borderTop: `1px solid #C9A84C33`, paddingTop: 20, marginBottom: 24, display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
                        <div style={{ display: "flex", gap: 10 }}>
                          <span style={{ color: "#C9A84C", fontWeight: 700, marginTop: 1 }}>✓</span>
                          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>3 full runs of the 5-report bundle.</div>
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                          <span style={{ color: "#C9A84C", fontWeight: 700, marginTop: 1 }}>✓</span>
                          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>Gold Nugget included on every run — your business development work, done for you.</div>
                        </div>
                      </div>
                                            <a href="https://buy.stripe.com/dRmdRa3ox5CC3uPbRf6kg0d" target="_blank" rel="noopener noreferrer" style={{ marginTop: "auto", padding: "12px 24px", background: `linear-gradient(135deg, #C9A84C, #E8C97A)`, border: "none", color: "#0d2d6b", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer", width: "100%", textAlign: "center", textDecoration: "none", display: "block" }}>
                        Get Connector →
                      </a>
                    </div>

                    {/* Closer card */}
                    <div style={{ background: `linear-gradient(160deg, #1a1200 0%, ${DARK_CARD} 100%)`, border: `1px solid #C9A84C66`, borderRadius: 16, padding: 28, textAlign: "left", display: "flex", flexDirection: "column" }}>
                      <div style={{ display: "inline-block", padding: "3px 10px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", background: "#C9A84C33", color: "#C9A84C", marginBottom: 16 }}>CLOSER</div>
                      <div style={{ fontSize: 32, fontWeight: 700, fontFamily: "Georgia, serif", color: WHITE, marginBottom: 4 }}>$295</div>
                      <div style={{ fontSize: 13, color: MUTED, marginBottom: 24 }}>5 report credits — $59 each</div>
                      <div style={{ borderTop: `1px solid #C9A84C33`, paddingTop: 20, marginBottom: 24, display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
                        <div style={{ display: "flex", gap: 10 }}>
                          <span style={{ color: "#C9A84C", fontWeight: 700, marginTop: 1 }}>✓</span>
                          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>5 full runs of the 5-report bundle — plenty of room to rerun as your network changes.</div>
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                          <span style={{ color: "#C9A84C", fontWeight: 700, marginTop: 1 }}>✓</span>
                          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>Gold Nugget included on every run — your business development work, done for you.</div>
                        </div>
                      </div>
                                            <a href="https://buy.stripe.com/4gM4gAbV3aWW7L57AZ6kg0e" target="_blank" rel="noopener noreferrer" style={{ marginTop: "auto", padding: "12px 24px", background: `linear-gradient(135deg, #C9A84C, #E8C97A)`, border: "none", color: "#0d2d6b", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer", width: "100%", textAlign: "center", textDecoration: "none", display: "block" }}>
                        Get Closer →
                      </a>
                    </div>

                  </div>
                  {GIFT_ON && (
                    <div className="gift-feature" style={{ display: "grid", gridTemplateColumns: "0.85fr 1.15fr", gap: 44, alignItems: "center", maxWidth: 1040, margin: "48px auto 0", background: `linear-gradient(160deg, #1a1200 0%, ${DARK_CARD} 70%)`, border: "1px solid #C9A84C", borderRadius: 20, padding: "40px 44px", textAlign: "left", boxShadow: "0 0 60px rgba(245,200,66,0.08)" }}>
                      <a href="/gift" style={{ display: "block" }}>
                        <img src="/gift-assets/gift-card.jpg" alt="You've been gifted a Nugget gift card" style={{ width: "100%", height: "auto", display: "block", borderRadius: 14, boxShadow: "0 16px 44px rgba(0,0,0,0.6)" }} />
                      </a>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ alignSelf: "flex-start", fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: "#1a1406", background: "#f2b84b", padding: "4px 10px", borderRadius: 4, marginBottom: 18 }}>THE HOLIDAY GIFT · UNTIL DEC 31</span>
                        <h2 className="gift-feature-h" style={{ fontFamily: "Montserrat, 'DM Sans', sans-serif", fontWeight: 800, fontSize: 36, lineHeight: 1.15, letterSpacing: "-0.4px", color: WHITE, marginBottom: 18 }}>
                          Give someone their next <span style={{ background: "#f5c842", color: "#0d2d6b", padding: "0 7px", borderRadius: 6 }}>Client.</span>
                          <span style={{ display: "block", marginTop: "0.25em" }}>Already wrapped.</span>
                        </h2>
                        <p style={{ fontSize: 16, color: "#c9dcf3", lineHeight: 1.65, marginBottom: 26 }}>Gift a Nugget: a full run, with the Gold Nugget thrown in as a holiday bonus. For your Clients, referral partners, friends going solo, or yourself.</p>
                        <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", marginBottom: 12 }}>
                          <span style={{ fontFamily: "Georgia, serif", fontSize: 34, fontWeight: 700, color: WHITE, lineHeight: 1 }}>$79 <span style={{ fontSize: 14, color: MUTED, fontFamily: "'DM Sans', sans-serif" }}>USD</span></span>
                          <a href="/gift" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 50, padding: "0 28px", borderRadius: 10, background: GOLD_GRAD, color: "#1a1406", fontSize: 16, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>Start gifting →</a>
                        </div>
                        <span style={{ fontSize: 13.5, color: MUTED }}>Gift wrap included. No tape required.</span>
                      </div>
                    </div>
                  )}
                  <p style={{ fontSize: 12, color: MUTED, marginTop: 20 }}>Credits expire 18 months from purchase. No subscription, no auto-renewal.</p>
                                    <p style={{ fontSize: 12, color: MUTED, marginTop: 6 }}>Each report generates once per run. It's saved in this browser, never on our servers. Save a PDF for a permanent copy.</p>
                </div>
              </div>
              
              <Divider />

              {/* ── Anna section ── */}
                                          <div id="about" className="bio-grid" style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 48, alignItems: "start", marginBottom: 40 }}>
                <div style={{ borderRadius: 16, overflow: "hidden", position: "relative", border: `1px solid ${BORDER}` }}>
                  <img src={ANNA_PHOTO} alt="Anna Ludwinowski" style={{ width: "100%", display: "block" }} />
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "linear-gradient(transparent, rgba(10,22,40,0.92))", padding: "32px 16px 18px", textAlign: "center" }}>
                    <div style={{ fontSize: 13, color: WHITE, letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>Anna Ludwinowski</div>
                    <div style={{ fontSize: 11, color: MUTED, marginTop: 3 }}>Founder, Nugget™</div>
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: BLUE_BRIGHT, letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 700, marginBottom: 16 }}>The human behind it</div>
                  <h2 style={{ fontSize: 28, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 20, lineHeight: 1.2 }}>Hi, I'm Anna.</h2>
                  <p style={{ fontSize: 15, color: MUTED, lineHeight: 1.8, marginBottom: 16 }}>
                    I'm a founder with 34 years of business experience — and I've lived every bizdev challenge in my career personally. The cold leads. The missed opportunities. The warm network sitting right there, completely untouched.
                  </p>
                  <p style={{ fontSize: 15, color: MUTED, lineHeight: 1.8, marginBottom: 16 }}>
                    I still see it today with my Clients as a Business Strategist. Smart, capable Founders leaving money behind not because they don't know how to sell — but because they don't know how to use the data they already have.
                  </p>
                  <p style={{ fontSize: 15, color: WHITE, lineHeight: 1.8, fontWeight: 600 }}>
                    NUGGET is your unfair advantage on LinkedIn. No fluff, no jargon — just a clear picture of what's in your network and exactly what to do with it.
                  </p>
                </div>
              </div>

              <Divider />

              {/* ── Final CTA ── */}
              <div style={{ textAlign: "center", padding: "40px 24px" }}>
                <h2 style={{ fontSize: 36, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 16, lineHeight: 1.2 }}>
                  Your next client is already<br />in your network.
                </h2>
                
                <button style={{ ...primaryBtn, fontSize: 17, padding: "16px 44px", animation: "pulseCTA 2.5s ease-in-out infinite", marginTop: 24 }} onClick={() => { window.location.href = "/?start=flow"; }}>
                                    Find My Next Client →
                </button>
              </div>

            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            SCORE REVEAL STEP
        ══════════════════════════════════════════════════════════════════ */}
        {step === "pricing" && (
          <PricingPage
            email={emailAddress}
            onBack={() => setStep(connCount > 0 || reportsReady > 0 ? "reports" : "upload")}
          />
        )}

        {step === "score" && scores && (
          <div style={{ paddingTop: 48 }}>
            <ScoreReveal scores={scores} onContinue={() => { setActiveReport("gold"); setStep("reports"); }} />
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            REPORTS STEP
        ══════════════════════════════════════════════════════════════════ */}
        {step === "reports" && (
          <div style={{ paddingTop: 32, display: "grid", gridTemplateColumns: "210px 1fr", gap: 22, alignItems: "start" }}>

            {/* Sidebar */}
            <div className="print-hide-sidebar" style={{ background: DARK_CARD, borderRadius: 12, border: `1px solid ${BORDER}`, overflow: "hidden", position: "sticky", top: 80 }}>
                            {REPORTS.map(r => {
                                let statusText;
                const entitled = r.free || isBeta || !!creditStatus?.canRun;
                const goldEntitled = isBeta || !!creditStatus?.includesGN;
                if (r.computed) {
                  statusText = connCount > 0 ? "⚡ Ready" : "Needs your LinkedIn file";
                } else if (r.id === "gold") {
                  if (!goldEntitled && !reports.gold)            statusText = "🔒 Upgrade to unlock";
                  else if (generating === "gold") statusText = "⏳ Generating...";
                    else if (reports.gold)        statusText = "✓ Done";
                  else if (priorReportsComplete) statusText = "✦ Ready to generate";
                  else                          statusText = "Complete the 4 paid reports first";
                } else if (!entitled && !reports[r.id]) {
                  statusText = "🔒 Upgrade to unlock";
                } else {
                  if (generating === r.id)  statusText = `⏳ Generating...`;
                                    else if (reports[r.id])   statusText = "✓ Done";
                  else if (doneEarlier(r.id)) statusText = "✓ Done";
                  else                      statusText = "Ready to generate";
                }
                return (
                  <div key={r.id} style={{ padding: "17px 16px", borderBottom: `1px solid ${BORDER}`, cursor: "pointer", background: activeReport === r.id ? BLUE_MID + "33" : "transparent", borderLeft: `3px solid ${activeReport === r.id ? BLUE_BRIGHT : "transparent"}`, transition: "all 0.15s" }} onClick={() => setActiveReport(r.id)}>
                    <div style={{ fontSize: 15, fontWeight: 600, color: activeReport === r.id ? BLUE_BRIGHT : WHITE, marginBottom: 2 }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: (reports[r.id] || doneEarlier(r.id)) ? BLUE_BRIGHT : MUTED }}>{statusText}</div>
                  </div>
                );
                            })}
              
              <div style={{ padding: "14px 16px" }}>
                <button style={{ width: "100%", padding: "10px 16px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }} onClick={() => setStep("upload")}>← Back to Home</button>
                <button style={{ width: "100%", marginTop: 10, padding: "9px 16px", background: "transparent", color: BLUE_LIGHT, border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }} onClick={goAddFiles}>Add new LinkedIn files →</button>
                {emailSubmitted && reportsReady > 0 && (
                  <div style={{ marginTop: 12, textAlign: "center" }}>
                    <button onClick={() => setShowClearConfirm(true)} disabled={!!generating} style={{ background: "transparent", border: "none", color: MUTED, fontSize: 11.5, textDecoration: "underline", textUnderlineOffset: 3, cursor: generating ? "not-allowed" : "pointer", opacity: 0.8 }}>Clear my saved reports</button>
                  </div>
                )}
              </div>
            </div>

                       {/* Report panel */}
            <div className="print-report-panel" style={{ background: DARK_CARD, borderRadius: 12, border: `1px solid ${BORDER}`, padding: 32, minHeight: 420 }}>

              {/* Print-only header */}
              <div className="print-header" style={{ display: "none", marginBottom: 24, paddingBottom: 16, borderBottom: "2px solid #0d2d6b" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: "#0d2d6b", fontFamily: "Georgia, serif" }}>Nugget™</div>
                  <div style={{ fontSize: 11, color: "#666", letterSpacing: "0.06em" }}>getnugget.ca</div>
                </div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#0d2d6b", marginTop: 8, fontFamily: "Georgia, serif" }}>{activeReportMeta?.name}</div>
                <div style={{ fontSize: 11, color: "#444", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 2 }}>{activeReportMeta?.subtitle}</div>
              </div>
                            {error && <div style={{ background: "#1a0a0a", border: "1px solid #8B0000", borderRadius: 8, padding: "12px 16px", color: "#ff8080", fontSize: 13, marginBottom: 16 }}>{error}</div>}

              {Object.keys(reports).length > 0 && (
                <div className="no-print" style={{ display: "flex", alignItems: "flex-start", gap: 12, background: `linear-gradient(135deg, ${BLUE_DEEP}, ${BLUE_MID})`, border: `1px solid ${BLUE_BRIGHT}66`, borderRadius: 9, padding: "15px 18px", marginBottom: 16 }}>
                  <span style={{ color: "#f5c842", fontSize: 17, lineHeight: 1, marginTop: 1 }}>↓</span>
                  <div style={{ fontSize: 13.5, lineHeight: 1.6, color: MUTED }}>
                    <strong style={{ color: WHITE }}>Your reports are saved in this browser, never on our servers.</strong> Come back on this browser to pick up where you left off. Want a permanent copy, or to read them on another device? Save a PDF.
                  </div>
                </div>
              )}

              {clearedNotice && (
                <div className="no-print" style={{ background: BLUE_DEEP, border: `1px solid ${BORDER}`, borderRadius: 9, padding: "13px 18px", marginBottom: 16, fontSize: 13.5, color: WHITE }}>Your saved reports have been cleared from this browser.</div>
              )}
              {reports[activeReport] || (activeReport === "opendoor" && (hasFiles || parsedData["Invitations"]?.length > 0)) || (activeReport === "lineup" && connCount > 0) ? (
                <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
                                    <button onClick={() => printAs(`Nugget - ${activeReportMeta?.name || "Report"} - ${pdfDate()}`)} style={{ padding: "11px 24px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", color: WHITE, borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                    <span>↓</span> Save as PDF
                  </button>
                </div>
              ) : null}

              <div className="no-print" style={{ marginBottom: 22, paddingBottom: 16, borderBottom: `1px solid ${BORDER}` }}>
                <div style={{ fontSize: 22, fontFamily: "Georgia, serif", fontWeight: 700, background: `linear-gradient(90deg, ${BLUE_BRIGHT}, ${BLUE_LIGHT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: 4 }}>{activeReportMeta?.name}</div>
                <div style={{ fontSize: 13, color: MUTED }}>{activeReportMeta?.subtitle}</div>
              </div>

              {backToPlanY !== null && activeReport !== "gold" && (
                <div className="no-print" style={{ position: "fixed", right: 24, bottom: 24, zIndex: 900 }}>
                  <button onClick={() => { const y = backToPlanY; pendingTab = "next"; setBackToPlanY(null); setActiveReport("gold"); setTimeout(() => { try { window.scrollTo({ top: y }); } catch (e) { /* ignore */ } }, 300); }} style={{ minHeight: 48, padding: "0 22px", borderRadius: 999, border: "none", background: GOLD_GRAD, color: DARK, fontSize: 15, fontWeight: 700, fontFamily: "Georgia, serif", cursor: "pointer", boxShadow: "0 8px 24px rgba(0,0,0,0.45)" }}>← Back to The Gold Nugget</button>
                </div>
              )}

              {/* Gold Nugget panel */}
                            {activeReport === "gold" && (
                <>
                  {generating === "gold" ? (
                    <div style={{ textAlign: "center", padding: "60px 32px" }}>
                      <div style={{ width: 36, height: 36, border: `3px solid ${BORDER}`, borderTop: `3px solid ${BLUE_BRIGHT}`, borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 16px" }} />
                      <div style={{ color: MUTED, fontSize: 14 }}>
    {retryMessage || goldPrep || "Mining your data for gold..."}
</div>
                    </div>
                  ) : reports.gold ? (
                    <><IntroBlock reportId="gold" /><TabbedReport key="gold" text={reports.gold} reportId="gold" onNext={(id, opts) => { if (opts?.fromPlan) setBackToPlanY(window.scrollY); setActiveReport(id); }} footer={
                      <div className="no-print" style={{ marginTop: 30 }}>
                        <button onClick={() => printAs(`Nugget - My 30-day plan - ${pdfDate()}`)} style={{ width: "100%", minHeight: 54, border: "none", borderRadius: 12, background: GOLD_GRAD, color: DARK, fontSize: 16, fontWeight: 700, fontFamily: "Georgia, serif", cursor: "pointer" }}>↓ Save my plan as a PDF</button>
                      </div>
                    } /></>
                  ) : (!isBeta && !creditStatus?.includesGN) ? (
                    <div style={{ textAlign: "center", padding: "48px 32px" }}>
                      <div style={{ fontSize: 44, marginBottom: 16 }}>🏆</div>
                      <div style={{ fontSize: 22, fontFamily: "Georgia, serif", background: `linear-gradient(90deg, ${BLUE_BRIGHT}, ${BLUE_LIGHT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: 10 }}>The Gold Nugget</div>
                      <p style={{ fontSize: 14, color: MUTED, marginBottom: 28, lineHeight: 1.7, maxWidth: 400, margin: "0 auto 28px" }}>
                        Your BizDev Readiness Score, the people ready for a nudge, and a 30-day plan built from every report, one week at a time.<br /><br />
                        The free reports show you where the opportunity is. The Gold Nugget hands you a map to go get it.
                      </p>
                      <button style={{ padding: "12px 32px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "Georgia, serif" }} onClick={goPricing}>See pricing and unlock →</button>
                    </div>
                  ) : (priorReportsComplete && !hasFiles) ? (
                    <NeedFilePanel verb="write" onAdd={goAddFiles} />
                  ) : priorReportsComplete ? (
                    <div style={{ textAlign: "center", padding: "48px 32px" }}>
                      <div style={{ fontSize: 44, marginBottom: 16, fontFamily: "Georgia, serif", background: `linear-gradient(90deg, #E8A000, #f5c842)`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: 700 }}>GN</div>
                      <div style={{ fontSize: 22, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 10 }}>You've mined all 4 reports.</div>
                      <p style={{ fontSize: 14, color: MUTED, lineHeight: 1.7, maxWidth: 380, margin: "0 auto 28px" }}>Ready to see how it all adds up?</p>
                      <button style={{ padding: "12px 32px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "Georgia, serif" }} onClick={generateGoldNugget}>
                        Unlock Your BizDev Readiness Score →
                      </button>
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: "60px 32px" }}>
                      <div style={{ fontSize: 38, marginBottom: 14, fontFamily: "Georgia, serif", background: `linear-gradient(90deg, #E8A000, #f5c842)`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: 700 }}>GN</div>
                      <div style={{ fontSize: 16, color: WHITE, fontWeight: 600, marginBottom: 8 }}>Complete the 4 paid reports first</div>
                      <p style={{ fontSize: 13, color: MUTED, lineHeight: 1.7 }}>Generate the Warm List, Hidden Nuggets, Inbound and Outbound to unlock your BizDev Readiness Score.</p>
                    </div>
                  )}
                </>
              )}

                            {/* Free report panels */}
                           {activeReport === "lineup" ? (
                <>
                  <LineUpReport connections={parsedData["Connections"] || []} onNext={(id) => setActiveReport(id)} upgrade={(!isBeta && !creditStatus?.canRun) ? goPricing : null} />
                                  </>
              ) : activeReport === "opendoor" ? (
                <>
{(hasFiles || parsedData["Invitations"]?.length > 0) ? <OpenDoorReport invitations={parsedData["Invitations"] || []} onNext={(id) => setActiveReport(id)} /> : (
                    <div style={{ textAlign: "center", padding: "48px 32px", color: MUTED, fontSize: 14 }}>No invitations loaded yet — upload your LinkedIn data to see The Open Door.</div>
                  )}
                                  </>
              ) : activeReport !== "gold" && (
                <>
                  {generating === activeReport ? (
                    <div style={{ textAlign: "center", padding: "60px 32px" }}>
                      <div style={{ width: 36, height: 36, border: `3px solid ${BORDER}`, borderTop: `3px solid ${BLUE_BRIGHT}`, borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 16px" }} />
                      <div style={{ color: MUTED, fontSize: 14 }}>
    {retryMessage || goldPrep || "Mining your data for gold..."}
</div>
                    </div>
                  ) : reports[activeReport] ? (
                    <>
                      <IntroBlock reportId={activeReport} />
                                            <>
                        {activeReport === "field" && fieldIsStale && (
                          <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
                            <button onClick={() => runReport("field")} disabled={!!generating} style={{ padding: "9px 18px", background: "transparent", border: `1px solid ${BLUE_BRIGHT}`, color: BLUE_BRIGHT, borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: generating ? "not-allowed" : "pointer" }}>Refresh with your latest data</button>
                          </div>
                        )}
                        <TabbedReport key={activeReport} text={reports[activeReport]} reportId={activeReport} onNext={(id) => setActiveReport(id)} />
                        {activeReport === "field" && !isBeta && !creditStatus?.canRun && (
                          <div className="no-print" style={{ background: DARK_CARD, border: "1px solid #b8892a", borderRadius: 20, padding: "32px 36px", marginTop: 28, display: "flex", flexDirection: "column", gap: 18 }}>
                            <span style={{ fontSize: 13, color: "#f2c14e", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>Your next step</span>
                            <h2 style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: 24, lineHeight: 1.35, fontWeight: 700, color: WHITE }}>You've seen who's in your network. Next: who to talk to first.</h2>
                            {icpClient.trim() && (
                              <div style={{ background: DARK, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "12px 16px", display: "flex", flexDirection: "column", gap: 4 }}>
                                <span style={{ fontSize: 12, color: MUTED, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>Who you want to reach</span>
                                <span style={{ fontSize: 15, lineHeight: 1.55, color: WHITE }}>“{icpClient.trim()}”</span>
                              </div>
                            )}
                            {icpProblem.trim() && (
                              <div style={{ background: DARK, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "12px 16px", display: "flex", flexDirection: "column", gap: 4 }}>
                                <span style={{ fontSize: 12, color: MUTED, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>The problem you solve</span>
                                <span style={{ fontSize: 15, lineHeight: 1.55, color: WHITE }}>“{icpProblem.trim()}”</span>
                              </div>
                            )}
                            <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.65, color: MUTED }}>{(icpClient.trim() || icpProblem.trim()) ? "That's what you told Nugget. " : ""}The Warm List goes through your connections and ranks them by fit and by how long it's been since you spoke, so you know exactly who to message first.</p>
                            <button style={{ ...primaryBtn, width: "100%" }} onClick={goPricing}>Compare the options →</button>
                            <button style={{ width: "100%", padding: "10px 16px", background: "transparent", border: `1px solid ${BORDER}`, color: MUTED, borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" }} onClick={() => { setActiveReport("opendoor"); window.scrollTo({ top: 0 }); }}>Back to my free reports</button>
                          </div>
                        )}
                      </>
                    </>
                                    ) : (!activeReportMeta?.free && !isBeta && !creditStatus?.canRun && !doneEarlier(activeReport)) ? (
                    <div style={{ textAlign: "center", padding: "48px 32px" }}>
                      <p style={{ fontSize: 15.5, color: MUTED, lineHeight: 1.7, maxWidth: 440, margin: "0 auto 28px" }}>{activeReportMeta?.description}</p>
                      <button style={{ padding: "12px 32px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "Georgia, serif" }} onClick={goPricing}>See pricing and unlock →</button>
                    </div>
                  ) : (activeReport === "warm" && hasFiles && !parsedData["Messages"]?.length) ? (
                    <NeedFilePanel onAdd={goAddFiles} title="The Warm List reads your LinkedIn messages, and Nugget couldn't find them in this file." body="Check you uploaded the zip LinkedIn sent you (no need to unzip it), then add it again. Your other reports aren't affected." />
                  ) : (connCount === 0 || !hasFiles) ? (
                    <NeedFilePanel verb={doneEarlier(activeReport) ? "see" : "write"} onAdd={goAddFiles} />
                  ) : doneEarlier(activeReport) ? (
                    <div style={{ textAlign: "center", padding: "60px 32px" }}>
                      <div style={{ width: 36, height: 36, border: `3px solid ${BORDER}`, borderTop: `3px solid ${BLUE_BRIGHT}`, borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 16px" }} />
                      <div style={{ color: MUTED, fontSize: 14 }}>Getting your {activeReportMeta?.name} ready…{generating ? ` (waiting for ${REPORTS.find(r => r.id === generating)?.name || "another report"} to finish)` : ""}</div>
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: "60px 32px" }}>
                      <div style={{ fontSize: 38, marginBottom: 14 }}>📊</div>
                      <div style={{ color: MUTED, fontSize: 14, marginBottom: 20 }}>This report hasn't been generated yet.</div>
                      <button style={{ padding: "10px 24px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, color: WHITE, border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: generating ? "not-allowed" : "pointer" }} onClick={() => runReport(activeReport)} disabled={!!generating}>
                        Generate {activeReportMeta?.name}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </main>

            {/* ── Status card: returning users, once per visit (reopened from the header pill) ── */}
      {showStatusCard && creditStatus && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2,8,18,0.97)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 24 }}>
          <div style={{ background: `linear-gradient(160deg, #0f2040 0%, #0a1628 100%)`, border: `1px solid ${BLUE_BRIGHT}66`, borderRadius: 20, padding: "44px 48px", maxWidth: 520, width: "100%", boxShadow: `0 0 80px rgba(65,161,232,0.15), 0 24px 60px rgba(0,0,0,0.8)`, animation: "fadeIn 0.2s ease-out" }}>
            <h2 style={{ fontSize: 22, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, textAlign: "center", marginBottom: 24, lineHeight: 1.4 }}>
              Welcome back{emailName.trim() ? `, ${emailName.trim().split(" ")[0]}` : ""}.
            </h2>
            {creditStatus.canRun ? (
              <>
                {runInProgress ? (
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontSize: 15, color: WHITE, fontWeight: 700, marginBottom: 8 }}>Your current run: {runDone.length} of {runRequired.length} reports done</div>
                    <div style={{ fontSize: 14, color: "#C9A84C", lineHeight: 1.8 }}>
                      {runDone.map(t => <div key={t}>✓ {RUN_REPORT_NAMES[t]}</div>)}
                    </div>
                    {runStillToGo.length > 0 && (
                      <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.7, marginTop: 8 }}>Still to go, at no extra charge: {runStillToGo.map(t => RUN_REPORT_NAMES[t]).join(", ")}.</div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 15, color: WHITE, fontWeight: 700, marginBottom: 18 }}>You're ready to start a new run.</div>
                )}
                <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.7, marginBottom: 6 }}>
                  {runInProgress
                    ? (runsLeft === 0 ? "This is your last run (credit)." : `After this run: ${runsLabel(runsLeft)} (credits) left.`)
                    : `You have ${runsLabel(runsLeft)} (credits) left. Each run includes ${runRequired.length} reports.`}
                </div>
                <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.7, marginBottom: 28 }}>
                  Use {runInProgress ? "this run" : (runsLeft === 1 ? "it" : "them")} by <strong style={{ color: WHITE }}>{useBy}</strong>.
                </div>
                <button style={{ ...primaryBtn, width: "100%" }} onClick={closeStatusCard}>{statusCardPending ? "Continue →" : "Got it"}</button>
              </>
            ) : (
              <>
                <div style={{ fontSize: 15, color: WHITE, fontWeight: 700, marginBottom: 8 }}>You've used all your runs (credits).</div>
                <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.7, marginBottom: 28 }}>Top up any time to start a new one.</div>
                <button style={{ ...primaryBtn, width: "100%", marginBottom: 10 }} onClick={() => { setShowStatusCard(false); setStatusCardPending(null); goPricing(); }}>See pricing →</button>
                <button style={{ width: "100%", padding: "10px 16px", background: "transparent", border: `1px solid ${BORDER}`, color: MUTED, borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }} onClick={closeStatusCard}>Not now</button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── ICP Capture modal ── */}
      {showICPModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2,8,18,0.97)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 24 }}>
                    <div style={{ background: `linear-gradient(160deg, #0f2040 0%, #0a1628 100%)`, border: `1px solid ${BLUE_BRIGHT}66`, borderRadius: 20, padding: "50px 56px", maxWidth: 580, width: "100%", boxShadow: `0 0 80px rgba(65,161,232,0.15), 0 24px 60px rgba(0,0,0,0.8)`, animation: "fadeIn 0.2s ease-out" }}>
            <h2 style={{ fontSize: 22, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, textAlign: "center", marginBottom: 14, lineHeight: 1.4 }}>One quick thing before I mine your <span style={{ whiteSpace: "nowrap" }}>data.</span></h2>
            <p style={{ fontSize: 15, color: WHITE, textAlign: "center", marginBottom: 36, lineHeight: 1.6 }}>Tell us who you actually sell to — it sharpens every report that follows.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 30, marginBottom: 34 }}>
              <div>
                <label style={{ fontSize: 12.5, color: MUTED, display: "block", marginBottom: 8, letterSpacing: "0.06em", textTransform: "uppercase" }}>Who's your Ideal Client?</label>
                <textarea
                  placeholder="e.g. Series A SaaS founders with 10-50 employees"
                  value={icpClient}
                  onChange={e => setICPClient(e.target.value)}
                  maxLength={300}
                  rows={2}
                                    style={{ width: "100%", padding: "13px 16px", background: "#0a1628", border: `1px solid ${BLUE_BRIGHT}44`, borderRadius: 8, color: WHITE, fontSize: 15, fontFamily: "inherit", resize: "vertical" }}
                />
                                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 8 }}>A sentence or two is plenty — specific beats exhaustive.</div>
              </div>
              <div>
                <label style={{ fontSize: 12.5, color: MUTED, display: "block", marginBottom: 8, letterSpacing: "0.06em", textTransform: "uppercase" }}>What problem do you solve for them?</label>
                <textarea
                  placeholder="e.g. They're scaling fast and their finance function hasn't caught up"
                  value={icpProblem}
                  onChange={e => setICPProblem(e.target.value)}
                  maxLength={300}
                  rows={2}
                                    style={{ width: "100%", padding: "13px 16px", background: "#0a1628", border: `1px solid ${BLUE_BRIGHT}44`, borderRadius: 8, color: WHITE, fontSize: 15, fontFamily: "inherit", resize: "vertical" }}
                />
                                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 8 }}>A sentence or two is plenty — specific beats exhaustive.</div>
              </div>
            </div>
 <button onClick={submitICP} disabled={!icpClient.trim() || !icpProblem.trim()} style={{ width: "100%", padding: "15px 24px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", borderRadius: 10, color: WHITE, fontSize: 15, fontWeight: 700, whiteSpace: "nowrap", cursor: (!icpClient.trim() || !icpProblem.trim()) ? "not-allowed" : "pointer", fontFamily: "Georgia, serif", marginBottom: 20, opacity: (!icpClient.trim() || !icpProblem.trim()) ? 0.5 : 1 }}>
              Mine My Reports →
            </button>
            <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 22 }}>
              <p style={{ fontSize: 13, color: WHITE, textAlign: "center", lineHeight: 1.6 }}>
                One more thing: Nugget reads your LinkedIn <strong style={{ color: WHITE }}>Connections</strong> — not your Followers. Those are two different numbers on LinkedIn, and Connections is the one that matters here.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Email capture modal ── */}
      {showEmailModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2,8,18,0.97)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 24 }}>
                    <div style={{ background: `linear-gradient(160deg, #0f2040 0%, #0a1628 100%)`, border: `1px solid ${BLUE_BRIGHT}66`, borderRadius: 22, padding: "52px 56px", maxWidth: 520, width: "100%", boxShadow: `0 0 80px rgba(65,161,232,0.15), 0 24px 60px rgba(0,0,0,0.8)`, animation: "fadeIn 0.2s ease-out" }}>
                    <h2 style={{ fontSize: 25, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, textAlign: "center", marginBottom: 14, lineHeight: 1.35 }}>Welcome to Nugget!</h2>
                        <p style={{ fontSize: 15.5, color: WHITE, textAlign: "center", marginBottom: 36, lineHeight: 1.7 }}>Enter your name and email to unlock your free reports below. They'll be saved in this browser, never on our servers.</p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 20, marginBottom: 30 }}>
              <div>
                                <label style={{ fontSize: 12.5, color: MUTED, display: "block", marginBottom: 8, letterSpacing: "0.06em", textTransform: "uppercase" }}>First Name</label>
                <input type="text" placeholder="Your first name" value={emailName} onChange={e => setEmailName(e.target.value)} style={{ width: "100%", padding: "12px 16px", background: "#0a1628", border: `1px solid ${BLUE_BRIGHT}44`, borderRadius: 8, color: WHITE, fontSize: 15 }} />
              </div>
              <div>
                                    <label style={{ fontSize: 12.5, color: MUTED, display: "block", marginBottom: 8, letterSpacing: "0.06em", textTransform: "uppercase" }}>Email Address</label>
                      <input type="email" placeholder="your@email.com" value={emailAddress} onChange={e => setEmailAddress(e.target.value)} onKeyDown={e => e.key === "Enter" && submitEmail()} style={{ width: "100%", padding: "12px 16px", background: "#0a1628", border: `1px solid ${BLUE_BRIGHT}44`, borderRadius: 8, color: WHITE, fontSize: 15 }} />
                  </div>
                  <div>
                                    <label style={{ fontSize: 12.5, color: MUTED, display: "block", marginBottom: 8, letterSpacing: "0.06em", textTransform: "uppercase" }}>Promo Code (optional)</label>
                                            <input type="text" placeholder="Have a code?" value={promoCode} onChange={e => setPromoCode(e.target.value)} onKeyDown={e => e.key === "Enter" && submitEmail()} style={{ width: "100%", padding: "12px 16px", background: "#0a1628", border: `1px solid ${BLUE_BRIGHT}44`, borderRadius: 8, color: WHITE, fontSize: 15 }} />
                  </div>
                </div>
                        <button onClick={submitEmail} disabled={emailSubmitting || !emailName.trim() || !emailAddress.trim()} style={{ width: "100%", padding: "16px 24px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", borderRadius: 10, color: WHITE, fontSize: 16, fontWeight: 700, cursor: emailSubmitting ? "not-allowed" : "pointer", fontFamily: "Georgia, serif", marginBottom: 16, opacity: emailSubmitting ? 0.6 : 1 }}>
              {emailSubmitting ? "Getting your Nuggets ready..." : "Get My Reports →"}
            </button>
                                                <p style={{ fontSize: 12.5, color: MUTED, textAlign: "center", lineHeight: 1.5 }}>No spam. No sharing. Just the occasional Nugget update.</p>
          </div>
        </div>
      )}

            {/* ── Clear my saved reports: in-app confirmation (Step C1) ── */}
      {showClearConfirm && (
        <div className="no-print" style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2,8,18,0.97)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 24 }}>
          <div style={{ background: `linear-gradient(160deg, #0f2040 0%, #0a1628 100%)`, border: `1px solid ${BLUE_BRIGHT}66`, borderRadius: 20, padding: "40px 44px", maxWidth: 460, width: "100%", boxShadow: `0 0 80px rgba(65,161,232,0.15), 0 24px 60px rgba(0,0,0,0.8)`, animation: "fadeIn 0.2s ease-out", textAlign: "center" }}>
            <h2 style={{ fontSize: 21, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 14, lineHeight: 1.35 }}>Clear your saved reports from this browser?</h2>
            <p style={{ fontSize: 15, color: WHITE, lineHeight: 1.65, marginBottom: 26 }}>This removes your current reports, your past runs and your Field Report from this browser. It doesn't affect your runs or credits. Want a copy first? Save your PDFs before clearing.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={clearSavedReports} style={{ width: "100%", padding: "14px 22px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", borderRadius: 10, color: WHITE, fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}>Clear them</button>
              <button onClick={() => setShowClearConfirm(false)} style={{ width: "100%", padding: "14px 22px", background: "transparent", border: `1px solid ${BORDER}`, borderRadius: 10, color: MUTED, fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Exit-intent save reminder ── */}
      {showExitModal && (
        <div className="no-print" style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(2,8,18,0.97)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 24 }}>
          <div style={{ background: `linear-gradient(160deg, #0f2040 0%, #0a1628 100%)`, border: `1px solid ${BLUE_BRIGHT}66`, borderRadius: 20, padding: "40px 44px", maxWidth: 440, width: "100%", boxShadow: `0 0 80px rgba(65,161,232,0.15), 0 24px 60px rgba(0,0,0,0.8)`, animation: "fadeIn 0.2s ease-out", textAlign: "center" }}>
            <div style={{ width: 46, height: 46, margin: "0 auto 18px", borderRadius: "50%", background: pdfSaveClicked ? "rgba(65,161,232,0.16)" : "rgba(201,168,76,0.14)", border: pdfSaveClicked ? "1px solid rgba(65,161,232,0.5)" : "1px solid rgba(201,168,76,0.4)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, color: pdfSaveClicked ? BLUE_LIGHT : "inherit" }}>{pdfSaveClicked ? "✓" : "↓"}</div>
            <h2 style={{ fontSize: 22, fontFamily: "Georgia, serif", fontWeight: 700, color: WHITE, marginBottom: 10, lineHeight: 1.3 }}>Want to keep a copy of your report?</h2>
            <p style={{ fontSize: 15, color: WHITE, lineHeight: 1.65, marginBottom: 14 }}>Your reports are saved in this browser, never on our servers, so your network's data stays private.</p>
            <p style={{ fontSize: 15, color: WHITE, lineHeight: 1.65, marginBottom: 26 }}>Come back on this browser to pick them up again. For a permanent copy, or to read them on another device, save a PDF.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={() => { printAs(`Nugget - ${activeReportMeta?.name || "Report"} - ${pdfDate()}`); setPdfSaveClicked(true); }} style={{ width: "100%", padding: "14px 22px", background: `linear-gradient(135deg, ${BLUE_MID}, ${BLUE_BRIGHT})`, border: "none", borderRadius: 10, color: WHITE, fontSize: 14.5, fontWeight: 700, cursor: "pointer", opacity: pdfSaveClicked ? 0.6 : 1 }}>↓ Save as PDF</button>
              {pdfSaveClicked && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 13, fontWeight: 700, color: BLUE_LIGHT, padding: "2px 0" }}>✓ Almost there — save your PDF in the window that opened</div>
              )}
              <button onClick={() => { setShowExitModal(false); setPdfSaveClicked(false); }} style={{ width: "100%", padding: "14px 22px", background: "transparent", border: `1px solid ${BORDER}`, borderRadius: 10, color: MUTED, fontSize: 14.5, fontWeight: 700, cursor: "pointer" }}>Back to my report →</button>
            </div>
          </div>
        </div>
      )}

      <footer style={{ borderTop: `1px solid ${BORDER}`, background: DARK_CARD, padding: "20px 40px", textAlign: "center", marginTop: 40 }}>
  <p style={{ fontSize: 12, color: MUTED, margin: 0 }}>
    © 2026 Nugget™ &nbsp;·&nbsp;
    <a href="/privacy.html" style={{ color: BLUE_BRIGHT, textDecoration: "none" }}>Privacy Policy</a> &nbsp;·&nbsp;
<a href="/terms.html" style={{ color: BLUE_BRIGHT, textDecoration: "none" }}>Terms of Service</a> &nbsp;·&nbsp;
<a href="mailto:hello@annaludwinowski.com" style={{ color: BLUE_BRIGHT, textDecoration: "none" }}>hello@annaludwinowski.com</a>
  </p>
</footer>
    </div>
      
  );
}
