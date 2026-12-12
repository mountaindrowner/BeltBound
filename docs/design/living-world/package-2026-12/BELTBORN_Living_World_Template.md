# BELTBORN — Living World Framework

**Version:** 1.0 | **Purpose:** reusable background and environmental worldbuilding template, followed by a structured deep-pass workflow. This is a design framework, not new canon. Examples are proposals. Use with Narrative Revision 0.2 and Creative Directions 0.3; reconcile against actual project files before implementing.

## 1. Design principles

- Depth before density: develop the implications of existing ideas before adding new ones.
- The world has physical, cultural and magical foundations; they must affect one another.
- Author knowledge is not player knowledge. Reveal only what earns its place, while implying more beyond the visible surface.
- Build historical sediment: creation, use, abandonment, reuse, forgetting, reinterpretation, restoration and new growth. History need not be uniformly bleak or ruined.
- Design a functioning present, not merely an elaborate past. Ordinary people have work, pleasures, families, grievances and ambitions unrelated to the player.
- Let players infer history from environments, objects and behavior. Essential quest information must remain reliably accessible; optional clues may be missed.
- Give abstract worldbuilding concrete sensory cues. Preserve wonder without arbitrary magical solutions.
- Give groups internal variation, dissent, cross-cultural contact and individual personalities; species is not culture and culture is not faction membership.
- Tie details to gameplay, exploration, characterization, atmosphere or a worthwhile discovery. Not every detail needs a quest or Meridian connection.
- Preserve player progression and existing content. Ship-as-RPG-character is a mechanical philosophy, not a demand for ship sentience or a story rewrite.

## 2. Canon and disclosure controls

Use two independent labels for every entry:

**Development status:** ESTABLISHED / PROPOSED / OPEN / RETIRED (retire only with explicit approval; retain change history).

**In-world knowledge:** author-only truth / widely accepted / specialist knowledge / contested / rumor / deliberately unknown. Specify which people know it and earliest chapter of disclosure. Do not turn an open author question into a settled secret.

Each entry records ID, subject, scope (galaxy, region, system, station, ship, species, institution, object), dependencies, affected existing assets, player-facing evidence, implementation cost, owner and revision date. Use references to shared canon rather than duplicating contradictory facts.

## 3. Master background worldbuilding template

Use all sixteen categories at the universe level. At narrower scales, select relevant categories and inherit shared facts; mark other categories N/A or deferred. For a species, distinguish biological constraints from variable cultural responses. For a place, distinguish local practices from wider norms. For an institution, distinguish official policy from lived practice.

| Category | Questions and required outputs |
|---|---|
| 1. Identity and scope | What is this subject? What is distinctive? What is its relationship to the greater world? One-sentence identity, three anchor traits, scope and neighbors. |
| 2. Cosmology and physical setting | Where is it? What geography, orbital conditions, distances, climates, resources and environmental pressures matter? Map or spatial relationships, travel constraints, environmental features. |
| 3. Magic and metaphysics | What can be harnessed, practiced, measured or not contained? What are costs and limits? How does the Hydra principle apply? What remains unknown? Rules, exceptions, signs, competing beliefs. |
| 4. Biology and ecology | What organisms live here, and why? Food, reproduction, habitats, adaptation, waste, symbiosis, predators, migration, magical ecology. Distinguish speculation from known fact. |
| 5. History and historical sediment | What existed before, changed, survived, got reused or was misunderstood? Major eras, material remnants, inherited customs, disputed accounts. Not every old object belongs to Meridian. |
| 6. Peoples and identity | Species, communities, languages, migration, families, identities, internal diversity, interspecies relationships, accessibility and accommodations. |
| 7. Government, law and power | Who decides, enforces, challenges and benefits? Citizenship, jurisdiction, claims, permits, security, courts, corruption, informal authority. |
| 8. Economics and material life | Resources, scarcity, labor, wages, trade, services, ownership, money, insurance, class, logistics, imports/exports; why mining and small operators remain relevant. |
| 9. Technology and infrastructure | Energy, transport, communication, maintenance, housing, waste, medical systems, legacy compatibility, mundane and magical tools; old and new technologies coexist. |
| 10. Beliefs, philosophy and education | Religions, rituals, competing interpretations of magic, ethics, education, expertise, skepticism, funerals, sacred places. Distinguish beliefs from cosmic truth. |
| 11. Everyday life and culture | Food, clothing, housing, schedules, leisure, sports, arts, celebrations, humor, etiquette, taboos, childcare, work, sickness and old age. Ordinary people want things unrelated to the main plot. |
| 12. Language and media | Naming, idioms, slang, accents, translation, signs, public notices, advertisements, songs, broadcasts, news, rumors, misinformation, archival vocabulary. Avoid caricature. |
| 13. Walla and background activity | Indistinct crowd beds, intelligible ambient conversations, short barks, PA and radio, NPC routines, incidental events. Record location, context, timing, variation and spoiler gates. |
| 14. Qualia and atmosphere | What does it feel like to inhabit this place? Signature colors, scale, light, sound, rhythm, texture, temperature as implied by imagery, interface feedback, emotion, contrast. Translate into implementable cues. |
| 15. Environmental and material storytelling | What does the player infer from objects, architecture, wear, arrangement, reuse and omissions? Evidence chains, optional inspection, competing plausible readings, story relevance. |
| 16. Change, interaction and gameplay | How does the world evolve with time, player progress and faction events? What can be seen, heard, touched, bought, traded, salvaged, explored or changed? Baseline, variants, triggers and testing. |

## 4. The development loop (repeat for every important concept)

1. **Anchor** — define the concept in plain language and its constraints.
2. **Extrapolate** — identify first-order consequences, then second-order consequences across economics, ecology, society, history, institutions and ordinary life.
3. **Age** — describe at least two historical layers where relevant and what survives in the present. A brand-new object can still inherit an older design or tradition.
4. **Humanize** — describe a typical inhabitant, an exception, a disagreement and a mundane inconvenience. Include nonhuman perspectives when appropriate.
5. **Embody** — choose a visible detail, audible detail, behavior and optional interactive or material clue; choose a signature sensory contrast.
6. **Reveal** — separate the background truth from what the player experiences and when; distinguish required information from optional flavor and mysteries.
7. **Validate** — check canon, contradictions, practical feasibility, thematic relevance, repetition and whether the world works independently of the protagonist.

### Consequence card

- Anchor / existing canon:
- Physical or magical constraint:
- Direct consequence:
- Second-order consequence:
- Who benefits / who struggles:
- Historical residue:
- Ordinary habit / dissenting behavior:
- Player-visible evidence:
- Player-audible evidence:
- Interaction or gameplay hook (if relevant):
- Disclosure timing / spoilers:
- Unknowns and dependencies:
- Cost / priority / status:

## 5. Reusable location worksheet

Copy this for each system, station, settlement, derelict, wizard house or important ship. Fill brief answers first; deepen only where needed.

```yaml
id:
name:
status: PROPOSED
scope:
parent_location:
identity_one_sentence:
primary_function:
why_here:
who_built_it:
current_operators:
inhabitants_and_visitors:
physical_conditions:
resource_flows:
magic_and_technology:
historical_layers: []
visible_history: []
laws_and_customs:
local_conflicts:
ordinary_day:
local_food_entertainment_and_services:
language_signage_and_media:
qualia:
  dominant_feeling:
  contrast:
  visual_signature:
  sound_signature:
  motion_and_rhythm:
  implied_tactile_or_other_sensory_cues:
  interface_feedback:
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: []
background_actions: []
environmental_clues: []
player_interactions: []
state_variants: []
spoiler_gate:
unknowns: []
dependencies: []
asset_and_implementation_notes:
acceptance_checks: []
```

### Companion sheets for other scopes

**People/species:** physiology and senses; habitat; subsistence; cultures and subcultures; family and life stages; institutions; language; magic; history; diaspora; relations; an ordinary day; individual dissent; distinctive sound/visual cues; accommodations; NPC examples.

**Faction/institution:** purpose; origin; members and constituencies; funding; resources; methods; public message versus internal practice; rival interests; internal divisions; symbols and material culture; ordinary worker; local footprint; ambient and chapter-dependent signals.

**Historical period:** start/end range or unknown; principal changes; drivers; witnesses; surviving sources; biases and gaps; material remains; customs and language inherited; present misunderstandings; spoiler boundaries.

**Technology/resource/magical practice:** function; provenance; inputs and constraints; users; trade and regulation; upkeep; failure modes; historical forms; ordinary uses; sensory evidence; known/unknown behavior; gameplay affordance; counterexamples.

**Creature/ecosystem:** habitat; life cycle; ecology and magical relationships; known behavior; unknowns; cultural meanings; sensory cues; player interactions; noncombat approach where appropriate; differences between observation and speculation.

## 6. Walla and ambient narrative production

Walla in its narrow audio sense is indistinct background speech. Intelligible localized conversations, radio chatter and announcements are related but separate asset classes. Never use indistinct walla alone to communicate a required gameplay clue.

| Layer | Role | Examples of asset types |
|---|---|---|
| Crowd bed | Population and atmosphere | species-mixed murmur; sparse worker voices |
| Ambient conversation | local life and relationships | two NPCs discuss rent or shipping delays |
| Bark | immediate short reaction | docking greeting, repair crew warning |
| Public address | infrastructure and institutions | customs rules, shift changes, event schedules |
| Radio/media | wider world | trade reports, entertainment, advertisements, rumors |
| Background activity | visible life without speech | repairs, shift traffic, eating, celebrations |

Each line or clip: ID, speaker(s), local topic, natural language, tone, trigger, location, range, priority, duration, cooldown, repeat/one-shot policy, variants, chapter/faction conditions, subtitle/transcript, audio asset status. Avoid repeated exposition, endless quips and overexplaining the local culture. NPCs talk to each other, not always to the player. Use occasional silence. Limit simultaneous intelligible lines and duck background audio for important dialogue and alerts. Provide accessible subtitles for intelligible narrative content and equivalents for meaningful sound cues. Text-only/portrait chatter is a viable early implementation; do not require voice acting or new walking systems.

Suggested initial target for one major hub (adjust after playtest): 2 ambient beds; 6 two-person exchanges; 8 short barks; 4 PA lines; 3 media snippets; 3 background actions; 3 chapter-dependent variants. Minor locations can share base assets with a few distinctive cues. Avoid artificially filling every second with sound.

## 7. Qualia production sheet

Qualia is used here as an experiential design lens, not a claim that art can directly reproduce subjective experience. A player cannot literally smell a station through a monitor. Suggest such sensations with visuals, text, sounds, motion and reactions.

- Target emotional experience and contrast (e.g., familiar industry versus magical awe).
- Palette, light, materials, shape language, scale and composition.
- Background motion and pace: machines, traffic, creatures, particles, idle animation.
- Diegetic sound: machines, crowds, creatures, room tone, radio and deliberate silence. In space, use cockpit feedback, radio or stylized non-diegetic sound where appropriate rather than assuming ordinary sound travels in vacuum.
- Musical identity where useful, without drowning out environmental information.
- Input and UI feedback: mining, docking, scanning, resonance, gate transitions; reduce or disable intense camera/visual effects as needed.
- Implied non-AV sensations through characterization, not mandatory prose dumps.
- Recognition test: can a player distinguish this location from another without its name?

## 8. Environmental evidence card

- Fact or event being implied:
- Original purpose and present purpose:
- Who left the clue and why it remains:
- Visible / audible / inspectable evidence:
- Plausible player inference before reveal:
- Corroborating clue, if important:
- Required or optional; alternative way to learn required facts:
- Chapter/faction spoiler gate:
- Asset reuse and implementation cost:

Don't make all wreckage a disaster scene. Show repaired, cherished, repurposed and newly built objects as well. Distinguish intentionally unresolved mysteries from accidental missing explanations.

## 9. Example pilot — Dock Nine (proposals, not canon)

Established anchors from the primer: Dock Nine is the opening hub; the player arrives with the Kestrel, PIP and a dormant claim beacon; Brrk-of-Seven is present. The Klykk value reciprocity. Details below need approval and repository comparison.

- Identity: a working frontier stop where old infrastructure and fresh commercial ambitions meet.
- Layers: possible inherited gate-era cargo fittings, later improvised repair extensions, current claim counters and new contractor signage. Original ownership not assumed.
- Daily life: shift turnover, repair queues, meals between contracts, small credit disputes and shipping gossip.
- Culture: a Klykk shopkeeper offers help with an expectation of future reciprocity; another dislikes elaborate accounting. Human contractors disagree about how much paperwork is useful.
- Qualia: welcoming but busy; warm shop windows against cold work bays, chipped paint next to polished sigils; low machinery resonance, localized voices and occasional quiet.
- Environmental clue: a cargo fixture is visibly much older than its adapter and current labels. Suggest inherited infrastructure, not a mandatory Meridian revelation.
- Ambient exchange: “You paid him back already?” / “It was a small loan.” / “You could've at least invited him to lunch.”
- PA: “Unregistered familiars must remain inside their carriers during refueling.” (Only use if familiar lore is approved.)
- Radio: early reports of frontier claim registrations; later news about the Procession and faction tensions, gated by chapter.
- Gameplay: use existing docking, shops, portraits and radio UI; optional inspection, recurring character greetings; no compulsory new simulation or on-foot mode.
- Return-state: merchants recognize the player's growing enterprise; new cargo traffic or signs may suggest changes without removing existing services or earned resources.

## 10. Deep-pass sequence for BELTBORN

### Pass A — Inventory and canon audit
Read the actual setting, cast, narrative cards, maps, magic, missions, asset lists and implemented UI. Inventory all 8 systems, existing stations and ships, 12 peoples, 7 factions and eight campaign chapters. Record what already exists, what is incomplete and what conflicts; do not silently remove anything. Review 0.2/0.3 for superseded directions (protagonist's magical affinity, hidden human origins).

### Pass B — Foundations and continuity
Magic: distinction between reliable use and total containment; human affinity, role of humstone, limitations, independent alien strengths. True history: chronology, Meridian's expansion, seeding, surviving world, loss of records, why no one recognizes humans, original Earth's unknown fate. Distinguish known public history from author-only truth. Preserve intentional mysteries.

### Pass C — Galactic civilization
Political relationships, common infrastructure, regional boundaries, trade, mining scarcity, logistics, communications, law, technology, religions, education, ecology. Define only enough beyond the Reach to create believable context, then deepen relevant dependencies.

### Pass D — Peoples, factions and ordinary life
Develop existing peoples rather than creating replacements. Include internal variation, cultural change, mixed communities, individual goals, language and accessible public space. Develop faction institutions and local workers, not just leaders. Identify ordinary life and entertainment across class and species.

### Pass E — The Reach and its locations
For each of eight systems and important hubs/derelicts, complete the location worksheet at an appropriate depth. Establish spatial relationships, local economy, historical layers, unique atmosphere, ambient activity, clues and state changes. Pilot Dock Nine before expanding production.

### Pass F — Presentation and content bank
Build asset-ready, tagged walla and ambient dialogue; location qualia sheets; signage/ads/news; background activities; object and environmental clue registry. Reuse assets intelligently. Create initial text and portrait implementation before committing to voice acting, elaborate animation or expensive simulation. Protect readable UI and important warnings.

### Pass G — Integrate and playtest
Tie clues and atmosphere to the existing eight chapters. Validate chronology, spoiler gates, accessibility, gameplay rewards, repeat frequency, navigation clarity, performance and asset scope. Review whether the world is recognizable, culturally varied, alive without the player, and enjoyable to revisit. Preserve economic ambition and no scripted confiscation of earned progress.

## 11. Evaluation rubric

Score 0–3 (0 absent, 1 stated only, 2 coherent and visible, 3 coherent with multiple corroborating expressions or meaningful interaction). This is a qualitative team tool, not an objective measurement. For each major subject assess:

1. Identity: distinguishable from generic sci-fi and other locations.
2. Causality: constraints and consequences fit together.
3. Historical depth: tangible traces of change.
4. Cultural depth: variation, institutions and believable everyday behavior.
5. Autonomy: plausible activities unrelated to the player.
6. Sensory identity: coherent and distinctive cues.
7. Environmental inference: players can discover meaning rather than just receive exposition.
8. Interaction: relevant opportunities through existing gameplay or optional observation.
9. Continuity: no accidental contradictions or premature spoilers.
10. Feasibility: manageable asset budget, accessible delivery, no needless repetition.

Do not chase a perfect score for minor background subjects. Fix contradictions and essential gameplay first. Deepen one pilot hub, playtest, and scale what works.

## 12. Source notes

The framework above is an original synthesis, not a reproduction of any one author's system. Sources:

- Brandon Sanderson, 2025 lecture #8, Worldbuilding Tools: https://www.brandonsanderson.com/blogs/blog/worldbuilding-tools-lecture-2025 — interconnectedness, depth, three setting areas, iceberg and sensory grounding.
- Curious Archive, The Most Powerful Type of Worldbuilding (Nov 15 2024): https://www.youtube.com/watch?v=iHSEFMYjbnE — layered histories, decay and reuse. Transcript: https://pickscribe.com/v/iHSEFMYjbnE . This is the closest topical match; the exact video the user recently saw was not confirmed.
- Patricia C. Wrede, Fantasy Worldbuilding Questions: https://pcwrede.com/pcw-wp/fantasy-worldbuilding-%20questions/ — broad societal consistency; selective use.
- Suyi Davies Okungbowa, From the Inside Out: Worldbuilding Through Extrapolation: https://sfwa.org/2019/05/03/from-the-inside-out-worldbuilding-through-extrapolation/ — extrapolation approach (search summary available; full page could not be opened during research).
- Matthias Worch and Harvey Smith, What Happened Here? (GDC 2010): https://www.worch.com/2010/03/11/gdc-2010/ — player interpretation and implied environmental history.
- Game Audio Learning, How To Make Ambiences For Games: https://www.gameaudiolearning.com/knowledgebase/how-to-make-ambiences-for-games — location-based and layered ambience.
- Reddit community discussions (anecdotal): https://www.reddit.com/r/worldbuilding/comments/1ek3fgf ; https://www.reddit.com/r/worldbuilding/comments/1v1otli/whats_one_tiny_worldbuilding_detail_that_made/ ; https://www.reddit.com/r/worldbuilding/comments/1ye6v89/what_are_some_small_worldbuilding_details_you/ — concrete details, everyday behavior, constraints and consequences.

**Next step:** apply Pass A/B first, then jointly approve additions before a location-by-location content pass. This document does not claim the actual repository was inspected or that any example was implemented.
