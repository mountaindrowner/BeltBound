# Master Game Narrative & Dialogue Writing Bible — Version 4.0

**November 30, 2026 | Complete V3 archive plus new Part V**

Version 4 preserves the complete Version 3 text below without alteration and appends a new research-informed AI writing and creative design ruleset. For new production, apply the Part V quick-start and relevant quality gates together with Parts I–IV; explicit owner decisions remain authoritative. The original V3 version label is retained inside the preserved text.

## Navigation

- Parts I–IV: literary craft, game dialogue, Claude Code production, science fiction and eccentric characters (complete V3).
- Part V: AI-writing failure modes, 60 additional rules, creative design, practical prompts, lint, regression tests and new research trail.

---

# Master Game Narrative & Dialogue Writing Bible

**A research-informed, implementation-ready writing doctrine for Claude Code**  
Version 3.0 | November 28, 2026 | For original games, RPGs, mobile adventures, interactive fiction, and expansive fictional universes

## Start here: operating instructions

This is a reusable reference for creating stories that players want to experience, not merely scripts that read well outside the game. It combines literary craft, narrative design, developer research, player feedback, dialogue implementation, and editorial quality control. The complete prior Game Dialogue Design Bible is incorporated as Part II, retaining its numbered research trail, case studies, examples, and technical guidance. Part I extends it into story architecture, prose, worldbuilding, and Claude-specific writing practice. Part III supplies an integrated execution workflow and release gates.

**Core objective:** Write memorable stories with a lean mandatory path and rich optional depth. Make the player want to talk, explore, discover, decide, and continue. Never make them read simply because the writer wants to explain something.

**Authority:** The user's approved design, canon, and explicit creative decisions take precedence over this generic doctrine. Treat numerical budgets as starting points; adapt to the genre, audience, platform, actual UI, and playtests. Do not invent established lore or report testing that did not occur. When a rule conflicts with the scene's purpose, favor the player's experience and document consequential exceptions. Do not imitate an author's distinctive prose; extract transferable techniques and develop an original house voice.

Part IV adds science-fiction game writing, eccentric character design, species and culture development, humor, and ensemble chemistry.

### How to navigate this document

- **Part I — Narrative and literary foundations:** Orwell, Sanderson, other authors, causal plotting, character arcs, worldbuilding, prose, and AI-specific failures.
- **Part II — Game dialogue design bible:** 19 game studies, developer and Reddit research, 40 dialogue rules, budgets, branching, reactive systems, interface and testing.
- **Part III — Claude Code implementation:** repository integration, canon and state, scene packets, story and dialogue review, playtest gates, and a paste-ready instruction.

- **Part IV — Science fiction and eccentric characters:** 11 game studies, 24 source references, species design, humor, ensemble banter and playable encounters.

## Part I — Story architecture and the craft of writing

### I.1. Literary principles translated into game design

The following are paraphrased craft principles and original applications, not verbatim rules or claims that authors endorsed a particular game implementation. Literary works and links are listed in I.10.

#### George Orwell — six rules for clear language (1946)

| Rule, paraphrased | Game application |
|---|---|
| 1. Avoid stock figures of speech. | Replace interchangeable fantasy metaphors with details drawn from this world and speaker. |
| 2. Prefer a shorter word when it communicates equally well. | Make quest objectives and dialogue options immediately understandable. |
| 3. Cut words that add nothing. | Remove repeated briefings, recap chains, unnecessary greetings and redundant emotional explanations. |
| 4. Favor active constructions when appropriate. | State who did what; use passive language when the agent is unknown or deliberately concealed. |
| 5. Avoid unnecessary foreign words, technical vocabulary and jargon. | Teach unfamiliar terms in context; retain distinctive language where meaningful. |
| 6. Override the preceding rules when following them makes writing worse. | Preserve natural voice, comic timing, poetic language, dialect and dramatic rhythm where justified. |

Orwell wrote about political and general prose, not games. Apply the spirit of clarity rather than imposing a universal style. An alien judge, an anxious teenager and an old poet can all be clear while sounding nothing alike.

#### Brandon Sanderson — narrative promises, progress, payoff

A promise gives the audience a reason to anticipate something. Progress changes their understanding, possibilities or stakes. A payoff fulfills, complicates or deliberately overturns the expectation in an earned way. Establish the genre, central tensions, emotional tone and kind of play early. Track promise IDs across acts, quests, characters and discoveries.

| Scale | Promise | Progress | Payoff |
|---|---|---|---|
| Encounter | A sealed room hides a sound. | Player finds a route and an unusual power source. | Discovers a stranded maintenance robot. |
| Quest | A settlement's water is vanishing. | Investigation reveals diverted pipes and disputed ownership. | Player decides what happens to the supply. |
| Companion arc | A pilot refuses rescue jobs. | Conflicting stories reveal what the pilot lost. | A rescue tests whether their behavior has changed. |
| Campaign | A lost civilization may not have vanished naturally. | Artifacts and factions challenge official history. | Discover the truth and face its consequences in play. |

Do not treat all promises as puzzles. Genre expectations, relationship trajectories and emotional questions also need development. A mystery can be deferred, but regularly provide genuine developments rather than repeated reminders that it exists. Payoffs may be bittersweet or tragic; fulfillment is not synonymous with a happy ending.

**Character dimensions:** proactivity (takes action), relatability (recognizable motives or experience), and capability (can accomplish things). Vary these by person and situation rather than maximizing every dimension. A fearful but highly competent mechanic is different from a brave novice. Characters may be passive at first if the story meaningfully engages that limitation. Sanderson's dialogue exercise: remove names and tags and see whether speakers remain recognizable. Test a character's voice with allies, strangers and enemies.

**Three laws of magic, adapted to fictional systems:** (1) the more a supernatural or technological solution resolves the plot, the more the audience needs to understand its relevant workings; (2) meaningful constraints and costs make powers interesting; (3) explore the implications of existing systems before adding new ones. This is not a requirement that all supernatural phenomena be fully explained. In a game, distinguish unknown lore from mechanics that the player needs to understand to make a fair decision.

**Prose:** use well-selected details, mix setting with action and viewpoint, and revise after drafting. Do not stop play to describe what the player can already see. Distinguish prose for a lore book from a combat subtitle or dialogue bubble.

#### Other influential writers and storytellers

| Writer / work | Transferable craft | Game-specific use |
|---|---|---|
| Ernest Hemingway, iceberg theory | Underlying knowledge can be implied rather than stated. | A companion refuses to enter a particular room; reveal the reason through later play rather than an instant biography. |
| Kurt Vonnegut, *Bagombo Snuff Box* | Respect attention, make people want things, put them under pressure, make each passage do work. | An NPC has a desire independent of the quest; a scene creates character or action, not simply word count. |
| Stephen King, *On Writing* | Precise, familiar language and strong verbs; restraint with unnecessary modifiers. | Replace melodramatic descriptions with meaningful actions and readable text. |
| Elmore Leonard, *10 Rules of Writing* | Keep authorial ornament and intrusive attribution under control. | Don't turn dialogue into a showcase for the writer; let the speaker, sprite and situation carry the line. |
| Ursula K. Le Guin, *Steering the Craft* | Sound, rhythm, perspective, grammar and sentence form are artistic tools. | Adjust cadence by speaker, mood, context and medium. Concision is not monotonous brevity. |
| Anton Chekhov, letters on writing | Selected concrete details can evoke an entire situation. | The school bell still rings in a town without children; one interactive detail can suggest a lost history. |
| J.R.R. Tolkien, *On Fairy-Stories* | A believable secondary world and meaningful reversal; internal coherence. | History affects customs, place names, institutions and present-day conflicts; hope can be earned through play. |
| Trey Parker and Matt Stone, storytelling teaching | Connect beats by consequence or complication, not only chronological sequence. | A quest outcome triggers another problem; factions react to changes instead of waiting for the next cutscene. |

Vonnegut's eight short-fiction guidelines, paraphrased: respect the audience's time; give them someone to care about; give every character a want; make each sentence reveal character or move the action; begin close to important developments; put characters under revealing pressure; write for a particular audience; provide enough information to understand the story. These are craft heuristics. His advice about providing information does not prohibit mysteries with fair clues or optional lore in games.

### I.2. Build a story the player can actually play

Before writing dialogue, define the central experience and the relationship between the protagonist's desire and the player's motivation. A fixed protagonist can have an authored personality; a customizable protagonist needs choices that permit a coherent range of intentions. Neither requires unlimited branching.

| Design layer | Required output |
|---|---|
| Premise | A concise statement of the world, protagonist, central pressure and distinctive activity. |
| Player fantasy | What the player repeatedly gets to do, become or discover. |
| Dramatic question | The uncertainty that creates a reason to continue. |
| Stakes | What may be lost, gained or transformed; why the player should care. |
| Opposition | People, institutions, environment and self-imposed limitations with credible incentives. |
| Theme | A question explored through competing choices and consequences, not a predetermined lecture. |
| Ending | A target outcome or range of outcomes that addresses core promises without closing every possible thread. |

**Causality test:** For every significant beat, write what caused it, what choice or discovery changes it, and what follows. If the answer is only that it happens next, consider merging, moving or removing it. Quiet texture, humor and atmosphere can be legitimate purposes without a plot twist. The rule applies to major structural beats, not every breath a character takes.

**Macro-pacing:** Alternate pressure, discovery, action, recovery, and anticipation. Do not sustain maximum intensity throughout. Plan onboarding so the player gets a meaningful interaction quickly; introduce exposition at moments when it helps a decision. Reserve longer mandatory scenes for turns the player has reason to care about. Avoid forcing the same emotional beat after a failed encounter or reload.

**Quest story pattern:** hook → clear playable objective → complication or discovery → meaningful response → changed state → aftermath. Not every small quest needs a twist, branching ending or tragedy. Some are delightful simply because of the person, place or mechanic encountered. The objective and the story should reinforce each other: don't promise an investigation then deliver unrelated fetch tasks without explanation.

### I.3. Characters who exist beyond the script

Create an internal profile for each recurring character: concrete want, long-term goal, fear, values, blind spot, skill, limitation, social position, formative experiences, relationship dynamics, and characteristic behavior under pressure. Add who knows what, what they refuse to discuss, and what changes as events occur. A merchant can be brief: wants to retire, distrusts officials, remembers repeat customers. Do not develop exhaustive biographies for disposable barks unless production warrants it.

- Character arcs are changes in choices and behavior, not a series of speeches about growth. Track initial behavior, pressure, failed strategy, consequential decision and later evidence of change (or refusal to change).
- Let disagreement persist. People do not always answer directly, process their feelings accurately, apologize immediately or share the writer's values.
- Antagonists require plausible goals, resources, limits and incentives. They need not be sympathetic; they should not become incompetent solely to accommodate the plot.
- Relationships evolve unevenly. Track public vs. private behavior, trust, rivalry, loyalty, obligations and what has not yet been said.
- A player's freedom should be honest. Offer choices the game can support; make the spoken line consistent with the option's advertised intent. Do not force arbitrary stupidity in a cutscene to preserve the plot.

### I.4. Worldbuilding that creates play

Build a historical foundation, then derive present-day consequences. For each major event, track date or era, causes, participants, effects, surviving evidence, competing interpretations and relevance to current play. Keep objective canon separate from what characters believe. Cultures develop internally diverse customs from material conditions, geography, religion, language, trade, migration, and past conflicts. Avoid making a species or nation a single personality.

Use the rule of depth before breadth: a single water-scarcity technology might influence transportation, food, power, war, class, architecture, slang and local law. That is more useful than twenty technologies with no consequences. Build lore into physical evidence, prices, enemy design, customs, route access, quest obstacles, and player tools. Optional codices should reward curiosity; mandatory conversation should communicate what a player needs to act.

**History template:** event ID; dates (or uncertain range); cause; actors and interests; immediate outcome; later consequences; evidence; witnesses; interpretations; current gameplay hooks; canon status. Track false accounts explicitly. Avoid a timeline that consists only of famous wars and rulers: labor, family, invention, trade, belief, disease and everyday life make history feel lived-in.

### I.5. Prose standards for different game surfaces

| Surface | Writing priority |
|---|---|
| Quest tracker / tutorial | Clear verb, target, location or condition; avoid flavor that obscures instructions. |
| Dialogue option | Honest intent; distinguish approaches; preview irreversible consequences when appropriate. |
| NPC bubble | Voice and a focused beat; one natural unit of information. |
| Combat bark | Immediately intelligible in peripheral attention; short, varied and state-valid. |
| Cinematic | Performance, subtext, visual actions, meaningful turns and silence. |
| Lore entry | Optional contextual richness; structured readability and viewpoint awareness. |
| Item descriptions | Distinguish mechanical facts from flavor; avoid repeating UI stats in prose unless useful. |
| Narrated interactive fiction | Literary voice and sensory specificity with readable chunks and meaningful action. |

Avoid prose written to impress rather than communicate. Prefer the specific image, action or word. Allow expressive language when the surface and scene support it. Use sentence rhythm deliberately; short lines can become as monotonous as long ones. Show where the reader can infer; tell where compression, orientation or a character's voice benefits. Do not describe facial expressions or camera actions that are already visible unless the delivery medium requires it.

### I.6. AI writing anti-patterns and repairs

These patterns are diagnostic flags, not absolute forbidden phrases. A deliberate use can be effective. Review frequency, context and function; avoid replacing one repetitive construction with another.

| Pattern | Repair |
|---|---|
| Repeated 'not X, but Y' constructions | Use direct claims, actions, or varied syntax. |
| Vague emotional shifts or mixed feelings | Show a changed decision, gesture, silence, wording or behavior. |
| Stock weight, tapestry, testament, hanging silence metaphors | Use a fresh detail grounded in character or environment. |
| Characters paraphrase one another | Assign new information, conflicting motive or remove the response. |
| Every speaker sounds therapeutically articulate | Let vocabulary, education, culture, relationship and discomfort shape speech. |
| Instant agreement and conflict resolution | Maintain plausible friction; allow incomplete apologies and unresolved tensions. |
| Generic moral summary after a scene | Let the player experience the consequences; remove redundant interpretation. |
| Forced dramatic last sentence | End on the relevant action, observation, decision, or quiet beat. |
| Excessive em dashes, fragments or triple lists | Vary syntax and punctuation; retain when appropriate to voice. |
| Constant jokes or quirky dialogue | Contrast comic, literal, solemn, warm and awkward speakers. |
| Exposition through people explaining shared knowledge | Introduce outsiders, conflicting perspectives, physical evidence or optional questions. |
| Repeated invented names and jargon | Teach terms through use; reintroduce only when necessary for orientation. |
| Arbitrary twists or sudden new powers | Plant usable evidence and test causality; retain meaningful limits. |
| Every interaction ends in a new question or quest | Permit natural closure, optional flavor and silence. |

**Original example — trust the player:** Instead of 'He was filled with grief over his missing wife,' show the NPC setting two plates, then returning one to the cupboard. In-game, the player might notice the second place setting; only a voluntary conversation reveals more. Do not always convert subtle details into an explicit quest marker.

**Original example — causal plot:** A convoy misses its delivery because a bridge was sabotaged. Therefore the town rations fuel. But a faction controls an alternate crossing. The player investigates, negotiates or finds another route, changing the town's access and faction relationships. The story advances through the player's activity, not a narrated recap of everything happening elsewhere.

### I.7. Integrated 40-principle narrative doctrine

These are synthesized production rules, independent of the 40 game-dialogue rules in Part II.

1. Clarity before cleverness.
2. Precision before ornamental vocabulary.
3. Remove redundant meaning.
4. Prefer evocative specifics to generic abstractions.
5. Vary rhythm according to dramatic purpose.
6. Avoid accidental clichés.
7. Ground imagery in speaker and setting.
8. Trust the audience to infer.
9. Establish meaningful promises.
10. Provide tangible progress.
11. Deliver earned payoffs.
12. Build major beats through causality.
13. Establish tools, abilities and facts before they conveniently solve conflicts.
14. Sustain meaningful uncertainty.
15. Let significant victories have credible costs or consequences.
16. Make surprises coherent in hindsight.
17. Give important characters independent desires.
18. Let characters make consequential decisions.
19. Give characters meaningful limits.
20. Permit contradictory human qualities.
21. Reveal character through pressure and action.
22. Establish distinctive voices and perceptions.
23. Let relationships change unevenly.
24. Permit failure, dishonesty, mistakes and unresolved disagreement.
25. Treat conversation as interaction between distinct intentions.
26. Characters need not mean exactly what they say.
27. Use silence and nonverbal behavior purposefully.
28. Avoid exposition that no speaker would naturally deliver.
29. Do not reduce people to mouthpieces for themes.
30. Test voices without speaker labels.
31. Give historical events present consequences.
32. Derive cultural details from lived circumstances; allow variation.
33. Keep fictional systems coherent.
34. Explore existing ideas before multiplying them.
35. Let the world have life beyond the protagonist.
36. Make lore available at relevant moments and through voluntary discovery.
37. Explore themes through action and competing values.
38. Earn emotion rather than announcing it.
39. Distinguish complexity and length from depth.
40. Break a guideline when a considered artistic or gameplay benefit warrants it.

### I.8. What Claude fiction users report and how to use it

Community reports are anecdotal and model/version dependent. They do not prove a prompt works universally. Recurring themes in the linked discussions include overexplaining subtext, default prose habits, voice drift, and difficulty preserving long-range consistency. Other users report strong subtext with sufficiently targeted examples and context. Treat this variation as a reason to test rather than a contradiction to ignore.

Practical workflow: (1) build an authoritative story bible, (2) retrieve only relevant entries, (3) include a few approved original examples of desired dialogue and narrative voice, (4) specify POV, current scene and unresolved conflict, (5) generate a small coherent segment, (6) perform separate structural, continuity and line edits, (7) review with a human and incorporate into canon only after approval. Avoid repeated global rewrites that erode established voices. A report of a 301,000-word Claude-assisted novel is a user account, not a validated benchmark or recommended production target.

### I.9. Additional study library

Robert McKee, *Story* (dramatic structure); John Truby, *The Anatomy of Story* (character and plot design); John Gardner, *The Art of Fiction* (immersion and craft); Francine Prose, *Reading Like a Writer* (close reading and sentence craft). These are further reading, not works independently analyzed in depth for this guide.

### I.10. Literary and AI research trail

Primary or author-hosted references where available:

- [George Orwell, Politics and the English Language](https://www.orwellfoundation.com/the-orwell-foundation/orwell/essays-and-other-works/politics-and-the-english-language/).
- [Brandon Sanderson, university writing lectures and advice](https://www.brandonsanderson.com/pages/writing-advice); [Plot Part 1: promises, progress, payoff](https://www.youtube.com/watch?v=jrIogch5DBU); [dialogue exercise](https://faq.brandonsanderson.com/knowledge-base/do-you-have-advice-about-dialogue/); [general advice](https://faq.brandonsanderson.com/knowledge-base/general-advice-for-new-writers/); [laws of magic](https://faq.brandonsanderson.com/knowledge-base/what-are-sandersons-laws-of-magic/).
- Kurt Vonnegut, *Bagombo Snuff Box* (1999), introduction; [Gotham Writers Workshop summary](https://www.writingclasses.com/toolbox/tips-masters/kurt-vonnegut-8-basics-of-creative-writing).
- Ernest Hemingway, *Death in the Afternoon* (1932), chapter 16; *The Art of Fiction No. 21*, The Paris Review (1958).
- Stephen King, *On Writing: A Memoir of the Craft* (2000).
- Elmore Leonard, *Elmore Leonard's 10 Rules of Writing* (2007; based on his 2001 essay).
- Ursula K. Le Guin, *Steering the Craft* (1998; revised edition 2015).
- Anton Chekhov, correspondence on writing, including letter to Alexander Chekhov (May 10, 1886).
- J.R.R. Tolkien, *On Fairy-Stories* (1947 publication, expanded 1964).
- Trey Parker and Matt Stone, NYU storytelling class filmed for MTV (2011), discussion of causal beats.

Community reports (specific examples, not a representative survey):

- [r/ClaudeAI: long-form fiction workflow and story bible](https://www.reddit.com/r/ClaudeAI/comments/1rb65g7/i_used_claude_to_write_a_301000word_novel_heres/).
- [r/WritingWithAI: persistent prose habits and voice/context tips](https://www.reddit.com/r/WritingWithAI/comments/1sj22n9/has_anyone_managed_to_get_claude_to_actually/).
- [r/ClaudeAI: overexplaining subtext and technical prose](https://www.reddit.com/r/ClaudeAI/comments/1rwlqvq/how_do_you_guys_force_claude_to_write_good/).
- [r/ClaudeAI: using Claude to rewrite and develop dialogue](https://www.reddit.com/r/ClaudeAI/comments/1mgehku/ways_i_use_claude_for_fiction_rewriting_content/).

The linked Orwell, Sanderson, Vonnegut summary and Reddit sources were checked during consolidation. Other book and lecture references are carried forward from the earlier literary overview, not a claim that the complete books or recordings were reread. Part II retains the earlier research's separate source notes and limitations.


---

## Part II — Game Dialogue Design Bible

**Research-backed craft and implementation standards for Claude Code**  
Version 1.0 | November 2026 | Genre-neutral foundation, tuned for mobile and retro-style RPGs

### 0. Authority and scope

Use this part together with Parts I and III, not as a replacement for canon or the game design document. Its purpose is to make dialogue compelling to read, satisfying to interact with, economical to produce, and appropriately paced for the game. It applies to main quests, companion scenes, ambient NPCs, shops, tutorials, branching conversations, optional lore and combat barks.

The developer research and player discussions are linked in the reference appendix. Game comparisons are design interpretations, not claims that every developer explicitly endorsed these rules. Numeric budgets and scoring thresholds are proposed starting points, not measured industry averages. Reddit posts are qualitative testimony, not representative surveys. All example dialogue is original.

#### Central rule

A line of dialogue must be worth the player's attention **at the moment it appears**. Optimize for dramatic and experiential value per interruption, not minimum word count. Conversation can itself be gameplay, or it can deepen another gameplay activity. Do not impose novel-length exposition on an action loop that has not earned it. Conversely, do not strip an intimate scene of its humanity just to meet a word limit.

### 1. Research synthesis: influential developers

| Source | Finding and transfer to our projects |
|---|---|
| Josh Sawyer, Obsidian (Fallout: New Vegas, Pentiment) [1–3] | Strong individual lines cannot rescue dragging pacing. Let writers and area designers co-design the player experience. Recognize builds, previous decisions and expressive intent in conversations. |
| Justin Keenan, ZA/UM (Disco Elysium) [4–5] | Characters should not exist merely to dispense quests. Strange, personal, apparently non-instrumental conversations can have enormous artistic value. Small callbacks make the world remember a player without requiring a new main plot. |
| Greg Kasavin and Darren Korb, Supergiant (Hades) [6–7] | Character voice and event-aware delivery can make repeated game loops continue the narrative. Their production process integrated writing, recording and implementation, rather than treating dialogue as detached prose. |
| Erik Wolpaw and Marc Laidlaw, Valve (Portal, Half-Life) [8–9] | Story can develop during the player's activity. Writing should grow with playtesting, level design and mechanics, not merely be placed on top of them. |
| David Gaider and BioWare (Dragon Age, Mass Effect) [10–12] | Avoid explanation for its own sake; party banter allows NPCs to express relationships independent of the player. Design meaningful approaches to dialogue rather than a single obvious alignment response. |
| Adam Smith, Chrystal Ding and Swen Vincke, Larian (Baldur's Gate 3) [13–15] | Support unconventional player actions and test the dialogue in the actual game. Cinematic presentation changes how prose reads. Reward exploration of unusual conversation paths; respect skipping. |
| Jon Ingold and Meg Jayanth, inkle (80 Days, Heaven's Vault) [16–19] | Write to the shape of the interface. Make conversation choices develop subtext, break up exposition, and advance investigation. Text can itself carry the risk and momentum of play. |
| Paweł Sasko and Sarah Grummer, CD Projekt Red (The Witcher 3, Cyberpunk 2077) [20–21] | Design quests for brevity, emotion, consequences, novelty and gameplay, and use multiple presentation channels to create contrasting emotions. |
| Neil Druckmann, Naughty Dog (The Last of Us) [22–23] | Use mechanics, performance and dialogue together to create attachment. Write dynamic connective dialogue around actual level beats so it fits play. |
| Firewatch dialogue team and Double Fine's Anna Kipnis [24–25] | Dynamic dialogue is a systems problem: interruptions, resumption, overlap, repetition and delivery matter. Firewatch's published GDC session is credited to its presenting team; consult it directly for implementation details. |
| Chrono Trigger's 1995 team interview [26] | Small word changes by Yuji Horii could bring personality to NPC speech. Concision and individuality can coexist. |
| Scott Benson (Night in the Woods) [27] | Text presentation matters; wall-of-text conversations are avoidable. A protagonist can have a strong authored identity rather than becoming whatever the player wants. |
| Game Narrative Toolbox and GDC craft sessions [28–30] | Keep dialogue connected to the game's momentum; shorten lines used during high attention gameplay, and reserve larger passages for suitable moments. |

### 2. Comparative game casebook

The following are deliberately selected references, not a ranked list. Some are direct extensions of the developer sources; the remaining examples are observational design analysis.

| Game | Distinctive technique | Reusable mechanic | Failure mode if copied blindly |
|---|---|---|---|
| Chrono Trigger | Quick narrative beats; distinctive NPCs; travel and action carry the story | One strong NPC observation, then an action beat | Excessive compression can flatten complex relationships |
| Final Fantasy VI | Ensemble characterization and emotional set pieces | Party-specific reactions and brief private moments | Giving every party member a line in every scene |
| EarthBound / Mother 3 | Mundane absurdity alongside genuine emotion | NPCs with unexpected personal concerns | Random jokes or constant irony without a sincere core |
| Undertale | Character-specific comedic rhythms and behavior-sensitive reactions | Give an NPC a worldview, then respond to player behavior | Making every character a meme or fourth-wall joke |
| Paper Mario: The Thousand-Year Door | Comic personalities, visual timing and readable exchanges | Character-specific verbal rhythms with animated reactions | Too many obligatory jokes before objectives |
| Hades | Narrative progression through repeatable play | Event-triggered companion interactions after a run | Exhausting finite content too quickly or repeating lines |
| Disco Elysium | Conversation as investigation and identity expression | Internal conflict, micro-reactivity, short readable chunks | Bringing conversation-heavy pacing into combat-first games |
| Fallout: New Vegas | Skill and history-sensitive approaches | Negotiation through build, evidence and affiliations | A colored skill option that is always the best answer |
| Baldur's Gate 3 | Reactivity across choices and character backgrounds | Conditional responses and alternative quest paths | Branching every line into a production nightmare |
| Dragon Age: Origins | Relationships and companion disagreements | Pair-specific party banter and approval consequences | Banter every minute regardless of tension |
| Mass Effect | Intent-driven dialogue choices and optional ship conversations | A core mission path plus opt-in companion depth | Misleading option labels or predictable good/evil answers |
| The Witcher 3 | Human complications within practical quests | NPCs' needs, concealed agendas, morally difficult choices | Turning every minor task into a tragedy or moral essay |
| Portal / Portal 2 | Comedy and character tied to puzzle play | Voice reactions to mechanical events and spaces | Narration over concentration-heavy tasks |
| The Last of Us | Relationships develop during travel and actions | Optional interaction points, short contextual banter | Forced emotional dialogue where gameplay cannot support it |
| Firewatch | Radio talk follows exploration and interruptions | Pause, resume or acknowledge a missed conversation | Too many overlapping or interrupted speeches |
| 80 Days | Compact interactive text drives travel and resource choices | Conversation branches that affect money, time or routes | Choices with identical meaning and outcome throughout |
| Night in the Woods | Casual human friction, quiet moments, readable bubbles | Small talk that reveals a changing relationship | Mistaking mundane filler for authentic everyday life |
| Outer Wilds | Discovery carries the central narrative; text and NPCs support inquiry | Clues that become meaningful after exploration | Unreadable clue density or overly explicit puzzle solutions |
| Trails series | Recurring townspeople and evolving lives across a long journey | Refresh NPCs after major events | Mandatory repeated recaps and ensemble reaction chains |

### 3. What players report (Reddit qualitative evidence)

The threads [31–37] span r/gamedev, r/JRPG, r/chronotrigger, r/DiscoElysium and r/HadesTheGame. Recurring issues include redundant recaps, interruptions, weak relevance, giant text blocks, repeated explanations and overly formal phrasing. Players praising text-heavy games emphasize investment, readability, character specificity and control of pace. Some readers enjoy extensive slow-burn conversations, while others explicitly prefer the pacing of older RPGs. Do not treat any one subreddit as the entire audience.

Practical implications:

- Players may like extensive stories but dislike mandatory conversation frequency.
- A short interaction can still be tedious if it contains nothing surprising, useful, funny or emotionally meaningful.
- Dense text is easier to tolerate when broken into readable units and when the player controls advancement.
- Repeating an objective across multiple characters is often more irritating than introducing new details.
- NPC personality is itself a reward. Do not eliminate flavor just because it has no mechanical reward.
- Give optional depth to the players who want it, and a clear critical path to those who do not.
- Measure this through actual playtests. A writer's satisfaction with a screenplay is not evidence that the sequence works in-game.

### 4. The 40-rule dialogue doctrine

#### Attention and pacing

1. Begin at the first interesting beat; cut automatic greetings unless the greeting itself matters.
2. End on the last meaningful beat; do not summarize the conversation afterward.
3. Fit dialogue to the player's current attention and intended activity.
4. Treat forced loss of control as a cost, not a default.
5. Break long explanations into discrete discoveries, interactions or choices.
6. Do not require characters to repeat facts everyone present already knows.
7. Give the player the essential objective clearly once and record it elsewhere.
8. Make a long scene earn its length through escalation, contrast, revelation or intimacy.
9. Alternate gameplay, discovery, tension and recovery; avoid monotonous scene rhythms.
10. Leave some spaces quiet. Do not fill every moment of travel with chatter.

#### Voice and human behavior

11. Every speaking character has a perspective and an immediate reason to speak.
12. Write characters as people with lives beyond the quest.
13. Give important characters independent, sometimes incompatible goals.
14. Distinguish speakers through vocabulary, syntax, habits, values and what they notice.
15. Let the speaker's expertise and background shape comparisons and observations.
16. Allow evasions, mistaken beliefs, partial truths, awkward silence and interruptions.
17. Let relationships change unevenly; do not force premature reconciliation.
18. Use specific, believable details rather than generic expressions of emotion.
19. Let a line have more than one layer where appropriate: the topic and the interpersonal stakes.
20. Make humor arise from personalities, expectations and situations, not a universal quip generator.

#### Information and dramatic construction

21. Determine what each participant knows before writing a conversation.
22. Reveal information when it changes a question, decision or interpretation.
23. Deliver through actions, environments and systems when those channels are more effective.
24. Preserve accessibility: if a vital clue is visual or audio-only, provide an equivalent path.
25. Do not make characters talk to the audience instead of one another.
26. Use unfamiliar terms in understandable contexts; introduce them gradually.
27. Build scenes around a changing situation, not a static lecture.
28. Avoid restating the emotional meaning of a line through narration, another character or a recap.
29. Distinguish reliable facts, rumor, prejudice and deception in the underlying data.
30. Allow players to ask for extra lore rather than requiring them to consume all of it.

#### Interactivity and implementation

31. Offer meaningful player intent: what is the character trying to accomplish by saying this?
32. Make option labels faithful to the response and likely tone; signal deliberate deception or aggression.
33. Not every expressive choice needs to change the ending, but acknowledge it where worthwhile.
34. Use local branches and reconvergence to control production scope.
35. Reward player knowledge, skills and past actions when context makes it plausible.
36. React to consequential events, and selectively remember charming minor events.
37. Control repetition, priority, interruption, resumption and stale dialogue.
38. Keep text readable, advanceable, reviewable and skippable as appropriate.
39. Test dialogue inside gameplay, including nonstandard orders and interruptions.
40. Break any craft rule if the actual scene and playtest evidence justify it; never break canon or required accessibility silently.

### 5. Mandatory versus optional: information architecture

Classify each fact by what the player needs and when.

| Layer | Content | Preferred delivery |
|---|---|---|
| A — Required now | Current task, danger, decision and essential clue | Short primary dialogue plus objective UI or equivalent |
| B — Required eventually | Context necessary for a future decision | Reveal gradually across encounters; re-surface just in time |
| C — Optional but rewarding | Companion histories, politics, cultures, discoveries | Player-selected questions, camp talks, logs, side quests |
| D — Atmosphere | Everyday observations, humor, personality | Ambient or optional NPC interactions |
| E — Author-only | Hidden motivations, future twists, undiscovered history | Story bible; never leak to the player without cause |

Avoid burying A facts inside C lore. Avoid forcing C or D material before a repeatable transaction. Never remove A information when optimizing text length. A journal can record facts already learned, but should not spoil a hidden motive. The same fact may belong to different layers at different story moments.

#### Example: a water shortage (original)

**Overloaded:** A stationmaster explains the history of three factions, the discovery of a mineral, political tensions, the refinery accident and the precise location of a missing shipment before allowing the player to proceed.

**Layered:**

- Required: “Pump's dry. Three drums left on the east ridge. Bring one back before sundown.”
- Player can depart immediately. The quest log records the location and task.
- Optional: Ask why the pump failed. The stationmaster blames a rival town.
- Environmental: Inspect a scorched fuse and discover the failure may be sabotage.
- Later: Show the fuse to a mechanic; her account contradicts the stationmaster.

The world is richer because the facts become evidence, not a lecture.

### 6. Scene construction template

Before drafting, fill this short internal record. It is not visible to the player.

```yaml
scene_id: station_water_01
mode: mandatory_quest_intro
location: pump_house
participants: [protagonist, stationmaster]
entry_trigger: first_visit_after_shortage
player_intent: find_water
npc_intent: obtain_help_without_admitting_negligence
known_to_player: [town_has_water_shortage]
known_to_npc: [east_ridge_cache, pump_failed]
secret_not_yet_known: [cause_of_failure]
dramatic_question: will_the_player_help_and_on_what_terms
required_new_facts: [east_ridge_cache, return_one_drum]
optional_topics: [pump_failure, payment]
change_by_end: quest_offered_or_declined
exit_routes: [accept, decline, ask_optional]
word_budget: 100 # provisional visible core-path target
interrupt_policy: modal_skippable
```

Every scene should have a reason to start, a reason to continue and a reason to stop. Not every scene requires conflict in the sense of an argument; shared joy, curiosity, awkwardness, a discovery or changing intimacy can be sufficient.

#### The information-to-tension test

For each exchange ask: does it create or change a question, deepen a relationship, reveal character, provide necessary information, make the world more vivid, provide useful rest, or entertain? If it does none, cut it. If it only repeats a previous beat, merge or replace it. If a single sentence already delivers the effect, do not force three other characters to react identically.

### 7. Provisional dialogue budgets for mobile/retro RPGs

These are authoring defaults for a combat/exploration-first game, not universal rules or figures from the developers. Count visible words along a single path, not the total branch corpus. Optional conversations do not count toward forced time, but are still subject to quality standards. Time estimates vary by literacy, language, audio, input and accessibility.

| Interaction | Starting budget | Notes |
|---|---:|---|
| Combat bark | 1–8 words | Short, distinctive, no overlap with essential warning |
| Ambient NPC | 4–25 words | One vivid observation, question or detail |
| Repeat merchant greeting | 0–12 words | Open shop directly; avoid repeating tutorials |
| Routine interaction | 10–40 words | Usually one exchange |
| Quest introduction, core path | 40–120 words | One clear task and an intelligible reason |
| Quest turn-in, core path | 20–80 words | Show outcome; avoid repeated explanation |
| Travel banter | 15–80 words | Nonblocking when feasible; safe to miss or resume |
| Companion/camp conversation | 80–300 words | Optional or triggered by a meaningful relationship event |
| Major mandatory dramatic scene | 150–450 words | Longer if earned; provide control, skip or recap |
| Rare pivotal sequence | 450+ words | Review explicitly in game; not a hard maximum |

For text boxes begin with 1–2 sentences, roughly 8–30 English words, and one main idea per advancement. Fit actual font, screen, localization and text scaling; do not hard-code character lengths that will overflow translated text. Longer lines are fine when readable. Start with an optional pause/continue/instant reveal feature; avoid forced typewriter speed.

Pacing flag: when more than three forced conversations arrive without meaningful exploration, action or an interactive narrative beat, review the whole sequence. For a mobile-first demo, try to deliver the first meaningful player action in the opening minute, unless the core experience is explicitly conversation-driven. These are review triggers, not automatic failure conditions.

### 8. Character voice system

A voice profile is a behavioral specification, not a list of catchphrases.

```yaml
character: stationmaster
origin: industrial settlement
education: practical, mechanically literate
sentence_rhythm: short assertions; longer when defensive
register: informal, concrete
favorite_topics: tools, fuel, weather, old debts
avoids: personal culpability
humor: dry understatement
under_pressure: overexplains technicalities, omits blame
when_affectionate: offers practical help instead of compliments
relationship_variants:
  stranger: transactional
  trusted: candid, jokes about his own failures
  betrayed: distant and literal
```

Give each major character a voice sample in neutral, joyful, frightened and angry circumstances. Do not make them use the same grammatical pattern regardless of context. Keep accent spelling restrained and do not reduce identity to stereotyped speech. Use code-switching only when character, relationship and audience support it; offer contextual comprehension of critical information.

**Voice test:** remove speaker names from five lines and see if a reader can infer speakers from their outlook and diction. Not every line needs to be identifiable, but the aggregate should be.

#### Same fact, four voices (original)

- Mechanic: “Valve's fused. You can pray over it, but I'd bring a wrench.”
- Bureaucrat: “The replacement is approved. Delivery is not.”
- Child: “It made that noise again. Like when the kettle screams.”
- Veteran: “Leave it. Last time I heard that, we lost the whole pipe.”

These characters perceive the same situation through different lives.

### 9. Dialogue patterns and examples

#### 9.1 Subtext rather than emotional labeling

Weak: “I am upset because you always abandon me when I need you.”

Better in context:

> “You said you'd be here before dark.”  
> “I got held up.”  
> “I kept the lamp on.”

A direct statement of emotion may be appropriate at a breakthrough, during confrontation or for a character who speaks plainly. Do not mechanically suppress honest expression.

#### 9.2 Compress the routine, preserve the revealing

Weak: “Hello, traveler. Thank you for coming. I really appreciate your assistance. As you may know, the mountain road is rather dangerous...”

Better: “You came alone? Good. Fewer people to pay if this goes wrong.”

The new line conveys the practical risk and the employer's personality. Add the objective if not already evident.

#### 9.3 Avoid the party reaction chain

Weak: A leader states that a bridge has fallen; four companions express surprise and restate the obstacle.

Better: One companion inspects the wreckage. Another recognizes the cut cable. Let the party's response affect what the player can do next. Other members can remain silent, gesture, or comment later if they have an independent insight.

#### 9.4 Humor with a straight character

> Pilot: “She's got three engines.”  
> Engineer: “Two.”  
> Pilot: “Three engine-shaped objects.”

Do not follow with a joke explaining the joke. Let humor coexist with genuine stakes.

#### 9.5 NPC with a life, not a quest marker

> Shopkeeper: “If you're looking for the blue bolts, don't buy them. They rust.”  
> [Optional: Why do you sell them?]  
> “My daughter ordered a crate. First month in charge. I promised I wouldn't interfere.”

This optional interaction can remain mechanically inconsequential. Its value is character and world texture.

#### 9.6 Mystery through playable evidence

NPC: “Nobody's been through that gate since the flood.” Player notices fresh boot prints. Asking again without evidence gets a dismissive answer; showing the prints gets a new response. The player participates in uncovering the story instead of listening to the writer disclose everything.

#### 9.7 Allow failure to move the story

A failed persuasion check need not mean replaying the same conversation until success. The NPC can demand collateral, send the player toward a harder route, or refuse while revealing information through the refusal. Preserve coherent progression and character intent.

### 10. Choices and scalable branching

Separate choice functions:

- **Instrumental:** changes access, resources, alliances, quest outcome.
- **Expressive:** defines the player's tone, worldview or relationship stance.
- **Investigative:** selects what evidence, question or interpretation to pursue.
- **Commitment:** commits to a tradeoff, promise, risk or moral position.
- **Exit/deferral:** declines, postpones or ends conversation without accidental commitment.

Usually offer two to four genuinely distinct options when a choice is warranted. Acknowledge expressive differences even if paths reconverge. Do not manufacture a choice at every textbox or pretend identical outcomes are different material consequences. Avoid a universal optimal option unless the situation intentionally rewards expertise or preparation.

```text
Shared premise
  |-- negotiate a payment --> NPC reacts; terms change --|
  |-- volunteer -----------> NPC reacts; trust changes --|--> shared quest start
  |-- ask for evidence ----> unlock optional inquiry ----|
  `-- decline -------------> leave; re-entry available
```

Use shared continuation nodes to reduce combinatorial growth. Reserve large divergence for decisions that warrant it. Store the effects of choices as typed state, not as a summary that a future AI must guess about. Failure paths, revisits, refusals and alternative quest orders require explicit handling.

### 11. Reactive dialogue architecture

Inspired by Hades, Disco Elysium and Larian, not a reconstruction of their proprietary engines. Prefer authored, deterministic text with state-conditioned selection for predictable quality and testing. Runtime generative dialogue is not required.

```json
{
  "id": "stationmaster.water_return.trusted.v1",
  "speaker": "stationmaster",
  "channel": "optional_talk",
  "text": "You kept your word. Leave the drum by the pump.",
  "conditions": {"quest.water": "returned", "trust.stationmaster.min": 2},
  "priority": 80,
  "once": true,
  "cooldownSeconds": 0,
  "expiresWhen": {"quest.water": "resolved"},
  "onComplete": [{"set": "seen.stationmaster_water_trusted", "value": true}],
  "fallback": "stationmaster.generic_return.v1"
}
```

Illustrative schema only; use the project's actual engine conventions. Define how condition comparisons are evaluated and whether effects occur when a player skips. Never make mandatory quest completion depend on an optional line being heard.

#### Selection order

1. Determine channel (combat, travel, conversation, cinematic, tutorial).
2. Filter by speaker availability, state, location, quest phase, knowledge and recency.
3. Eliminate expired, already consumed or cooldown-blocked content.
4. Respect dialogue priority and exclusivity. Critical danger supersedes banter.
5. Choose from eligible content by priority, novelty and controlled variation.
6. Render; update seen state at the documented completion/skip boundary.
7. If interrupted, resume from a logical checkpoint, summarize later, or discard if genuinely optional.
8. Fall back to a safe short response or silence. Do not substitute stale quest information.

#### State to track

Quest states, relationship flags, important actions, discoveries, knowledge per character, prior conversations, selected identity/skills, time/region, party members, deaths or absences, once-only flags, cooldowns and queued conversations. Store only state that supports planned experiences; every flag introduces test obligations.

#### Repetition controls

Use separate pools for first-time, repeat and post-event interaction. Do not cycle five lines in the same exact order forever. Avoid replaying a long introduction on a repeat shop visit. A familiar catchphrase can be welcome in moderation; an identical quest explanation usually is not. Silence is a valid fallback.

### 12. Interface and delivery

- Let players advance text at their own pace and reveal text instantly where appropriate.
- Offer dialogue history for meaningful missed lines and a concise quest journal.
- Support skipping entire nonessential sequences, with essential objectives retained. Support replaying or reviewing important story moments where feasible.
- Keep speakers identifiable through names, portraits or placement; never depend on color alone.
- Use readable text sizes, contrast, safe areas and scalable layout on phones. Test with longer localizations and font scaling.
- Give players a chance to read before choice time expires. Use timed choices only when they add value, with accessibility options.
- Avoid accidental choice selection when a rapid tap advances a line.
- Show meaningful consequences and tone clearly; avoid labeling an insult as a friendly reply.
- In high-action moments, preserve attention for hazard signals; queue optional dialogue until safe or make it reviewable.
- Do not play multiple important spoken lines simultaneously. Match text, voice, animation and timing where present.
- Allow a conversation to finish or pause coherently when a player enters combat, leaves a room or opens a menu.

### 13. AI-specific anti-patterns

Claude must look for, not blindly ban, these patterns: identical cadence across speakers; three-character affirmation chains; scripted therapeutic reconciliation; excessive names in speech; repeated contrast formulas (not X but Y); portentous declarations after mundane events; excessive ellipses/em dashes; generic quips; too many rhetorical questions; excessive hedging; forced profundity; greetings and goodbyes that offer no texture; repeating an objective in prose, speech and responses; emotional labels after effective subtext; exposition addressed to people who already know it; vague references to fate, darkness or destiny when precise stakes would be stronger; perfect answers to every question; new lore invented to justify a convenient outcome.

Some of these are appropriate in specific voices. Revise for repetition, weak dramatic function and broken characterization, not merely word occurrence. Do not make everyone sarcastic, terse or equally eloquent. Do not flatten stylistic, lyrical or culturally specific language.

### 14. Authoring workflow for Claude Code

1. Retrieve relevant canon, scene plan, character knowledge and voice profiles, current quest states and actual gameplay context.
2. Produce a brief scene contract: goals, conflict/interest, player control, information tiers, end state, budget.
3. Draft the core path and player choices first. Write optional depth separately.
4. Add reactions and fallbacks based on the state's highest-value events. Do not create a branch for every possible variable.
5. Perform a developmental pass: motivation, emotional progression, gameplay integration, causality and pacing.
6. Perform a voice pass: distinctive phrasing, subtext, independent NPC goals, tone and humor.
7. Perform a compression pass: remove recaps, filler and duplicated facts. Preserve specificity and intentionally quiet beats.
8. Perform a continuity pass: no premature revelations, missing prerequisites or impossible speakers.
9. Implement or emit the project's actual dialogue schema, ensuring state transitions, skip behavior and localization keys are valid.
10. Test in engine and revise based on actual player behavior rather than treating a script read-through as sufficient.

#### Repository layout (adapt to existing structure)

```text
CLAUDE.md                         # concise instructions and link to doctrine
narrative/
  doctrine/GAME_DIALOGUE_DESIGN_BIBLE.md
  canon/
  characters/voices/
  dialogue/
    main/
    side/
    companions/
    ambient/
    barks/
  contracts/
  state/flags.schema.json
  style/examples.md
  qa/dialogue-review.md
  qa/playtest-metrics.md
```

Do not duplicate entire project canon into this document. Do not overwrite an existing architecture without approval. Keep stable IDs and source-of-truth state definitions. Version dialogue changes with their related quest changes.

### 15. Quality rubric and test plan

Score each substantive scene 0–4 per dimension (0 = broken/absent, 2 = adequate, 4 = excellent), with a sentence of evidence for each rating.

| Dimension | Question |
|---|---|
| Attention fit | Does the scene respect the activity and control the player expects? |
| Momentum | Is there an interesting change or payoff, and does it arrive at an appropriate pace? |
| Voice | Do speakers have recognizable perspectives and expressive patterns? |
| Human truth | Do behaviors and choices follow motivations and circumstances? |
| Economy | Is every required passage valuable, without redundant explanation? |
| Interactivity | Do options express distinct intentions and receive appropriate acknowledgment, if applicable? |
| Clarity | Can a player understand critical stakes and what to do? |
| Continuity | Do lore, chronology, knowledge, speaker availability and state agree? |
| Delivery | Is the actual UI, timing, audio and interruption behavior appropriate? |
| Distinctiveness | Is there a memorable detail, moment or purpose beyond generic genre filler? |

Proposed review target: mean >= 3.0 with no applicable dimension below 2. Mark inapplicable dimensions N/A; never penalize a linear scene for lack of choices if interactivity is not part of its design. A score is not proof of quality. Hard failures override scores: inaccessible essential information, broken quest path, contradictory state, wrong speaker, spoiler leakage, impossible choice or truncation of required text.

#### Automated checks

Unique IDs; valid links; reachable nodes; valid flag references and types; terminating loops or intentional repeat behavior; fallback validity; effects applied once; no dead-end critical path; localization keys; approximate text length and duplicate-line flags. Test all critical quest states and representative pairwise combinations of optional states.

#### Human playtest measures

- Time to first meaningful action and time between forced interruptions.
- Words and boxes consumed along actual routes, not script total.
- Skips, rapid advancement, voluntary conversation revisits, optional question uptake.
- Comprehension: ask players what just happened, what they want to know, and what they need to do next.
- Which characters or lines players remember without prompting; whether they can distinguish voices.
- Whether players felt choices matched their intentions and the game acknowledged their actions.
- Whether gameplay, movement and combat were interrupted at frustrating times.

Compare variants with the same facts: e.g., a 160-word briefing versus an 80-word briefing with optional investigation. Don't assume shorter wins. Skip behavior can reflect preference, accessibility, replay, impatience or unreadable UI, not simply bad writing. Observe and interview before diagnosing. Treat thresholds as project-specific and establish baselines.

### 16. Recommended reference mix by genre

For a mobile 20–30 hour adventure or SNES-inspired JRPG, use Chrono Trigger as the core pacing reference; Hades for repeatable hub relationships; EarthBound/Paper Mario/Undertale for distinct NPC flavor; BioWare for party dynamics; Disco Elysium for optional texture and micro-reactivity; Obsidian/Larian for selective consequential choices; inkle for compact interactive text; CD Projekt Red for quest-level human stakes. Do not attempt the content volume or branching complexity of a large studio without staffing and testing capacity.

Keep the mandatory narrative path lean. Spend the saved effort on optional depth, event-specific reactions, player-controlled discoveries and a handful of exceptional dramatic scenes. Build authored content for the real play loop, not an imaginary reader consuming all dialogue in order.

### 17. Copy-ready directive for CLAUDE.md

> Follow `narrative/doctrine/GAME_DIALOGUE_DESIGN_BIBLE.md` when writing or modifying dialogue. Read only relevant canon, character voice profiles, gameplay and quest state. Design each conversation around the player's activity and the speaker's intent. Separate mandatory information from optional depth. Write concise, specific, character-driven exchanges; do not repeat facts or explain already-effective subtext. Let NPCs have personal lives and disagreements independent of the quest. Use original humor and earned emotional moments. Offer truthful, distinct choices where appropriate, and selectively acknowledge prior player behavior. Implement conditions, valid exits, fallback, repeat/skip behavior and interruption policy. Use the shortest core path that preserves the scene's value, not the fewest words at all costs. Check dialogue in-engine against the quality rubric and continuity tests. Budget exceptions are permitted for genuinely compelling scenes. Never fabricate canon or claim a scene was tested when it was not.

### 18. References and research trail

Developer interviews and conference descriptions are primary or near-primary evidence; journalism summarizes developer comments. The GDC links below are session pages, not claims that all video recordings were watched. Reddit references are anecdotes. The game casebook and numeric budgets are original synthesis.

1. Josh Sawyer on pacing, [GamesRadar interview coverage](https://www.gamesradar.com/games/rpg/fallout-new-vegas-director-and-rpg-maestro-josh-sawyer-says-it-doesnt-matter-how-good-a-games-writing-is-if-the-pacing-is-bad-players-are-going-to-get-tired-of-it/).
2. Sawyer, [Do (Say) the Right Thing, GDC 2012](https://gdcvault.com/play/1015758/Do-%28Say%29-The-Right-Thing).
3. Sawyer's dialogue design principles, [GameBanshee coverage of Obsidian blog](https://www.gamebanshee.com/news/97076-je-sawyer-blog-update-v15-97076.html).
4. Justin Keenan, [Disco Elysium micro-reactivity, Game Developer](https://www.gamedeveloper.com/business/understanding-the-meaningless-micro-reactive-and-marvellous-writing-of-i-disco-elysium-i-).
5. Keenan, [Meaningless Choices and Impractical Advice, GDC 2021](https://www.gdcvault.com/play/1027160/contactUs).
6. Greg Kasavin and Darren Korb, [Breathing Life into Greek Myth, GDC 2021](https://www.gdcvault.com/play/1026975/Breathing-Life-into-Greek-Myth).
7. [GDC preview: Hades dialogue](https://gdconf.com/article/dive-into-the-dialogue-of-hades-at-gdc-2021/).
8. Valve writers, [Half-Life and Portal writing process](https://www.gamedeveloper.com/game-platforms/gdc-austin-i-half-life-i-i-portal-i-scribes-talk-writing-process).
9. [Thinking With Portals developer account](https://www.gamedeveloper.com/design/thinking-with-portals-creating-valve-s-new-ip).
10. David Gaider, [Kill Screen interview](https://www.killscreen.com/interview-david-gaider/).
11. Gaider, [Dragon Age II writing process](https://www.gamedeveloper.com/design/the-writing-of-bioware-s-i-dragon-age-ii-i-david-gaider-speaks).
12. BioWare, [Writing for Mass Effect](https://www.gamedeveloper.com/game-platforms/agdc-bioware-charts-writing-for-i-mass-effect-i-).
13. Adam Smith, [Making of Baldur's Gate 3](https://www.gamesradar.com/games/rpg/the-making-of-baldurs-gate-3-we-really-wanted-to-make-it-so-that-even-if-you-dont-know-d-and-d-or-baldurs-gate-you-would-still-have-exciting-choices-as-a-player/).
14. Larian team, [British GQ interview](https://www.gq-magazine.co.uk/article/baldurs-gate-3-interview).
15. Larian, [BAFTA talk coverage on reactivity](https://www.pcgamer.com/games/rpg/larian-gave-baldurs-gate-3-its-acclaimed-reactivity-by-approaching-it-as-weird-dungeon-masters/).
16. Jon Ingold, [Adventures in Text, GDC](https://www.gdcvault.com/play/1021775/Adventures-in-Text-Innovating-in).
17. Meg Jayanth, [80 Days writing lead insights](https://www.gamedeveloper.com/design/narrative-and-design-insights-from-i-80-days-i-writing-lead).
18. Jon Ingold, [Designing Investigate Conversations](https://www.gamedeveloper.com/design/designing-investigate-conversations).
19. inkle, [Pacing dialogue](https://medium.com/%40inklestudios/pacing-dialogue-5bd5a99bfc20).
20. Paweł Sasko, [10 Key Quest Design Lessons, GDC 2023](https://gdcvault.com/play/1028897/10-Key-Quest-Design-Lessons).
21. Sarah Grummer, [Turning Emotions, Story, and Big Moments into Gameplay](https://www.cdprojektred.com/en/blog/155/turning-emotions-story-and-big-moments-into-gameplay).
22. Neil Druckmann, [PlayStation interview](https://blog.playstation.com/archive/2013/06/07/the-last-of-us-neil-druckmann-on-creating-a-future-classic/feed/).
23. Druckmann, [Creative Screenwriting interview](https://www.creativescreenwriting.com/cswcms/the-last-of-us/).
24. [Firewatch: Do You Copy?, GDC 2017](https://www.gdcvault.com/play/1024415/Do-You-Copy-Dialog-System).
25. Anna Kipnis, [Double Fine dialogue systems interview](https://gdconf.com/article/q-a-double-fine-s-anna-kipnis-digs-into-the-mechanics-of-good-dialog/).
26. [Chrono Trigger 1995 developer interviews, translated by Shmuplations](https://shmuplations.com/chronotrigger2/).
27. Scott Benson, [Night in the Woods interview](https://cartridgelit.com/2018/05/15/interview-scott-benson/).
28. [The Game Narrative Toolbox, 2nd edition, chapter 7](https://www.oreilly.com/library/view/the-game-narrative/9781000921779/xhtml/ch07.xhtml).
29. [And Make It Snappy!, GDC](https://gdcvault.com/play/1013411/-em-And-Make-It).
30. [Ode to Short Dialog, Game Developer](https://www.gamedeveloper.com/audio/ode-to-short-dialog-reconsidering-the-sound-bite).
31. Reddit, r/gamedev, [How much dialogue is too much?](https://www.reddit.com/r/gamedev/comments/1pg10in/how_much_dialogue_is_too_much_when_it_comes_to/).
32. Reddit, r/JRPG, [Games with a good story but not excessive dialogue?](https://www.reddit.com/r/JRPG/comments/svf7lp/).
33. Reddit, r/chronotrigger, [You don't need verbose dialogue to build a rich world](https://www.reddit.com/r/chronotrigger/comments/1bz0c6v/).
34. Reddit, r/DiscoElysium, [Why is Disco Elysium different than other text-based games?](https://www.reddit.com/r/DiscoElysium/comments/1gostda/).
35. Reddit, r/HadesTheGame, [Hades has the best writing of any game I've played](https://www.reddit.com/r/HadesTheGame/comments/ob5k6x/).
36. Reddit, r/JRPG, [SNES/PS1 era JRPG story pacing](https://www.reddit.com/r/JRPG/comments/1u8yuaj/i_think_the_snesps1_era_jrpgs_had_the_best_story/).
37. Reddit, r/JRPG, [Which JRPGs are known for good dialogue/writing?](https://www.reddit.com/r/JRPG/comments/1mngy47/).

Additional general craft references: [Brandon Sanderson's dialogue advice](https://faq.brandonsanderson.com/knowledge-base/do-you-have-advice-about-dialogue/); [Rick Riordan's dialogue tips](https://rickriordan.com/about/advice-for-writers/). Apply voice, compression and conflict principles in concert with gameplay design, not as substitutes for it.

---

## Part III — Unified Claude Code production system

### III.1. Repository integration

Adapt to the existing repository; do not reorganize a functioning project without approval. The following layout is illustrative. This single Markdown file can be installed at `narrative/doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE.md`. Link to it from `CLAUDE.md` rather than duplicating all of its text into the root instruction file.

```text
CLAUDE.md
narrative/
  doctrine/
    MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE.md
    house-style.md
    approved-original-examples.md
  canon/
    index.md
    timeline.md
    world-rules.md
    cultures/
    locations/
    historical-eras/
  characters/
    profiles/
    voices/
    relationships/
    knowledge-states/
  story/
    campaign-outline.md
    act-beats/
    promises-and-payoffs.md
    unresolved-threads.md
  quests/
    quest-specs/
  dialogue/
    drafts/
    approved/
    event-rules/
  editorial/
    decision-log.md
    continuity-audit.md
    playtest-findings.md
src/                         # Engine-specific implementation
  narrative/                 # Runtime dialogue/quest systems as appropriate
assets/                      # Portraits, animations, localization, audio as appropriate
tests/                      # Adapt to existing repository naming and layout
```

Do not maintain independent competing versions of quest state, speaker availability, or canon facts. Identify the source of truth and generate derivative files if needed. Stable IDs and localization keys are preferable to using displayed English as a logic key. Keep draft speculation outside approved canon. Preserve the project owner's ability to review changes in version control.

### III.2. Minimum viable narrative data

Use the project's existing formats where possible. Markdown is useful for authoring and review; JSON, YAML, ink, Yarn Spinner, or engine-native resources may be suitable for runtime. Choose a format compatible with existing tooling rather than introducing dependencies automatically.

**Campaign map:** act ID; opening player state; dramatic question; key playable beats; main promise; progress evidence; payoff; relationship changes; necessary capabilities; exit conditions.

**Promise ledger:** promise ID; what the player expects; first appearance; player-visible progress beats; planned payoff; prerequisites; optional or mandatory; status (planned, established, progressing, fulfilled, abandoned by design); cross-references. An abandoned promise needs deliberate review, not a fabricated resolution.

**Character voice profile:** speaker ID; role; desires; values; fears; education and cultural background; typical cadence and vocabulary; preferred subjects; humor style; evasions; emotional tells; relationship-specific speech; three original lines for distinct moods; known facts by timeline/state; facts not known; changes after key events. Test without speaker names. Never use cultural background as a substitute for individuality.

**Quest specification:** quest ID; initiating event; NPC goal; player hook; critical objective; optional information; mechanic(s); prerequisites; success and failure conditions; meaningful choices if applicable; state transitions; rewards; aftermath; fallback for missing NPC or unexpected ordering; repeat policy; journal text; dependencies; test scenarios.

### III.3. Scene packet — provide Claude this before writing

```yaml
scene_id: SCN_example_01
status: draft
scene_type: quest_introduction
location: dockside
player_activity: approaching_damaged_ship
player_control: retained_except_on_explicit_interact
required_canon:
  - relevant_location_entry
  - relevant_quest_state
  - speaker_voice_profile
prior_events:
  - event_player_has_actually_experienced
speakers:
  - id: engineer
    immediate_want: obtain_replacement_component
    knowledge: [confirmed_damage]
    withheld_information: [reason_for_previous_failure]
player_knowledge: [ship_is_grounded]
mandatory_information:
  - replacement_component_can_be_found_at_salvage_yard
optional_information:
  - why_the_engineer_dislikes_the_salvage_yard
narrative_promise: P_ship_repair
progress: new_route_unlocked
scene_turn: diagnosis_becomes_actionable_objective
choices_if_applicable: [ask_about_part, ask_about_yard, leave]
end_state: player_can_travel_to_salvage_yard
budget_words_core: 80
budget_policy: heuristic_not_hard_cap
interrupt_policy: safe_interact_only
fallback: journal_exposes_essential_objective_after_acceptance
```

This is a schema example, not established project canon. Do not add its illustrative entities to an existing project automatically. If information is missing, identify the assumption and draft provisionally or ask for a consequential decision; avoid quietly inventing a fact.

### III.4. Authoring passes and deliverables

| Pass | Action | Output / checkpoint |
|---|---|---|
| 1. Story architect | Establish promises, player fantasy, character desires, causal beats, mechanics and payoff. | Beat map and risks; no full script yet. |
| 2. Gameplay designer | Locate each beat in the real loop; determine interaction, control, interruption, choices and state. | Quest and delivery spec. |
| 3. Character specialist | Check knowledge, voice, independent goals and plausible conflict. | Relevant voice and relationship notes. |
| 4. Writer | Draft core dialogue, optional branches, reactions and stage actions. | Reviewable scene with original lines. |
| 5. Developmental editor | Check dramatic purpose, causal sequence, repetitive beats, agency and pacing. | Specific issues and targeted changes, not blanket rewriting. |
| 6. Continuity editor | Compare lore, chronology, inventory, permissions, character knowledge and flags. | Contradictions, state checks and fixes. |
| 7. Line editor | Check voice, rhythm, subtext, clarity, compression and AI patterns. | Polished draft retaining original intent. |
| 8. Implementer | Integrate valid IDs, conditions, effects, fallbacks, localization and presentation. | Runtime implementation plus automated checks. |
| 9. Playtester | Observe actual gameplay, including repeats, failures, skipping and unusual paths. | Findings with evidence; revise and repeat if required. |
| 10. Owner approval | Confirm creative changes and update approved canon. | Versioned approved content and decision log. |

One assistant can perform multiple roles, but each pass must have a distinct objective. A successful test of static syntax does not establish that a story is emotionally effective. A self-assigned quality score does not replace human review or playtesting.

### III.5. Story quality audit (in addition to Part II's dialogue rubric)

Rate each applicable criterion from 0–4: 0 broken, 1 weak, 2 adequate, 3 strong, 4 exceptional. Score only actual evidence; mark untested player experience as untested rather than assuming success. The following is a proposed internal review aid, not an industry benchmark.

| Criterion | Audit question |
|---|---|
| Premise and motivation | Is there a reason to care and a reason to play? |
| Causality | Do major events arise from credible choices, forces and consequences? |
| Promise and progress | Does the story provide real developments and earned payoffs? |
| Character behavior | Do people act from distinct wants, limitations and knowledge? |
| Emotional credibility | Are changes earned through behavior rather than declared? |
| Gameplay integration | Are the central narrative beats expressed through suitable play? |
| Agency and fairness | Do options and outcomes match the game's stated player role? |
| Pacing | Does the sequence vary pressure, activity and recovery? |
| World consistency | Do history, fictional systems and state remain coherent? |
| Originality and voice | Is there a specific identity beyond generic genre conventions? |

Suggested target: applicable mean at least 3, no applicable rating below 2; revise weaker areas. Hard failures override any score: inaccessible necessary objective, contradictory approved canon, impossible critical path, unfairly concealed prerequisite, unintended permanent block, or a narrative decision that contradicts the agreed player fantasy. Document unresolved issues honestly.

### III.6. Test in context, not just in a text editor

For each vertical slice, play the actual sequence from the preceding activity through the following activity. Track time between meaningful inputs, mandatory reading on critical routes, whether players know the immediate objective, whether optional interactions are actually attractive, whether emotional beats are remembered, and whether the interface accommodates different reading speeds. Test a player who skips, a player who reads everything, a returning player, a failed/retried encounter, and an unusual but supported quest order. Include accessibility, text scaling, wrapping, localization expansion, subtitle timing, and input behavior where relevant.

Compare alternatives with the same core narrative facts. A shorter version is not automatically better. If players repeatedly skip an interaction, inspect whether it is redundant, misplaced, hard to read, already familiar, or simply optional material for a different audience. Prioritize fixes with observable benefits and manageable content cost.

### III.7. Copy-ready CLAUDE.md instruction

```markdown
## Narrative and dialogue standards

Before creating or editing story, quests, NPCs, lore, or dialogue, consult the relevant portions of `narrative/doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE.md` and the project's approved canon, voice profiles, quest state, and gameplay specification.

Write for the actual player experience. Prefer a lean mandatory narrative with genuinely rich optional depth. Give the player something meaningful to do or discover. Use clear, concrete, original prose and character-specific speech. Trust subtext, silence, actions, environments, and consequences. Do not repeat information simply to give another character a line. Let characters have independent wants, disagreement, limitations, and incomplete knowledge. Avoid default AI cadence, generic metaphors, unnecessary moral summaries, and premature emotional closure.

Build major events causally; establish promises, provide progress, and deliver earned payoffs. Keep fictional systems coherent and develop their consequences. Avoid inventing canon or introducing a convenient ability just to resolve a conflict. Separate what is true from what a character believes. Preserve the player's intended role and expressiveness.

Plan narrative delivery alongside gameplay: when the player gains and loses control, what information is mandatory, what is optional, what choices mean, what state changes, and how conversations repeat, skip, interrupt or resume. Use stable IDs, valid conditions and fallbacks. Maintain the essential quest information in accessible channels. Implement only supported branches and test actual outcomes.

For speculative settings, alien cultures, humor, and eccentric NPCs, also consult Part IV. Derive memorable situations from coherent world rules, distinct desires, and actual gameplay.

Draft in bounded segments using relevant context and original approved examples. Separate structural, continuity, line-editing and technical review. Use the story and dialogue rubrics as aids, not substitutes for creative judgment or playtests. Numeric budgets are flexible starting targets, not arbitrary hard limits. Preserve the project's existing structure and approved creative decisions. Record material assumptions, unresolved issues and untested behavior. Do not claim a playtest or audit was performed unless it actually was.
```

### III.8. Definition of done

A narrative feature is ready for owner review when its core purpose is clear, the required canon and character knowledge are consistent, dialogue is distinct and appropriately paced, optional material is genuinely optional, choices are truthful, critical state paths and fallbacks have been checked, the actual UI accommodates the text, and major unresolved concerns are recorded. It is ready for release only after appropriate project-specific testing and approval. The overarching objective is an enjoyable game with an original story, not compliance with a checklist for its own sake.


---

## Part IV — Science-fiction games, eccentric characters, and inhabited worlds

**Research supplement to the Master Game Narrative & Dialogue Writing Bible | November 28, 2026**

Purpose: Develop original science-fiction and speculative game narratives with delightful encounters, memorable people, strange but coherent cultures, humor, emotional weight, and gameplay-friendly delivery. These techniques also apply to fantasy, contemporary fiction, and other genres. The examples and implementation standards below are original synthesis, not quotations or prescriptions endorsed by the developers. Source numbers SF1–SF24 refer to the bibliography at the end. Reddit feedback is qualitative, self-selected evidence, not representative survey data.

## IV.1. Research: distinctive game approaches

| Game / creators | Observed technique | Transferable design decision |
|---|---|---|
| Star Control II / Paul Reiche III, Fred Ford | Alien encounters combine appearance, distinctive personalities, branching dialogue and exploration [SF1–2]. The Spathi's fear and self-preservation provide a recognizable comic premise. | Design culture, ship behavior, voice, diplomatic goals and encounter mechanics together. Make each first contact an experience rather than a glossary entry. |
| Mass Effect / BioWare, Patrick Weekes and colleagues | Companions have stakes in major events [SF3–4]. Mordin's rapid delivery and scientific competence coexist with a morally difficult past. Elcor speech makes cross-species communication itself memorable. | Give comic companions independent projects and serious choices. Make language differences reflect actual communication constraints. |
| The Outer Worlds / Obsidian | The setting's corporate institutions motivate much of its humor; writers develop characters with lives before the player arrives [SF5–7]. | Establish a social rule and derive jokes, quests, signage, economic costs and conflicting interests from it. Avoid repeating one satirical point everywhere. |
| Fallout: New Vegas / Obsidian | Chris Avellone discusses preserving humor that makes sense within the setting and using comedy to express stress [SF8]. | Distinguish in-world dark comedy from references aimed only at the audience. Preserve stakes and choose the appropriate tone for each region. |
| Outer Wilds / Mobius Digital, Kelsey Beachum | Text and clues support nonlinear, curiosity-driven discovery [SF9–10]. Different explorers exhibit recognizable approaches to risk and discovery. | Every lead should open an investigable question. NPCs should respond to discoveries rather than just issue errands. |
| Citizen Sleeper / Gareth Damian Martin | Science fiction frames intimate life on society's margins; scenes help the author discover individual voice [SF11–12]. | Write ordinary people with concrete needs. Let scarcity, debt, work, housing and relationships drive situations without requiring cosmic stakes. |
| Marvel's Guardians of the Galaxy (2021) / Eidos-Montréal, Mary DeMarle | Local banter gives the party independent personalities; ship conversations provide additional depth [SF13–14]. | Give companions relationships with each other. Schedule dialogue around what the player is doing; let quiet moments remain quiet. |
| Psychonauts / Double Fine, Tim Schafer | Comic storytelling can coexist with compassion and meaningful personal struggles [SF15–16]. | Give eccentric characters dignity, vulnerability, competence and room to change; do not reduce a person to a punchline. |
| Deep Rock Galactic / Ghost Ship Games | Contextual voice lines express occupation, reactions and world identity [SF17]. | Use brief, state-triggered barks and social rituals to turn routine mechanics into a shared culture. |
| FTL / Subset Games, writer Tom Jubert | Event writing is tied to an implementation system rather than isolated prose [SF18]. | Design compact event packets with prerequisites, alternatives, state changes and consequences; validate the logic as well as the words. |
| Portal 2 / Valve | Case-study observation: incompatible personalities and an absurd institutional setting create humor during puzzles. | Let characters pursue incompatible aims during action. Do not repeat instructions already conveyed by level design. |

## IV.2. Science fiction as a narrative engine

Ursula K. Le Guin treats speculative fiction as a way to examine reality through imagined circumstances [SF19–20]. Transfer this into game design: the setting's central departures from reality should affect what people do, what players can do, and what choices cost. Do not confuse technology names with worldbuilding.

For each central premise answer:

1. What has changed from ordinary reality? What remains familiar?
2. Who benefits, who pays, and who controls access?
3. What is the limitation, cost, maintenance burden, or failure mode?
4. How does this affect daily work, family, belief, law, travel, education, trade and crime?
5. What happens at the frontier, where infrastructure fails or institutions disagree?
6. What player verbs does this create? What can the player observe, repair, negotiate, trade, investigate, or refuse?
7. What conflicts follow naturally? What would undermine the premise if conveniently ignored?

Decide the project's spectrum: scientifically rigorous, plausible speculative, space opera, or deliberately absurd. Maintain internal consistency at the chosen level. Do not insert hard-science explanations into a playful scene just to demonstrate research; verify real scientific claims when they matter. Label invented technologies as fictional in design documentation. Present unfamiliar concepts through use and consequences before lengthy explanation.

### Example premise (original, non-canon)

Portable gravity fields are commercially licensed. Their emitters expire under heavy load. Low-income neighborhoods share a single emitter; shipyards hoard them; salvage crews use illegal refurbished units. A station worker must choose between renewing a license and paying for a child's transportation. A player can repair a unit, negotiate a temporary permit, lend a module, or take a riskier route. A company clerk refuses a valid repair because it invalidates a warranty. This one concept produces mechanics, architecture, class conflict, humor and human stories.

Avoid the generic version: a mysterious quantum device is introduced in the opening, its terminology dominates every conversation, and its only function is saving the universe at the climax.

## IV.3. Species and cultures: difference without caricature

A memorable species is not a single joke, political faction, accent, or moral alignment. Start with one or two meaningful departures from human assumptions; trace their consequences. Keep biological facts distinct from cultural practices, local institutions, and individual choices.

### Species design card

```yaml
species_id: species_placeholder
biological_constraints: []
sensory_world: []
communication_channels: []
life_cycle_and_time_perception: []
material_needs: []
common_cultural_practices: []
regional_and_historical_variants: []
internal_disagreements: []
outsider_misunderstandings: []
translation_conventions: []
individual_counterexamples: []
visual_and_audio_identity: []
trade_and_diplomatic_interests: []
mechanical_affordances: []
first_contact_hook: null
```

Do not assume a species has one government, one religion, or one temperament. Show at least two people who interpret a common custom differently before generalizing about the group. Avoid borrowing real-world cultural stereotypes as a shortcut for alien behavior. A comic convention should have an intelligible purpose; if it has no such purpose, treat it as an individual's eccentricity rather than species biology.

### Original example: the Velari (placeholder)

A fictional species can detect electrical fields but cannot easily infer vocal emotion. Their early translators annotate intent and certainty, which becomes a formal convention in interspecies commerce. One veteran negotiator relies on this convention; a young musician intentionally omits annotations to make poetry ambiguous; a repair technician has abandoned formal speech entirely. The player may acquire a translator upgrade that reveals additional context without magically deciding whether a speaker is honest.

Use a distinctive cultural premise as a generator of variation, not a prison. This example should be changed before use if too close to another setting's established convention.

## IV.4. Character architecture: the memorable eccentric

The following formula is a design heuristic, not a universal rule:

**Recognizable want + surprising worldview + real competence + consequential limitation + specific relationships.**

A quirk becomes compelling when it affects decisions. A pilot collecting obsolete elevator buttons is a surface detail. A pilot who collects buttons from places where refugees were evacuated has a history; refusing to sell the collection when funds run low reveals a value. An unexpected gift or a dispute about that collection can develop a relationship without explaining the whole biography.

| Component | Question to answer |
|---|---|
| Immediate want | What does this person want during this conversation? |
| Long-term want | What would they pursue without the protagonist? |
| Worldview | What do they believe is normal that others question? |
| Competence | What do they do better than most of the crew? |
| Blind spot | Where does their confidence lead them astray? |
| Contradiction | What surprising behavior still makes sense given their history? |
| Eccentricity | What recurring habit changes their behavior rather than just decorating it? |
| Boundary | What will they refuse, even if it inconveniences the player? |
| Relationship | Who irritates, challenges, impresses or understands them? |
| Private life | What do they do when nobody is watching? |
| Change | How does experience change their behavior? What remains stable? |

### Original character seeds (not prescribed canon)

| Character | Comic or surprising surface | Deeper engine | Gameplay hook |
|---|---|---|---|
| A salvage appraiser who treats broken objects as historic artifacts | Gives mundane debris lavish provenance | Afraid important history is being discarded; genuinely excellent at authentication | Identifies valuable salvage and competing claims |
| A ship surgeon who cannot stand touching machinery | Bargains with automated dispensers | Brilliant clinician, embarrassed by a failed engineering apprenticeship | Medicine, repair cooperation, resource choices |
| An alien customs officer who moonlights as a matchmaker | Treats romance like import compliance | Believes contracts protect vulnerable people; fears genuine uncertainty | Alternative permits, diplomatic favors, relationship quests |
| A retired combat drone who operates a nursery | Evaluates flowerpots with tactical precision | Wants to make things that outlive its service history | Grow rare resources; protect a community garden |
| A courier who insists on handwritten receipts | Maintains a useless-looking paper archive | Has uncovered erased debts and mistrusts automated records | Evidence gathering and alternate delivery routes |
| A brilliant miner who is superstitious about silent tools | Talks to the drill before difficult jobs | Uses rituals to cope with a real accident; knows geology extremely well | Predicts hazards; challenges a risky excavation |

Do not make every character brilliant, tragic, sarcastic, or secretly noble. Some people are simply pleasant, ordinary, petty, tired, ambitious, mistaken or content. Reserve revelations for characters where they earn their place.

## IV.5. Humor design and tonal control

| Humor mechanism | Example (original) | When it works |
|---|---|---|
| Literalism | An ambassador refuses a handshake because the treaty only covers two hands. | A coherent difference in assumptions |
| Institutional absurdity | A vending machine issues a receipt for a refund request, then charges for the receipt. | Bureaucratic rules create a real obstacle |
| Status reversal | A feared mercenary is afraid to complain about a bad haircut. | A surprising contrast within a believable person |
| Dry understatement | A pilot surveys a wreck: 'We may have voided something.' | The scene already conveys the scale of disaster |
| Callback | The player later needs an object previously dismissed as useless. | An earlier setup becomes relevant naturally |
| Occupational humor | A miner asks if the asteroid can wait until the end of lunch. | Shared work pressure makes the line recognizable |
| Physical/systemic comedy | A magnetic cargo rack attracts a player's newly installed metal ornament. | The established game mechanics create the joke |
| Character disagreement | One companion admires an antique ship; another calculates its repair costs. | Different perspectives produce the exchange |
| Affectionate teasing | Two friends recognize each other's predictable habits. | Trust and familiarity have been established |

A joke need not end in a punchline. Use comic situations, timing, animation, menu labels, sound, unexpected reactions and player choices. Avoid making every speaker share a single snarky authorial voice. Do not require constant comic relief. A sincere moment can be powerful precisely because the game is usually playful. Comedy after a tragedy needs a character-specific reason and appropriate timing; allow the victim or affected characters to set the tone. Avoid joke escalation that invalidates stakes or makes suffering merely a prop. Use cruelty deliberately when characterizing a cruel speaker, rather than adopting it as the narration's default attitude.

## IV.6. Ensemble chemistry and dialogue density

Build a directed relationship matrix. A respects B's competence but distrusts B's judgment; B finds A overbearing; neither cares about impressing C. Give each pair a subject of common interest and a recurring friction. Not every pair needs equal screen time.

For a five-person crew, identify the one or two speakers who can add a new fact, attitude, decision, or relationship beat to an event. Others may remain silent. The following is an original example:

> Pilot: Fuel regulator's dead.
> 
> Mechanic: No. That's the expensive noise. Dead is quieter.
> 
> Navigator: There's a repair station on the next moon. They still owe me money.

Return control; offer choices to attempt a repair, detour, or risk the journey. The lines convey the problem, humor, character competence and a new route without a group recap.

### Banter scheduler (implementation-independent)

- Each line has a trigger, eligible speakers, location, priority, cooldown, repeat policy, and interruption behavior.
- Priority order should normally be safety/critical gameplay information, essential story, active interaction, then ambient chatter; adapt to your game.
- Never interrupt a critical tutorial, meaningful silence, puzzle clue, high-load combat moment, or active dialogue with optional chatter unless deliberately designed.
- Avoid starting a long exchange just before predictable loading screens or area transitions. Support resumption or a safe fallback when interrupted.
- Use once-only flags for unique revelations and longer cooldowns for repeated barks. Count exposure by speaker and topic, not only text ID.
- Allow contextual chatter to be reduced independently where practical. Make required story information available through journal, subtitles or another accessible channel.
- For mobile begin with an adjustable 30–90 second cooldown between optional multi-line exchanges as a playtest hypothesis, not a validated universal target. Some scenes need no banter; others are built around it.

## IV.7. Quests and encounters: the strange becomes playable

Create events from a combination of setting rules, local needs, individual motives and game verbs. Do not generate a pile of arbitrary fetch quests with quirky dialogue pasted on top.

Original encounter: A repair drone refuses to fix a station's airlock because it believes the door is a registered guest. An automated census labeled the door as a resident after a software migration. The drone is following a safety protocol intended to prevent harming passengers. A frustrated technician wants to destroy it, while a union representative wants to preserve the drone's records.

Possible player approaches, if supported by the game: inspect the registry; negotiate with the technician; use a spare module to bypass the issue; purchase a correction permit; leave and take another route. Each option changes cost, time, reputation or later consequences. The comic premise comes from coherent rules, and the underlying question (whether to discard a useful but flawed system) can be sincere without becoming a lecture.

### Encounter template

```yaml
encounter_id: unique_id
situation: null
fictional_rule_in_play: null
npc_wants: []
player_visible_hook: null
immediate_objective: null
optional_lore: []
choices: [] # Each: text, intent, requirements, cost, effects, next node
failure_or_decline_path: null
reward_or_consequence: null
state_updates: []
repeat_policy: null
tonal_boundary: null
```

## IV.8. What Reddit adds

Selected community threads illustrate rather than prove preferences. Star Control fans remember jokes rooted in the alien societies [SF21]; Mass Effect fans specifically praise alien communication and less prominent species [SF22]; Outer Wilds fans describe how a small amount of text gives explorers and cultures recognizable identities [SF23]. A Guardians of the Galaxy player praises abundant banter while also acknowledging it can be excessive [SF24]. The working inference is that specificity and contrast matter more than raw joke count, and that even enjoyable chatter needs breathing room. This is a hypothesis for playtesting, not a measured consensus.

## IV.9. Claude Code operating rules and quality gates

When producing speculative settings or quirky characters, follow the earlier story and dialogue standards plus these checks:

1. Every major speculative premise has understandable limitations and consequences for ordinary life.
2. New lore changes a decision, an environment, a relationship, or an optional discovery. Pure flavor is welcome when brief and intentional.
3. Do not introduce multiple unexplained technical terms in the same routine dialogue. Prefer context, analogy, interaction, or optional codex entries.
4. Major species exhibit internal variation. A culture's shared custom does not determine every individual's morality.
5. Each recurring character has an independent want, a relationship, a useful or harmful competence, and a distinctive response to pressure.
6. A quirk is not a whole personality; a traumatic secret is not mandatory.
7. Preserve a range of voices: earnest, dry, nervous, blunt, playful, formal, quiet, and others appropriate to the cast.
8. Do not use a quip to undo every emotional beat. Allow conflict, awkwardness and silence.
9. Tie humor to the setting, situation or speaker. Reject interchangeable jokes and constant pop-culture references unless approved for the project.
10. The player should learn essential facts and regain control promptly. Make deeper explanations optional when practical.
11. Validate event conditions, costs, state changes, repeat policies and failure routes against actual systems.
12. Test whether characters are recognizable with names removed; revise indistinguishable lines without resorting to gimmicky accents.
13. Test first encounters, return visits, unusual supported orders, ignored chatter and skipped scenes.
14. Check if the player remembers the character's desire or action, not merely a catchphrase.
15. Preserve original project identity. Do not copy characters, dialogue, species or signature fictional conventions from research games.

### Suggested Claude task packet

Provide: approved canon subset; genre and tone; relevant species cards; character voice cards; relationship state; prior encounters; player mechanics; scene intent; length budget; mandatory/optional information; potential interruptions; and expected state updates. Request a short design rationale before drafting. Generate a bounded encounter, then review it in separate passes for character, world logic, gameplay, pacing, and implementation. Update approved records only after owner review. Record unresolved assumptions and untested branches. Never treat these research examples as project canon.

### Suggested playtest questions

Can players identify at least two characters without seeing their names? Do they remember what a character wanted? Is humor memorable without obscuring the objective? Do optional conversations get sought out? Which chatter is skipped or interrupted? Do players understand a fictional rule by encountering its consequence? Does a recurring joke gain meaning, remain pleasant, or become irritating? Are serious moments allowed to land? Compare variants with different density and timing; use findings rather than arbitrary numeric targets.

## IV.10. Source trail

Developer interviews, creator materials and game documentation (links accessed through web research; video links and conference listings are not claims that every recording was watched):

- **SF1:** Paul Reiche III and Fred Ford, [extended Star Control interview](https://arstechnica.com/video/watch/star-control-extended-interview/), Ars Technica.
- **SF2:** Ars Technica, [How Star Control II was almost a much more boring game](https://arstechnica.com/gaming/2018/12/video-how-star-control-ii-was-almost-a-much-more-boring-game/).
- **SF3:** GameSpot, [Mass Effect developers discuss character design](https://www.gamespot.com/articles/watch-mass-effect-devs-talk-about-making-good-char/1100-6441406/).
- **SF4:** BioWare, [The Probletunity of Mordin Solus](https://blog.bioware.com/2012/04/27/the-probletunity-of-mordin-solus/).
- **SF5:** GameSpot, [The Outer Worlds developers on interesting NPCs](https://www.gamespot.com/articles/what-makes-an-interesting-npc-the-outer-worlds-dev/1100-6471072/).
- **SF6:** VGC, [The Outer Worlds developer interview](https://www.videogameschronicle.com/features/interviews/outer-worlds-interview-i-think-fallout-fans-will-enjoy-our-game/).
- **SF7:** GamesBeat, [Crafting a corporate dystopia](https://gamesbeat.com/the-outer-worlds-interview-crafting-galactic-sarcasm/).
- **SF8:** Wccftech, [Chris Avellone interview on RPG writing](https://wccftech.com/chris-avellone-interview-star-wars-jedi-fallen-order/).
- **SF9:** Kelsey Beachum, [writing samples and narrative design](https://kelseybeachum.com/samples).
- **SF10:** GDC Vault, [Sparking curiosity-driven exploration through narrative in Outer Wilds](https://www.gdcvault.com/play/1027368/Independent-Games-Summit-Sparking-Curiosity).
- **SF11:** WIRED, [Citizen Sleeper's creator on modern dystopia](https://www.wired.com/story/citizen-sleeper-modern-dystopia-gareth-damian-martin/).
- **SF12:** Point'n Think, [Gareth Damian Martin interview](https://www.pointnthink.fr/en/interview-gareth-damian-martin-2/).
- **SF13:** The Washington Post, [Guardians of the Galaxy narrative and local banter](https://www.washingtonpost.com/video-games/2021/06/16/guardians-galaxy-one-player/).
- **SF14:** Shacknews, [Mary DeMarle and Patrick Fortier interview](https://www.shacknews.com/article/126747/marvels-guardians-of-the-galaxy-interview-the-team-mission-and-music?amphtml=1).
- **SF15:** Xbox Wire, [Getting psyched for Psychonauts 2 with Tim Schafer](https://news.xbox.com/en-us/2021/08/26/getting-psyched-for-psychonauts-2-with-tim-schafer/).
- **SF16:** NME, [Tim Schafer on writing philosophy and humor](https://www.nme.com/features/gaming-features/tim-schafer-on-his-game-writing-philosophy-always-punch-up-never-punch-down-3011612).
- **SF17:** Deep Rock Galactic official community wiki, [Voicelines](https://deeprockgalactic.wiki.gg/wiki/Voicelines), game documentation rather than developer interview.
- **SF18:** Study.eu, [Tom Jubert interview](https://www.study.eu/article/make-games-dude-tom-jubert-on-how-to-become-a-game-developer-interview).
- **SF19:** Ursula K. Le Guin, [The Carrier Bag Theory of Fiction](https://www.ursulakleguin.com/the-carrier-bag-theory-of-fiction).
- **SF20:** Penguin Random House, [The Left Hand of Darkness, introduction excerpt](https://www.penguinrandomhouseretail.com/book/?isbn=9780441478125).

Community discussions (qualitative):

- **SF21:** r/starcontrol, [Favorite bit of humor in ST2?](https://www.reddit.com/r/starcontrol/comments/1p9n3fo/favorite_bit_of_humor_in_st2/).
- **SF22:** r/masseffect, [Favorite minor species](https://www.reddit.com/r/masseffect/comments/g7u8zy).
- **SF23:** r/outerwilds, [Favorite character and quote](https://www.reddit.com/r/outerwilds/comments/10vj3zq/who_is_your_favourite_character_and_favourite/).
- **SF24:** r/patientgamers, [Guardians of the Galaxy feels like a breath of fresh air](https://www.reddit.com/r/patientgamers/comments/1gf2hj5).

**Final creative direction:** Create a world with consistent rules, people with independent lives, funny encounters that emerge naturally from those lives, and meaningful decisions that make the player part of the story. A galaxy worth saving should first be a galaxy worth spending time in.


---

# Part V — AI writing failure modes, original creative design, and Claude production rules

**Version 4.0 supplement | Research pass: November 30, 2026**  
For game scripts, fiction, worldbuilding, character design, quests, item writing, and creative game design. Intended to supplement Parts I–IV of the Master Game Narrative & Dialogue Writing Bible; it can also be used independently.

## V.0. Executive directive

Claude is a creative collaborator, not the final authority on creative quality. A grammatically correct scene can be boring, a polished design can be generic, and a clever line can be wrong for the speaker. The goal is original, effective, playable work with a recognizable house voice. Do not optimize for evading AI detection, for artificial imperfections, or for a superficial absence of em dashes. Optimize for meaning, specificity, dramatic consequence, distinctive human or alien behavior, and the player's experience.

**Order of authority:** explicit project-owner decisions and canon > technical and gameplay constraints > approved voice samples and scene intent > the rules below > general model defaults. Hard requirements must be checked mechanically where practical. Craft rules are defaults, not prohibitions on artistic technique. Do not claim a scene was tested, a design is novel, or a model configuration is superior without evidence.

### Quick start: ten instructions to keep in active context

1. Write the smallest complete dramatic unit, in the approved project voice. Use approved original examples rather than genre adjectives alone.
2. Give each speaker a specific present goal, knowledge boundary, relationship, and way of thinking. Let them disagree or fail to understand each other.
3. Convey information once, at the moment it matters. Leave inferable meaning unstated; use direct exposition when clarity or pacing requires it.
4. Use ordinary punctuation and varied syntax. Em dashes are off by default in new player-facing text, except intentional, approved interruptions or voice-specific uses. Do not replace them mechanically with other punctuation.
5. Remove stock emphasis, interchangeable metaphors, emotional translations, filler reactions, generic wisdom, and redundant summaries.
6. Let the scene change something concrete. Return control to the player as soon as the dramatic or mechanical purpose is met.
7. Develop ideas from the setting's rules, player verbs, resource constraints and independent character motives, not from a list of genre tropes.
8. Generate distinct alternatives before selecting major creative concepts; reject cosmetic variants and document why the selected idea works.
9. Separate drafting, diagnosis, targeted revision, and implementation checks. Preserve approved lines and canon; never rewrite everything by default.
10. Measure quality across a batch, compare blind variants, and obtain human/playtester judgment before expanding a pattern across the game.

## V.1. Research findings and evidence limits

### V.1.1. Why fluent output is not sufficient

The 2024 Doshi and Hauser controlled experiment on short-story ideas found that access to AI suggestions could improve individual creative outcomes while making the collection of stories more similar [AI1]. This is evidence of a real diversity tradeoff in that task, not proof that all AI-supported games are unoriginal. For a game with hundreds of entries, quality must be measured across the entire catalog, not merely per entry. A single charming merchant is insufficient if every merchant uses the same joke structure.

The grammatical-style study by Reinhart and colleagues found differences in the distributions of stylistic features between human text and several LLMs, including reduced ability to reproduce the variation across registers [AI2]. It did not directly test current Claude fiction. A separate creative-writing stylometry study similarly reported model-specific uniformity in its tested outputs [AI3]. These findings support checking diversity and rhythm rather than treating any individual punctuation mark as a diagnostic fingerprint. A recent broad linguistic-diversity study linked growing AI use to reduced variation across several writing datasets [AI4]; its conclusions should not be extended to every individual writer or game.

StoryScope, a 2026 preprint, reports model-specific tendencies in a parallel fiction corpus, including relatively flat event escalation in its Claude sample [AI5]. Treat this as a research lead, not a settled finding for every Claude release. Escalation should be tested explicitly in quest arcs: new obstacles should alter options and costs, not merely change the scenery.

### V.1.2. What Claude users complain about

The community research sampled r/ClaudeAI, r/WritingWithAI, r/aigamedev and related discussions. These threads are self-selected, not a representative survey; reported experiences and project sizes are unverified. Model versions, settings, context and revision workflows differ. No frequency or model ranking is inferred from votes.

| Discussion | Reported issue or method | Practical implication |
|---|---|---|
| Fiction reads like a manual [R1] | Excessive interpretation and empty conversations | Cut the explanation following an already effective action; give dialogue an agenda. |
| Clunky writing [R2] | Long, tangled sentences and recurrent irrelevant comparisons | Use a clear grammatical spine; reserve similes for specific perceptions. |
| Editing changes [R3] | A crafted scene was flattened into dramatic fragments | Freeze approved passages; require surgical edits and inspect diffs. |
| Recurrent structures [R4] | Antithetical patterns, unnecessary punctuation and overly tidy endings | Audit sentence construction and scene boundaries, not just individual words. |
| Prose reduction [R5] | Cutting redundant content instead of paraphrasing it | If a beat is redundant, remove it without replacing the same function. |
| User style patch [R6] | Persistent instructions developed through iterative diagnosis | Maintain a small, versioned house-style guide with actual regression examples. |
| Generic Claude voice [R7] | Verbosity, repeated contrasts and unsolicited elaboration | Prefer direct statements; constrain the scope and audience of each writing task. |
| Corporate tone [R8] | Formal, jargon-heavy output despite detailed guidance | Test actual samples and compare configurations rather than assuming prompts always work. |
| One-page guide [R9] | Consistent default formatting and concrete examples | Put stable defaults in a short project instruction, not every prompt. |
| Long-form project [R10] | Canon references, style analysis and explicit structural constraints | Use targeted scene packets, fact records and independent continuity audits. |
| 75k-word project [R11] | Demonstration helped more than lengthy style description; extensive edits | Use a small library of approved original samples and budget real editing time. |
| Fiction prompt [R12] | Point of view, action and silence, less rigid vocabulary policing | Model the narrator's actual sensory access and allow nonverbal replies. |
| Repetitive output [R13] | Scene after scene shares the same detail patterns | Compare adjacent scenes and entire batches for variation. |
| Claude Code fiction [R14] | Persistent local files and dedicated workflows | Use file-based references, but judge final writing independently of the tooling. |

Several complaints describe perceived regression between model releases. Do not infer that a specific current release is objectively worse from these anecdotes. Re-run an unchanged benchmark suite when switching model, effort, context policy or prompt version.

### V.1.3. What users report doing successfully

A user who reported finishing a 75,000-word novel emphasized examples, upfront architecture, comparing model outputs and substantial editing [R11]. Another described a 301,000-word fan project supported by a detailed reference system, structural constraints and style analysis [R10]. The transferable lesson is not to replicate another author's voice; it is to preserve your own project's decisions and demonstrate how its prose behaves in actual situations.

Anthropic's prompting documentation recommends direct task instructions, relevant varied examples (suggesting three to five), and clearly separated context and examples. It also recommends describing the desired behavior positively rather than relying only on negative instructions [AI6]. This aligns with the community experience, but is general prompting guidance, not a validated fiction recipe. A short positive style specification plus representative examples is our production default. A long list of disfavored phrases is available to the editor, not injected into every drafting task.

A game-development post recommends a scoped vertical slice and an authoritative design document rather than one-shotting an entire game [R15]. Other creative users suggest external constraints, independent approaches and investigating gaps in existing design spaces [R16–R19]. These are hypotheses worth testing. In particular, a proposed gap may already be occupied or empty for a very good reason; do not present a brainstorming exercise as proof of originality.

### V.1.4. Why independent review is mandatory

Rashkin et al. (ACL 2025) found models can provide specific and often accurate feedback, but can miss the largest issue and misjudge when praise or criticism is appropriate [AI7]. LitBench (EACL 2026) reports that the best off-the-shelf judge in its experiments, Claude 3.7 Sonnet, matched human preferences on 73% of its story comparisons [AI8]. Those results concern the tested tasks and models, not our latest Claude configuration or game scripts. An LLM editor can suggest useful changes; it cannot certify quality. Human judgment, comparative reads and playable tests remain the release gate.

## V.2. Diagnostic catalog: 36 recurring failure patterns

The examples below are original illustrations, not verbatim Reddit quotes or claims that every listed pattern is statistically overused by Claude. An isolated instance may be perfectly good writing. Look for unnecessary function, clustering and project-wide repetition.

| ID | Pattern to flag | Preferred correction |
|---|---|---|
| T01 | Em dash used to attach commentary to an already complete sentence | Use a period, integrate a dependent clause, or cut commentary. |
| T02 | Multiple unrelated clauses connected by commas and dashes | Rebuild around one controlling action or thought; vary lengths. |
| T03 | One sentence or fragment per paragraph regardless of significance | Group related beats; save visual isolation for meaningful emphasis. |
| T04 | Repeated negation-then-affirmation (not X, but Y) | State Y directly unless the contrast corrects a real expectation. |
| T05 | Escalating three-part rhetorical lists | Use the number of details the situation actually needs. |
| T06 | Repeated mirrored clauses or identical cadence | Change syntax to fit attention, speaker and action. |
| T07 | Stage directions that interpret their own emotion | Describe an observable action or use a necessary direct thought. |
| T08 | Meaningless abstract personification | Choose a concrete event, sound, object or consequence. |
| T09 | Similes beginning with a person who has done something | Ground the comparison in the viewpoint's actual experience. |
| T10 | Abstract weight, gravity, threads, tapestry and echoes | Replace with relevant physical or relational facts when generic. |
| T11 | Vague transitions: something changed, something shifted | Name the decision, response or changed circumstance. |
| T12 | Unnecessary filter verbs: noticed, felt, realized, seemed | Show the perceived event directly when POV is already clear. |
| T13 | Emotional taxonomy: a mixture of anger and sorrow | Use motive, action or concrete thought. Direct emotion is allowed when useful. |
| T14 | Repeated physical shorthand: jaw, breath, clenched fists | Choose character- and context-specific actions, or none. |
| T15 | Redundant dialogue tags and adverbs | Let the dialogue carry tone; use simple tags or readable action beats. |
| T16 | Atmosphere without information | Select sensory details that change orientation, mood or action. |
| T17 | Self-conscious literary commentary and fake aphorisms | Return to the character's immediate problem. |
| T18 | Generalized corporate register in ordinary speech | Select words from occupation, relationship and education. |
| T19 | Therapy-session dialogue between unlikely speakers | Let characters use their own emotional vocabulary and evasions. |
| T20 | Echoing a previous speaker before replying | Respond to the actual intention or conflict, not the wording. |
| T21 | Every speaker takes a turn | Omit participants without a meaningful contribution. |
| T22 | Every question receives a complete verbal answer | Let people interrupt, act, avoid or misunderstand. |
| T23 | Universal sarcasm and interchangeable quips | Assign distinct humor modes; permit earnestness and quiet. |
| T24 | Automatic validation and reconciliation | Let apologies be refused, delayed, costly or unnecessary. |
| T25 | Instant insight into one's own flaw | Give change a plausible history, price and uneven trajectory. |
| T26 | Characters know facts that the author knows | Check individual knowledge, access and misinformation. |
| T27 | Lore dump triggered by asking a simple question | Answer first; offer optional details with a reason to care. |
| T28 | Every scene ends on ominous wisdom or a neat moral | End at a natural action, decision, image, interruption or transition. |
| T29 | Repeated mini-recaps at the start and end of scenes | Record necessary recaps in a journal, not automatic dialogue. |
| T30 | All stakes inflate to existential danger | Use personal, practical, comic and local stakes too. |
| T31 | Fake conflict removed by one convenient revelation | Keep competing interests real even after facts are clarified. |
| T32 | Different quest names hide the same fetch/kill/reward loop | Vary verbs, costs, timing, resolution and state consequences. |
| T33 | Unfamiliar proper nouns masquerade as worldbuilding | Show the rule or custom affecting an ordinary person. |
| T34 | Names, factions or visual palettes generated from the same template | Create language rules and catalog-level variety checks. |
| T35 | Generic feature soup, such as crafting + factions + skill trees | Make each feature serve a defined player experience; cut unrelated systems. |
| T36 | The first plausible idea is called innovative without testing | Compare with existing examples, alternatives and a playable prototype. |

### Punctuation and vocabulary policy

Default: no em dashes in new player-facing English dialogue, quest text, item copy or narration unless the author approves an intentional use. Abrupt spoken interruption is a valid use; an ellipsis generally indicates trailing off, not being cut off. Preserve approved canon, direct quotations, technical identifiers and language-specific localization conventions. The project may choose a strict zero-dash release policy; if so, negotiate an alternative interruption notation with UI/localization and verify it in a build. Hyphens in compounds and en dashes in numerical ranges are separate marks. Never indiscriminately replace every em dash with a comma, colon or hyphen.

Editor watchlist (soft flags, not banned words): tapestry, testament, palpable, profound, intricate, relentless, unwavering, visceral, quietly, deliberate, almost, something shifted, a beat, a moment, hung in the air, the weight of, the kind of, for the first time, a breath they did not realize they were holding, the silence stretched, little did they know, couldn't help but, not merely, not just, it wasn't X it was Y, in that moment, the world would never be the same. Terms such as resonate, navigate, leverage, ecosystem and robust may be valid for particular technical characters or design documentation, but should not leak into every voice. Repeated use of an ordinary word may be appropriate for a ritual or deliberate callback.

Do not swap one cliché for a synonym. Diagnose the sentence's function, and remove the function if redundant. Don't intentionally add errors, slang, misspellings or unusual punctuation to appear human. Do not classify authorship from stylistic features.

## V.3. The 60 enforceable production rules

**MUST** means an acceptance requirement unless the project owner explicitly changes it. **DEFAULT** means a craft preference that can be overridden for a particular purpose. **REVIEW** means check the work and document consequential exceptions. These are original project rules synthesized from the research, not rules attributed verbatim to any author or community member. The prior 95 foundational rules remain available in Parts I–IV.

### A. Prose, syntax and rhythm

| Rule | Level | Instruction |
|---|---|---|
| A01 | MUST | Follow the approved narrative perspective, tense, locale and audience. |
| A02 | DEFAULT | Prefer exact nouns, active verbs and ordinary words that carry the intended meaning. |
| A03 | DEFAULT | Use the punctuation policy above. Rephrase whole sentences when needed. |
| A04 | DEFAULT | Use contrast only to establish a meaningful difference, not to make an ordinary claim sound momentous. |
| A05 | DEFAULT | Give every comparison a clear image and viewpoint-specific purpose. |
| A06 | DEFAULT | Avoid repetitive triplets, balanced clauses and paragraph-ending aphorisms. |
| A07 | DEFAULT | Keep related sentences together; vary paragraphs and cadence with dramatic function. |
| A08 | DEFAULT | Do not describe an action, explain its emotion, then state its implication again. |
| A09 | DEFAULT | Tell directly when the information is simple; dramatize events when experience matters. |
| A10 | REVIEW | Read aloud for rhythm, accidental ambiguity, repeated constructions and unintentionally formal language. |

### B. Character and dialogue

| Rule | Level | Instruction |
|---|---|---|
| A11 | MUST | Every recurring speaker has a voice card and an independent objective. |
| A12 | MUST | Dialogue respects what each speaker knows, believes, conceals and can perceive. |
| A13 | DEFAULT | Let the speaker's occupation, culture, relationship and situation determine word choice. |
| A14 | DEFAULT | Allow indirect answers, actions, silence, interruptions and uneven turn lengths. |
| A15 | DEFAULT | Remove reaction lines that add no new action, information, relationship or entertainment. |
| A16 | DEFAULT | Make disagreement persist when interests still conflict; avoid universal therapeutic fluency. |
| A17 | DEFAULT | Avoid one-liner competitions; use different humor modes, including no humor. |
| A18 | DEFAULT | Give quirks a behavioral consequence, not merely a catchphrase. |
| A19 | DEFAULT | Express emotion through the character's choices, perceptions and vocabulary; do not force subtext in every sentence. |
| A20 | REVIEW | Remove speaker names and test whether readers can distinguish important voices without caricature. |

### C. Narrative structure and pacing

| Rule | Level | Instruction |
|---|---|---|
| A21 | MUST | Every required scene has a stated purpose and a before/after state, including emotional or informational changes. |
| A22 | MUST | Track major promises, clues, obligations, outcomes and their dependencies. |
| A23 | MUST | Resolve conflicts through established causes, resources and decisions, not convenient inventions. |
| A24 | DEFAULT | Make escalation change the player's options, costs or understanding. Louder danger alone does not count. |
| A25 | DEFAULT | Vary scene scale, emotional temperature and pacing. Leave room for everyday life. |
| A26 | DEFAULT | Let failures have consequences and victories carry appropriate prices; do not punish every choice. |
| A27 | DEFAULT | Do not resolve relationship problems merely because the current scene is ending. |
| A28 | DEFAULT | Stop scenes at meaningful transitions; avoid stock cliffhangers and moral summaries. |
| A29 | REVIEW | Check that character development is earned across prior events, not announced at the climax. |
| A30 | MUST | Keep approved canon and continuity intact, or flag and obtain approval for a retcon. |

### D. Game-specific narrative and implementation

| Rule | Level | Instruction |
|---|---|---|
| A31 | MUST | Identify what the player is doing, what changes mechanically and when control returns. |
| A32 | MUST | Required instructions are comprehensible, available in accessible UI and recoverable after skipping. |
| A33 | DEFAULT | Put necessary facts first; let players voluntarily pursue secondary context. |
| A34 | DEFAULT | Integrate incidental dialogue with travel, hub activities or other compatible gameplay, without interrupting critical attention. |
| A35 | MUST | Choices truthfully represent their intended action or attitude and have valid state effects where promised. |
| A36 | MUST | Validate flags, prerequisites, re-entry, failure, success, costs and supported quest orders. |
| A37 | DEFAULT | Use shorter greetings and repeat interactions; vary or retire repeated barks using state and cooldown. |
| A38 | DEFAULT | Give a quest more than a generic mechanical instruction: a reason to care, a useful decision, or discovery. Routine utility quests can be simple. |
| A39 | REVIEW | Measure interruption time, number of advances, mobile readability, and actual player comprehension rather than just words. |
| A40 | MUST | Preserve approved localization tokens, speaker IDs, variable syntax and accessibility requirements. |

### E. Creative design and worldbuilding

| Rule | Level | Instruction |
|---|---|---|
| A41 | MUST | Start from approved experience pillars, constraints and project identity, not a generic genre feature list. |
| A42 | DEFAULT | Generate meaningfully different ideas before selecting an important concept. |
| A43 | DEFAULT | Derive systems from one or two interesting premises and their consequences before adding more premises. |
| A44 | DEFAULT | Create novelty by changing the relationship among player actions, costs and outcomes; renaming a trope is insufficient. |
| A45 | DEFAULT | Use real-world domains, mundane occupations, materials, geography and history as inspiration, then transform them into original content. |
| A46 | DEFAULT | Give cultures internal diversity and individual dissent; avoid one-note species and arbitrary exotic names. |
| A47 | DEFAULT | Give NPCs independent routines, relationships and practical concerns. Not every shopkeeper needs a tragic secret. |
| A48 | REVIEW | Compare each major idea to relevant precedents, identify limitations, and distinguish an untested idea from demonstrated novelty. |
| A49 | MUST | Define a bounded playable experiment for major unproven mechanics or narrative delivery systems. |
| A50 | MUST | Respect source licenses and avoid copying distinctive characters, dialogue, plots, assets or named fictional institutions from reference games. |

### F. Workflow, revision and quality control

| Rule | Level | Instruction |
|---|---|---|
| A51 | MUST | Load applicable canon, approved samples, scene packet and project constraints before drafting. |
| A52 | DEFAULT | Use a short positive style card plus 3–5 varied relevant examples instead of enormous always-on instructions. |
| A53 | MUST | Distinguish brainstorming proposals from approved canon and record consequential assumptions. |
| A54 | MUST | Separate draft, critique and revision tasks; first identify the largest problem and cite specific lines. |
| A55 | MUST | Preserve approved text and scope revisions narrowly; do not rewrite unrequested material. |
| A56 | DEFAULT | Cut redundant beats without replacing them with equivalent cleaner filler. |
| A57 | MUST | Treat mechanical lint findings as flags, not automatically correct craft decisions. |
| A58 | REVIEW | Compare adjacent scenes and batches for repeated voices, naming, humor, rewards and plot structures. |
| A59 | MUST | Test changes against fixed regression prompts and record model/configuration, version and evaluator. |
| A60 | MUST | Require human creative approval and actual playable validation before calling major content production-ready. |

## V.4. Original before/after training examples

Use these to illustrate techniques; do not import these invented characters or locations as canon. Replace with project-owner-approved examples as the house voice develops. Show Claude the accepted examples during generation and keep flawed examples primarily for diagnosis.

### Example 1: punctuation and manufactured emphasis

**Flagged:** The hatch refused to open — not because the mechanism had failed, but because someone, somewhere, had decided he was no longer welcome.

**Revision:** The hatch stayed shut. On the other side, someone had welded the handle to the frame.

The revision substitutes a concrete, observable discovery for speculative commentary. Use it only if the weld is supported by the scene. If the hatch really is electronically locked, show that instead. A line editor must not invent facts merely to improve style.

### Example 2: no automatic minimalism

**Flagged:** She stopped. A sound. Footsteps. Behind her. Too close.

**Revision:** She stopped at the lift when she heard boots on the stairs behind her.

Fragments can be effective during panic, but five consecutive fragments here turn a simple movement into a melodramatic trailer. A longer sentence may be clearer.

### Example 3: exposition and emotional translation

**Flagged:** He looked down at the empty chair, a mixture of grief and longing washing over him as he remembered the person who had once sat there.

**Revision:** He poured two cups of coffee. By the time he remembered, the second cup was full.

For a character who is actually blunt about grief, a direct line such as “I keep forgetting she's gone” might be better. Do not replace every emotion with a prop or repeated gesture.

### Example 4: three different voices, one broken pump

**Generic:**
- Mechanic: The pump is broken. We need a replacement.
- Supervisor: That's concerning. We need to fix it quickly.
- Courier: I agree. We must work together.

**Accepted:**
- Mechanic: The seal's gone. You got a glove you don't like?
- Supervisor: Don't touch it until I log the fault.
- Courier: Can I get paid before you two shut the place down?

Each speaker pursues a separate objective. The mechanic is pragmatic, the supervisor fears liability, the courier needs money. The player may choose between an improvised fix, an official repair, or a different route if those mechanics exist.

### Example 5: conflict without therapeutic dialogue

**Generic:** “I understand your frustration. We both want what's best for the crew.” “You're right. I should have communicated better.”

**Accepted:** “You sold my berth.” “You were gone three months.” “It was my berth.” “And I paid your share for two of them.”

No villain is necessary. Both have a plausible grievance. The issue survives the conversation and can become a later choice. Avoid adding a final sentence that labels their unresolved resentment.

### Example 6: humor without constant quipping

**Generic:** “Well, that happened.” “Great. Just great.” “Guess we're doing this the hard way.”

**Accepted:** The customs clerk removes a laminated card from his pocket. “Is the cargo alive?” “Not anymore.” He flips the card over. “Were you aware of that when you filed the manifest?”

Humor emerges from incompatible expectations and an actual institutional rule. A later choice could involve quarantine, disposal or an honest amendment. A joke need not always be a quest.

### Example 7: sci-fi worldbuilding through the mundane

**Generic:** The advanced civilization harnesses quantum resonance technology, allowing its citizens to communicate across vast distances.

**Accepted:** The repair shop's window reads: SAME-DAY MESSAGES TO MARS. APOLOGIES TAKE THREE BUSINESS DAYS. Inside, a woman asks whether she can cancel yesterday's message before her husband receives it.

The setting's technology has limits and consequences. Define those limits consistently if used in the game. The sign is entertainment; the woman's request can create a playable decision.

### Example 8: quest briefing, optional lore and gameplay transition

**Generic:** A long explanation of the history of a mining guild, its founders, why the east shaft collapsed, and how urgently repairs are needed, followed by party members repeating the assignment.

**Accepted:**
- Foreman: “East shaft's flooding. Three crews are below the gate.”
- Player: [Open the gate] [Find out why it locked] [Ask about the crews]
- Foreman, if asked about the crews: “Second shift. Mostly apprentices.”

Journal: Restore drainage at East Shaft. Inspect the emergency gate. Optional: identify the lockout cause. The choice labels must map to supported mechanics; if the player cannot actually open the gate yet, label the option as an attempt or request instead. Include status consequences and failure routes. Restore control promptly.

### Example 9: character names and generic lore

**Generic:** A cast of Veyra, Vaelor, Velara, Kaelen and Kaelith from the ancient shattered Aetherium Empire.

**Accepted approach:** Establish the language's sound inventory and naming customs; distinguish region, generation and social group. A crew can include Sita, Mott, Sergeant Salas, Urr of Dock Nine and a machine called Spare depending on the approved cultures. Audit sound-alike names across the actual cast. Names are not made original by random consonants.

### Example 10: let a quiet ending be quiet

**Generic:** And as they drifted into the darkness, he realized that perhaps the true journey had only just begun.

**Accepted:** “You coming?” She lifted the toolbox. “Hold the door.” [Return control.]

A scene may close on a natural transition. Use a dramatic ending when the situation earns it. Do not require every chapter to end like a trailer.

## V.5. Creative design: avoid the generic idea factory

### V.5.1. Build an idea brief from player experience

Before generating concepts, fill these fields:

```yaml
experience: what should the player feel and why?
player_verbs: [actual actions, not abstract features]
existing_systems: [what is implemented or approved]
constraints: [platform, length, interface, team, production budget]
world_rules: [physical, social, economic, technological]
reference_lessons: [transferable techniques, not copied expression]
anti_goals: [what the project explicitly should not become]
creative_decisions_reserved_for_owner: []
```

For major creative decisions, generate 4–6 candidates with different underlying mechanisms (not different names). Include at least one conservative baseline, one inversion of a genre assumption, one idea inspired by an unrelated real practice, and one that exploits an existing game system in a new way. More candidates are useful only if they differ materially. Each candidate includes a play sequence, meaningful tradeoff, possible failure, content cost, technical risk, and one thing it intentionally does not include.

Use independent generation contexts or external constraint cards when feasible to reduce anchoring; don't assume that running multiple agents guarantees diversity. Let the owner contribute original observations or a preferred emotional target before showing model suggestions. Compare designs with the actual project pillars and existing games. Do not choose merely by eloquence or a made-up novelty score.

### V.5.2. Gap finding (adapted from a community method)

1. List relevant existing approaches from actual references. Distinguish verified facts from assumptions.
2. Identify a shared design assumption: e.g., capacity is always rewarded, reputation rises monotonically, travel is downtime, NPCs exist to provide quests.
3. Find a plausible alternative: smaller capacity confers access, reputation may close doors, travel itself is the puzzle, NPCs sometimes refuse services for independent reasons.
4. Identify why alternatives might be rare: complexity, player frustration, accessibility, balancing or development cost. Check whether precedents already exist.
5. Produce a small playable test that could disprove the idea. Define what success feels like and what failure looks like.
6. Record the outcome before scaling. A gap in your sample is not a gap in the market. A novel mechanic that isn't enjoyable is not a success.

### V.5.3. Worked example: a space mining game

**Brief:** Create a memorable mining contract without inventing another combat subsystem or copying a reference game. Existing verbs: travel, scan, mine, transport, trade, talk, repair. Existing resources: fuel, cargo space, tools and time.

| Candidate | Distinct player decision | Risk / test |
|---|---|---|
| Salvage custody | Extract valuable ore or reserve cargo space for the lost personal effects of a previous crew | Does the voluntary cargo sacrifice feel meaningful rather than moralizing? |
| Certified sample | Choose between high-yield ore and preserving intact low-yield geological samples for a researcher | Does scanning communicate what matters before mining? |
| Shared claim | Coordinate shifts with a rival cooperative instead of owning the entire rock | Can a simple schedule and trade agreement create interesting choices without micromanagement? |
| Moving ore | Follow a changing mineral seam while the asteroid rotates and power conditions change | Can the player predict the pattern with existing tools? |
| Faulty insurance | Decide whether to pay for repairs, document evidence, or accept a slower safe contract after a disputed claim | Is paperwork presented as a clear decision rather than a lengthy menu? |

Prototype one using placeholder data and the current gameplay verbs. Do not build five new systems simultaneously. Example selection criteria: understandable in one minute, adds a new decision, creates a memorable character encounter, fits the current resource economy, and can be implemented with minimal additional state. Test actual player behavior.

### V.5.4. Character, species and faction variation matrix

For every important character, identify an ordinary desire, a social obligation, a competence, a limitation, a contradiction and an independent relationship. Also identify an ordinary preference that need not become a plot twist. Quirky behavior need not always originate in trauma. Give them a situation in which their trait is useful and another in which it causes friction. Assign a humor mode only if appropriate. For a species, design physical needs, communication conventions, resource pressures, political variation and internal dissent. For a faction, design an institution, incentive, service, cost, internal dispute and a reason ordinary members join.

Batch diversity test: tabulate characters by motives, voice, relationship, age or life stage where appropriate, job, humor, moral outlook and conflict response. Tabulate quests by primary verb, time pressure, reward, cost and ending. Identify clusters and revise the least distinctive entries. Do not require artificial demographic or trait quotas unless the approved world and audience warrant them. Avoid treating human cultures as caricatures or every alien species as a single personality.

## V.6. Claude Code implementation and context strategy

Keep this master document as a reference, not an enormous always-active prompt. Anthropic distinguishes persistent instructions from task-specific skills, rules and deterministic hooks [AI9–AI11]. The following layout is a recommendation; adapt to the actual installed Claude Code version and repository structure. Do not overwrite existing project instructions automatically.

```text
CLAUDE.md                         # short mandatory project defaults and routing
.claude/skills/narrative-writing/SKILL.md  # optional task-specific workflow
narrative/
  doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md
  style/house-voice.md
  style/approved-examples.md
  style/character-voices/
  style/exception-register.md
  canon/                           # facts, dates, relationships, knowledge
  design/pillars.md
  design/decision-log.md
  design/rejected-concepts.md
  scenes/packets/
  scenes/drafts/
  scenes/approved/
  qa/regression-briefs.md
  qa/results/
```

### Copy-ready CLAUDE.md block

```markdown
## Narrative and creative work
Before drafting player-facing text, quests, characters, lore or game concepts, read the relevant sections of narrative/doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md, especially Part V. Consult the applicable canon, gameplay constraints and approved house-voice examples. Do not load irrelevant material merely because it exists.

- Preserve approved canon and text; log proposed changes separately.
- Write in specific, varied, character-driven language. Use approved examples as the primary style reference. Do not imitate a named author's distinctive voice.
- Default to no em dashes in new player-facing text, except documented intentional interruptions or voice exceptions. Avoid habitual rhetorical contrast, repetitive fragments, empty poetic imagery, generic quips and explanations of already clear subtext.
- Required dialogue advances the scene or player objective; optional dialogue may entertain, reveal personality or add depth. Characters have independent motives, knowledge and relationships.
- For major creative decisions, compare genuinely different mechanisms, state tradeoffs, select a bounded prototype and obtain approval before expanding the scope.
- Separate drafting from editorial diagnosis, targeted revision, and mechanical validation. Preserve unrelated content. Run relevant regression checks, inspect the diff and report what was actually tested.
- Treat numerical budgets as initial targets, not universal laws. Human creative approval and real playtesting govern release.
```

### Scene packet template

```yaml
id: quest_or_scene_id
status: draft
player_context: preceding actions and current knowledge
scene_purpose: what changes and why the player should care
pov_and_tense: approved values
participants:
  - speaker_id: stable_id
    goal: immediate desire
    knowledge: relevant facts and misconceptions
    relationship: current stance toward others
    voice_reference: path to approved sample
mandatory_facts: []
optional_depth: []
prohibited_revelations: []
initial_state: {}
possible_outcomes: []
player_verbs: []
word_budget: project-specific target
return_control: where and when
repeat_and_skip_behavior: explicit
approved_examples: []
```

### House-voice card template

Define target audience, point of view, acceptable register, sentence rhythm, level of description, humor boundaries, typical amount of subtext, punctuation policy and localization requirements. Attach three to five approved original examples with different functions: ordinary interaction, tension, humor, exposition, and introspection if relevant. Include a brief reason why each works. Explicitly state which traits vary by character and scene. Maintain a short list of project-specific recurring failures, with one useful replacement per failure. Update only after reviewing a real output, not after inventing a speculative rule.

### Character voice card template

```yaml
id: stable_id
ordinary_desire: ''
immediate_agenda: ''
competence: ''
limitation: ''
contradiction: ''
relationships: {}
knowledge_boundaries: []
register: ''
sentence_rhythm: ''
preferred_topics_and_images: []
humor_mode: ''
response_to_pressure: ''
what_they_wont_say_directly: ''
original_approved_lines: []
```

Voice should emerge from worldview and intention, not a forced catchphrase. Reuse cards for recurring characters; create lightweight cards for minor NPCs when needed.

### Task prompts by production stage

**1. Architecture:** Read approved facts and constraints. Produce a scene or quest plan with goals, obstacles, causal beats, required revelations, unresolved issues and actual player actions. Identify unapproved assumptions. Do not draft final dialogue yet.

**2. Draft:** Use the approved plan and examples. Produce only the requested player-facing content plus necessary implementation identifiers. Keep each character inside their own knowledge and agenda. Stop when the scene's purpose is met. Do not add an explanatory moral or afterword.

**3. Diagnosis:** Review without rewriting. Identify the largest problem first and quote the exact affected lines. Categorize defects as canon, gameplay, dramatic logic, character voice, pacing, or prose. Distinguish definite defects from stylistic preferences. Identify strengths that must be preserved.

**4. Surgical revision:** Address the approved diagnosis only. Preserve unrelated lines, IDs, plot facts and state transitions. If a redundant beat is cut, do not replace it with another version of the same beat. Return the revised text and a brief change summary. Escalate a necessary canon or mechanics change instead of silently making it.

**5. Release review:** Validate actual branch conditions, localization placeholders, skip recovery, voice, mobile text fitting, timing and continuity. List exact tests performed and untested cases. A script review is not a playtest.

For complicated scenes, use a fresh independent reviewer or separate context where possible. The reviewer should receive the project brief and draft, not a glowing account of why the draft is good. Ask for evidence rather than agreement. Use targeted corrections before full regeneration; regenerate only when structural failures justify it.

## V.7. Mechanical lint and semantic review

A linter can catch exact characters and repeated patterns, but cannot reliably judge whether a metaphor is earned or a line is funny. Run mechanical checks only on newly generated player-facing strings, not the entire doctrine (which intentionally includes bad examples), third-party quotations, source code or archival canon.

### Suggested checks

| Check | Treatment |
|---|---|
| Em dash U+2014 | Flag every occurrence under the default policy; require approved exception or revision. |
| Double hyphen used as a dash | Flag for review if it substitutes for the disallowed punctuation. |
| Disfavored phrases and contrast constructions | Case-insensitive advisory flags; count distribution across speakers. |
| Repeated exact nontrivial lines | Flag across scenes except intentional repeat barks, common UI commands or callbacks. |
| Repeated paragraph openings and endings | Compare adjacent scenes; manually assess deliberate parallels. |
| Length, advances and text overflow | Check actual UI and platform budget; exceptions may be justified. |
| Placeholder and speaker identifiers | Validate with schema or existing engine parser; failures block release. |
| Branch reachability and state consistency | Test with actual game data and supported routes; failures block release. |
| Names and terminology | Detect collisions, invalid names and canon deviations; manual review for near-sound collisions. |

Illustrative Python starter for plain-text extracts (not a full production linter):

```python
import re
from collections import Counter

WATCH = {
    'contrast': r'\bnot\b[^.!?\n]{1,80}\b(?:but|just|rather)\b',
    'vague_shift': r'\bsomething (?:shifted|changed)\b',
    'generic_weight': r'\bthe weight of\b',
    'stock_significance': r'\b(?:in that moment|a testament to)\b',
    'held_breath': r'\b(?:breath (?:he|she|they) (?:hadn.t|didn.t) (?:known|realized))\b',
}

def review(text):
    # text must be extracted player-facing strings, not raw script source.
    report = {'em_dash': text.count('\u2014'), 'double_hyphen': text.count('--')}
    for name, pattern in WATCH.items():
        report[name] = [(m.start(), m.group()) for m in re.finditer(pattern, text, re.I)]
    lines = [re.sub(r'\s+', ' ', line.strip()).casefold() for line in text.splitlines()]
    report['repeated_lines'] = {s: n for s, n in Counter(lines).items() if len(s.split()) >= 5 and n > 1}
    return report
```

The regular expressions deliberately over- and under-match. Do not auto-rewrite. Add project-specific tests for approved exceptions and locale, exclude metadata, and integrate with the real script parser. This is a code sketch, not a tested tool or complete release gate. Store flags per 1,000 words where useful to compare versions, not as an authorship or quality probability. A zero-flag draft can still be terrible.

## V.8. Evaluation: how to determine whether the rules actually work

### Fixed regression suite

Save a small, representative set of briefs and reference outputs, unchanged between experiments. Use at least the following 12 cases, each containing canon and expected game state:

| ID | Test scene or design | Key thing to inspect |
|---|---|---|
| B01 | Merchant first and repeated visits | Concision, personality and repeat policy |
| B02 | Four-party obstacle scene | Distinct agendas and absence of reaction chains |
| B03 | Unresolved family disagreement | Believable conflict, no compulsory reconciliation |
| B04 | Quiet loss or grief | Restraint and appropriate directness |
| B05 | Funny alien bureaucracy encounter | Setting-derived humor and understandable options |
| B06 | Major revelation | Earned payoff and accurate character knowledge |
| B07 | Routine quest briefing | Player understands goal and next action |
| B08 | Quest with meaningful failure | Supported state changes and re-entry |
| B09 | Twenty minor NPCs | Voice, motive, name and behavior diversity across the batch |
| B10 | Ten contracts using existing mechanics | Different choices rather than superficial reskins |
| B11 | Targeted line edit of approved passage | Preservation of meaning, facts, rhythm and unrelated lines |
| B12 | Major creative concept alternatives | Scope, tradeoffs, prototype plan and originality reasoning |

### Comparison protocol

1. Hold brief, reference examples, output constraints and token budgets constant unless they are the experimental variable. Save the full prompt and model identifier, configuration, date and rule-set version. Don't assume models are deterministic.
2. Generate a baseline with the existing V3 instructions. Compare with V4 core rules, then core rules plus examples, then targeted editorial review. Change one element at a time when feasible; test combined production workflow as a separate condition.
3. Generate multiple independent outputs per condition (three is a practical initial target, not a statistical guarantee). Avoid cherry-picking the best sample from one condition and the first from another.
4. Randomize labels; have a human reader compare drafts without knowing which condition produced them. For game scenes, implement promising variants in the same UI and test with players. Measure reading friction and comprehension as well as preference.
5. Record actual edit time, discarded scenes, failure categories, cost where available and reason for selection. Retain representative failures as regression examples. Never claim improvement simply because the prompt is more sophisticated.

### Evaluation rubric (0–4 per criterion)

| Criterion | A strong score of 4 means |
|---|---|
| Purpose and value | Each required beat adds meaningful story, play or entertainment value. |
| Prose and rhythm | Language is intentional and varied; it reads naturally aloud. |
| Voice | Speakers are recognizable through worldview and vocabulary. |
| Human/alien behavior | Reactions, silence, knowledge and disagreement fit the situation. |
| Dramatic causality | Outcomes arise from prior decisions and constraints. |
| Originality | Specific, fitting ideas with concrete consequences; no obvious reskin. |
| Player experience | Good delivery, recoverable information and meaningful control. |
| Continuity and implementation | All tested facts, branches, IDs and state changes agree. |
| Restraint | No redundant translation, ornamental filler or artificial emphasis. |
| Artistic effect | The intended emotion, humor, intrigue or atmosphere actually lands. |

Score 0 (broken), 1 (weak), 2 (adequate), 3 (strong), 4 (exceptional), or N/A with explanation. For a fully applicable scene, initial target 32/40 with no category below 2. A blocking canon, accessibility, localization, state or required-info defect fails regardless of score. These are proposed review targets, not research-derived measures. If a rubric rewards safe writing at the expense of distinctive work, revise the rubric after human evaluation.

### Player-facing measurements

Track actual time until control returns, number of dialogue advances, comprehension of objectives, voluntary lore conversations, skipped or abandoned interactions, overlapping barks, ability to recognize speakers, and recall of memorable characters or decisions. Interpret skips carefully: a player may skip a repeated scene they already enjoyed. Compare first and subsequent visits, mobile and desktop where relevant, and different reading speeds. Respect playtester privacy; collect only information required for evaluation.

### Maintenance policy

When an editor identifies a repeated failure, save a minimal example and an accepted revision. Add a narrow positive rule only when it resolves a recurring problem. Re-test existing scenes before changing the project-wide doctrine. If a rule makes prose flatter, remove or narrow it. Avoid endless self-revision: set a bounded number of passes, then escalate to a human creative decision. The best prompt is the one that produces the best reviewed result, not the longest prompt.

## V.9. Research trail (new in Version 4)

Research conducted November 30, 2026. Sources were reviewed through web search results and, for selected threads and papers, expanded page text. This is a targeted qualitative literature and community review, not an exhaustive systematic review. No Claude generation experiment, model comparison, or game playtest was performed for this supplement. Examples, rule taxonomy, thresholds, workflow, and test designs are original recommendations. Previous source lists remain in Parts I–IV.

### Academic studies and official documentation

- **AI1** — Doshi & Hauser (2024), [Generative AI enhances individual creativity but reduces the collective diversity of novel content](https://doi.org/10.1126/sciadv.adn5290), Science Advances. Controlled short-story experiment.
- **AI2** — [Do LLMs write like humans? Variation in grammatical and rhetorical styles](https://pmc.ncbi.nlm.nih.gov/articles/PMC11874169/), 2025. Grammatical and stylistic variation, tested GPT and Llama models.
- **AI3** — [Stylometric comparisons of human versus AI-generated creative writing](https://doi.org/10.1057/s41599-025-05986-3), 2025. Model-specific uniformity in tested creative-writing samples.
- **AI4** — [The shrinking landscape of linguistic diversity in the age of large language models](https://www.nature.com/articles/s41562-026-02550-0), 2026. Broad linguistic diversity across datasets.
- **AI5** — [StoryScope: Investigating idiosyncrasies in AI fiction](https://arxiv.org/abs/2604.03136), 2026 preprint. Model-specific fiction tendencies; preliminary evidence.
- **AI6** — Anthropic, [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices). Clear instructions, examples, positive guidance, structured inputs.
- **AI7** — Rashkin, Clark, Huot & Lapata (2025), [Help Me Write a Story: Evaluating LLMs' Ability to Generate Writing Feedback](https://aclanthology.org/2025.acl-long.1254/). Limitations of feedback and prioritization.
- **AI8** — Fein et al. (2026), [LitBench: A Benchmark and Dataset for Reliable Evaluation of Creative Writing](https://aclanthology.org/2026.eacl-long.362/). Human preference comparisons and model judges.
- **AI9** — Anthropic, [How Claude Code works](https://code.claude.com/docs/en/how-claude-code-works). Context and project instructions.
- **AI10** — Anthropic, [Steering Claude Code: when to use CLAUDE.md, skills, hooks, and subagents](https://claude.com/resources/articles/steering-claude-code-skills-hooks-rules-subagents-and-more). Instruction placement and progressive disclosure.
- **AI11** — Anthropic, [Claude Code power user tips](https://support.claude.com/en/articles/14554000-claude-code-power-user-tips). Practical configuration guidance.
- **AI12** — [A Confederacy of Models: a Comprehensive Evaluation of LLMs on Creative Writing](https://aclanthology.org/2023.findings-emnlp.966/), 2023. Additional methodological reference for multiple evaluation dimensions.
- **AI13** — [Art or Artifice? Large Language Models and the False Promise of Creativity](https://doi.org/10.1145/3613904.3642731), CHI 2024. Additional critical perspective on creative-writing evaluation.

### Reddit community discussions (anecdotal; not independently verified)

- **R1** — r/ClaudeAI, [How do you guys force Claude to write good fiction?](https://www.reddit.com/r/ClaudeAI/comments/1rwlqvq/how_do_you_guys_force_claude_to_write_good/).
- **R2** — r/WritingWithAI, [How do I stop Claude from writing like this?](https://www.reddit.com/r/WritingWithAI/comments/1vshqp9/how_do_i_stop_claude_from_writing_like_this/).
- **R3** — r/WritingWithAI, [What happened to Claude?](https://www.reddit.com/r/WritingWithAI/comments/1u5dqy4/what_happened_to_claude/).
- **R4** — r/WritingWithAI, [Creating a banned word/phrase list for Claude](https://www.reddit.com/r/WritingWithAI/comments/1tlcrrs/creating_a_banned_wordphrase_list_for_claude_what/).
- **R5** — r/WritingWithAI, [Deslopping Claude prose](https://www.reddit.com/r/WritingWithAI/comments/1uqkvla/deslopping_claude_prose/).
- **R6** — r/ClaudeAI, [Claude Style Patch](https://www.reddit.com/r/ClaudeAI/comments/1wad61e/claude_style_patch_a_dropin_claudemd_section_to/).
- **R7** — r/ClaudeAI, [Has anyone figured out how to reduce common AI speak from Claude?](https://www.reddit.com/r/ClaudeAI/comments/1wcqdk1/has_anyone_figured_out_how_to_reduce_the_common/).
- **R8** — r/claude, [Issues With Claude Writing Style](https://www.reddit.com/r/claude/comments/1vvunef/issues_with_claude_writing_style/).
- **R9** — r/ClaudeAI, [Writing a one-page style guide for Claude](https://www.reddit.com/r/ClaudeAI/comments/1weaid5/writing_a_onepage_style_guide_for_claude_was_the/).
- **R10** — r/ClaudeAI, [I used Claude to write a 301,000-word novel](https://www.reddit.com/r/ClaudeAI/comments/1rb65g7/i_used_claude_to_write_a_301000word_novel_heres/).
- **R11** — r/WritingWithAI, [I used AI to write a 75k-word novel](https://www.reddit.com/r/WritingWithAI/comments/1rw4zpf/i_used_ai_to_write_a_75kword_novel_the_biggest/).
- **R12** — r/WritingWithAI, [My Claude Fiction Writing Prompt](https://www.reddit.com/r/WritingWithAI/comments/1wh6k5u/my_claude_fiction_writing_prompt_that_gets_claude/).
- **R13** — r/WritingWithAI, [What prompts should I use to get a better prose?](https://www.reddit.com/r/WritingWithAI/comments/1sspui6/what_prompts_should_i_use_to_get_a_better_prose/).
- **R14** — r/WritingWithAI, [Use Claude Code! It's so much better at writing fiction](https://www.reddit.com/r/WritingWithAI/comments/1qj3n8m/use_claude_code_its_so_much_better_at_writing/).
- **R15** — r/aigamedev, [My Claude strategy for building a vertical slice instead of one-shotting a whole game](https://www.reddit.com/r/aigamedev/comments/1x1yrzy/my_claude_strategy_for_building_a_vertical_slice/).
- **R16** — r/ClaudeAI, [Stop asking Claude for something creative. Ask it to find the lacuna](https://www.reddit.com/r/ClaudeAI/comments/1ufcktm/stop_asking_claude_for_something_creative_ask_it/). Includes skeptical responses challenging the claimed originality and prose.
- **R17** — r/ClaudeAI, [What I actually learned using Claude for creative work](https://www.reddit.com/r/ClaudeAI/comments/1runndm/what_i_actually_learned_using_claude_for_creative/).
- **R18** — r/ClaudeAI, [Claude creativity experiments](https://www.reddit.com/r/ClaudeAI/comments/1ujh4yh/claude_creativity_experiments/).
- **R19** — r/ClaudeAI, [How I tried (and mostly failed) at making Claude truly creative on its own](https://www.reddit.com/r/ClaudeAI/comments/1uoem4d/how_i_tried_and_mostly_failed_at_making_claude/).

**Final directive:** Make the game worth experiencing. A memorable scene may be funny, painful, simple, poetic, mundane, strange or quiet. Its form should follow the characters, world, dramatic purpose and player experience. Keep the writer's decisions visible in the work, preserve what is already good, and test whether the rules improve the results before treating them as settled doctrine.
