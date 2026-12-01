# Intelligibility (M5-VOICE-03)

Whisper base.en (ONNX, `tools/voice/asr-check.py`, QA only) over a round-robin sample of 72 shipped clips covering all 22 named dialogue speakers (the translator's own voice is inside the PIP and Brrk clips that contain it). WER is recomputed with numbers and hyphens normalised (Whisper writes "412", the reference says "four hundred and twelve"). A machine stand-in for a listener, not a listening review.

Median WER 6.7%; mean 8.6% leaving out one decoder loop (below), 11.9% with it. Only three clips above 30%:

- `auntie-ool-procession-watch.waiting`: Whisper's greedy decoder looped on "Ex-Ex-Ex..." for the whole 30 s window. Transcribed in two halves it reads "412 you are still here the manifest and the watches execution board" and "launch when you are ready. The comment is patient and I am more patient with comment.", so the words are there; the loop is the recogniser.
- `brrk-first-contact.lesson` (32%): the Clicktrade phrases, as in M5-VOICE-02 (the clip is byte-identical to M5-VOICE-02's).
- `sorrel-books.call` (30%): "Freeport" heard as other words.

Fixes made from this check: Auntie Ool's extra pitch-wander effect replaced by a faint resonance, and two of her clips re-rolled (`reseed` in `audio/voice/cast.json`): `auntie-ool-procession-watch.reported` went from 56% to 17%. Before the full render, Tikk-of-Two's "grit" effect was swapped for a low buzz after a test clip lost half its words.

72 clips across 22 speakers. Mean word error rate 11.9% with numbers normalised (12.5% as asr-check.py reports it, which counts "3" against "three" as an error).

| Speaker | Clips | Mean WER | Worst | Worst clip |
|---|---|---|---|---|
| auntie-ool | 4 | 73% | 245% | `auntie-ool-procession-watch.waiting` |
| brrk-of-seven | 4 | 14% | 32% | `brrk-first-contact.lesson` |
| captain-kade | 3 | 3% | 8% | `kade-after-breaker.call` |
| dory-kask | 4 | 3% | 6% | `dory-stranded.claim` |
| ilse-varga | 3 | 5% | 11% | `varga-checkpoint.stop` |
| ink-in-a-cup | 3 | 7% | 12% | `ink-in-a-cup-nursery.mother` |
| ivo-serrat | 3 | 2% | 5% | `ivo-drone-bay.call` |
| lian-quill | 3 | 7% | 12% | `quill-distress-call.call` |
| mara-venn | 3 | 2% | 5% | `mara-prize.report-towed` |
| nim | 3 | 11% | 19% | `nim-tave-tail-field.after` |
| oriel-banda | 4 | 2% | 5% | `banda-crown-watch.register` |
| pell-achterberg | 4 | 5% | 8% | `achterberg-survey.after` |
| pip | 4 | 9% | 14% | `pip-glassmother.note` |
| prism-under-rain | 3 | 9% | 24% | `prism-under-rain-vault.again` |
| rill | 3 | 16% | 21% | `rill-comet-news.broadcast` |
| sable-rook | 3 | 1% | 4% | `rook-helix-gate.permit` |
| sorrel-vane | 3 | 23% | 30% | `sorrel-books.call` |
| tave | 3 | 16% | 24% | `nim-tave-tail-field.tave` |
| tikk-of-two | 3 | 14% | 29% | `tikk-ember-run.meet` |
| tuesday | 3 | 9% | 10% | `tuesday-garden.again` |
| vess-nine | 3 | 5% | 11% | `vess-salvage-broker.hail` |
| zekk-of-nine | 3 | 14% | 18% | `zekk-arbiter.meet` |

## Every clip

| Clip | WER | Heard |
|---|---|---|
| `auntie-ool-procession-watch.waiting` | 245% | 412. You are still here. The manifest on the Watches Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex-Ex |
| `brrk-first-contact.lesson` | 32% | A student, two phrases, is that then more would be alone. Vectack, I propose, and an offer for all those always. Tiskry, I owe you a small one. Use it when you bump into somebody's ship. |
| `sorrel-books.call` | 30% | Harbor office for the captain with no papers. The broker's ledger says you turned 600 credits on on Supreme Court report goods, full cut and off. |
| `tikk-ember-run.meet` | 29% | Tick of two crucible office. You are my nephew's contractor. He says as as you are really liable. He also says of sandwiches. |
| `prism-under-rain-vault.again` | 24% | Your ship rings a little steady, you know. The vault is still silent. The rubble is still puppetry. |
| `nim-tave-tail-field.tave` | 24% | Because nothing in the Deep Core is ensured. Tave, A-Dupair Craft, Travel Cover, Next Edition X-Grown. Something keeps the hollow clear of rock, Captain, and things that clear rock are not as a clause, insurable. |
| `nim-tave-tail-field.again-insured` | 23% | Captain, in short, intact and therefore my favorite kind of client. Nim wants to know if you have been to the D court or yet. Do not encourage Nim. |
| `brrk-first-contact.berth.p2` | 23% | The mutual's assembly berth is here beside my lunch. Bring a plan's parts in your hold and click hands assemble it on the spot. See, half an hour per game the usual assembly. Also, also one favor unspecified collected later. |
| `rill-comet-news.broadcast` | 21% | The procession is in, the ice is free. Come out to pale and hall with me. |
| `sorrel-handshake.stamp` | 20% | Brasp older than the compact. I've even used it twice. Neither time was this important. |
| `sorrel-harbourmaster.unpapered` | 19% | You want to vat? That is your rutter. And it is in my ledger tutu tutu. The ledger keeps a column for people who are not in it. |
| `nim-tave-tail-field.after` | 19% | A thousand tons of tape has calculated the odds of that twice and won't tell me either answer. Where are you going next? Can we come? Tapes that know. Tapes says that about everything. |
| `zekk-arbiter.meet` | 18% | Deck of Nine, arbiter of the mutual third chair, nice ledger. I am retained by nobody, which is to say by my vote. |
| `auntie-ool-procession-watch.reported` | 17% | Hespers marker silence will tag singing the hollow kept clear. Good, the choir pays for a true tag. |
| `auntie-ool-route-call.which` | 17% | Are the ones you will remember dear? |
| `rill-lane-beacon.again` | 16% | Back again, still not famous. The beacons are in tune, the bands are on time, and the comet is still a comet. What do you think that he wants? |
| `zekk-arbiter.meet.p2` | 15% | The Union owes the rocket's work. Helix owes the rock the rocket's first day. The rock owes everyone nickel. Three debts, no payment. This is the most beautiful dispute I have ever been since. |
| `pip-glassmother.note` | 14% | The glass mother logged 15,000 credits. The Manta's blueprint is in your registry. A Pelagi Biology Scout medium class built at your shipyard from the medium build plus four adaptive plates. Far Watches 4 will do. |
| `auntie-ool-procession-watch.meet` | 14% | Ah, a new one. Welcome to procession watch, little captain. I am Auntie All navigated to the choir, a choir of roots, and aunts, so far, to 411 captains. You may be 412. Do not answer quickly. Quick answers sound like leaving. |
| `quill-distress-call.call` | 12% | Far watch lab to any ship that can hear this. Not a Mayday, nobody is dying. Yet. |
| `ink-in-a-cup-nursery.mother` | 12% | She is the oldest thing on the reef and she is not a person. No language, no claim, no vote. She is also the weak mother. Half the trolls and naked hatched under her. |
| `varga-checkpoint.stop` | 11% | Crossing Customs Inspector Varga. Transponder, Read. Credentials. Compact-filed 9th Hour valid. Cargo declared, I assume, everyone assumes. |
| `vess-salvage-broker.hail` | 11% | Best 9 salvage which broker. Do not mind the size of the ship. Mind the price on the board. |
| `pip-glassmother.calmed` | 11% | The glass mother calmed and logged 15,000 credits. The Manta's blueprint is in your registry. A Pelagi biology scout medium class built at your shipyard from the medium bill plus four adaptive plates. Far Watches 4 will do. |
| `tuesday-garden.again` | 10% | Ship again, the cook part of us has made some. The detective lot of us advises against eating it. |
| `tuesday-garden.after` | 10% | The ringing stopped. The detective part of us has closed the case and moved like a hat. The crook part of us has made us a celebration. Please do not eat the celebration. It is still deciding in what it is. |
| `brrk-first-contact.pip-fix` | 10% | Translate has been dark since the contract folded manual says run a full diagnostic previous owners note taped inside the manual says hit it on the left by the dent. |
| `rill-lane-beacon.again-paid` | 9% | Your jingles in the beacon. It plays when you've done something worth playing it for. Don't ask me when, you'll hear it. |
| `tikk-ember-run.bye` | 9% | Contract closed. I have written your name in the good column. It is a short column. My nephew is not in a minute. |
| `kade-after-breaker.call` | 8% | Contractor Cade from a lifeboat that smells of the breaker's last meal. |
| `zekk-arbiter.how` | 8% | First, the claim is locked. Every stake, every survey, every hour of work, counted where it lies, not where it is written. Second, the walker swear wears on all three arms to the count. Third, I rule. |
| `achterberg-survey.after` | 8% | It's quite enough to hear the rock again. Ping it, go on, three pitches. I'm calling the paper the crown rings and you're in the acknowledgments. |
| `nim-tave-core-tagged.tag` | 7% | Captain, we heard it, your tag singing off the core of the first in 40 years. Did you read the old marker? What did the first hall say? |
| `nim-tave-tail-field.nim-dead` | 7% | It was the only one, you know, probably nobody counted. Tails write that you're safer. I'm right that it was beautiful. We're both right. I hate that. |
| `achterberg-survey.crownbreaker` | 7% | That's a Leviathan HXL series I can tell from the drive because the third harmonic is flat. Somebody rebuilt the reactor without a helix tuning kit. |
| `tuesday-garden.meet` | 7% | Hello, ship! We have the other thrum called "Tugestly". Most of us are glad you scanned first. One of us wanted to see if you would. We are a garden and a colony and a person, depending on who is asking. Please do not cut the garden. |
| `dory-stranded.claim` | 6% | Fair salvage law salvage law and I'd rather it went to a working hold than to the vent. Pods away, 30 copper lightly toasted. If anyone asks, I was never this cold. |
| `quill-farwatch-lab.glass-wait` | 5% | Ink in a cup is waiting at the Accord buffer, the west side of the nursery. The cradle is east of her. Take an iron cannon if you mean to calm her. The beacons are Meridian and Meridian hates iron. |
| `ivo-drone-bay.call` | 5% | Ivo Sarat, your rock is registered and producing and you are still flying every load yourself. That's a hobby, not a claim. |
| `mara-prize.report-towed` | 5% | Saw the compact tug bring the dazzle in. Nobody shot, nobody boarded, a jackal in your hanger for the price of a toe. That's the cleverest thing anyone's done in the drift this month, and I was here for all of it. |
| `banda-crown-watch.register` | 5% | A settled deed for Orcrown. I am going to register it, and then I am going to sit very still for a moment. Whoever it came from, this office registers a valid deed. Charter, section 1. The oldest rule we have. |
| `banda-bought.call` | 4% | Crown Watch Calling. Director Rook's office informs me that Helix's filing on or Crown has a new holder. And that it is you. |
| `ink-in-a-cup-nursery.meet` | 4% | Your hull is a very loud color captain mine is going a polite green which means welcome and a little bit of worry |
| `ink-in-a-cup-nursery.accord` | 4% | Reef that regrows and shell a creature has finished with. Never the garden at the reef ledge. That is Tuesday and Tuesday is people. Never a creature for profit. A creature in pain is a different question, and the accord has argued about it for a week. |
| `dory-stranded.plea` | 4% | Dory Cask on the Good Enough, which right now isn't. My coolant loop cooked through on the vent room. I can limp out cold, but only if I dump the ore pod, and that's 30 copper and a week of my life. 10 units of coolant and I keep both. |
| `achterberg-survey.meet` | 4% | Oh hello, pal Octoberg helix survey second grade. Sorry I was reading the crown's north face. Do you know it rings? Ping it with a scanner and the nickel seams answer at three different pitches. Eleven years of dispute and nobody has published that. I am going to publish that. |
| `tikk-ember-run.after` | 4% | The crucible cord. You may have seen the glow from the lane. If you are ever short of work, I am never short of contracts. |
| `vess-salvage-broker.kade` | 4% | Cave sells the armada back to anyone who wants a piece of it. And he has never once been robbed because he does the robbing first, very politely. |
| `rook-helix-gate.permit` | 4% | Two ways, be useful long enough that the paperwork becomes a formality which is called being trusted and takes time, or by the paperwork which takes money and is faster. |
| `varga-checkpoint.enter.p2` | 3% | Read together, they say the convoy took the breakwater on a corridor directed from this post, because the corridor was closed that day for a consortium transit. No raiders. Rock. |
| `prism-under-rain-vault.meet` | 3% | Ah, a ship bringing at a low and anxious pitch. I am prism under rain. I mine the rubble here for relic stone, which reads like old poetry with the vowels taken out. |
| `quill-farwatch-lab.job.p2` | 3% | Bring it home and on the way give me three focus scans, a shardling, a ray and a crawler from close in. They tell me what has them on edge. The probe may tell me why. |
| `mara-no-captain.kade` | 2% | Captain Cade runs the red wake in the drift. He sits in the middle of the armada and charges the dead for parking. He's polite, he's patient, and he has never once lost money. I'd rather owe him nothing. We'll see how that goes. |
| `dory-stranded.rescue` | 2% | Ten units straight into the loop and she's breathing. You didn't have to. Most pilots out here would have taken the pod and been right to by salvage law. I'll tell the Union office a contractor stopped for me. They keep a list of those two. |
| `brrk-first-contact.static` | 0% | No language detected. |
| `kade-hearing.rook` | 0% | Withdrawn, the consortium posted its bounty on the evidence it had, and it has better evidence now. Customs will amend the file. Inspector Varga has already asked to sign the amendment. |
| `mara-crownbreaker.call` | 0% | Mara, I hear the Crown Commons is empty again. Whatever you did, it worked. |
| `nim-tave-core-tagged.tave` | 0% | Then she went quiet with full bins which is the worst way to go quiet. Captain, the hollow beside your tag is clear for a reason. Report to the watch and do not go in there alone. |
| `banda-crown-watch.claim.p2` | 0% | The Union's position is that the Crown should go to someone who will dig it. Ideally us. Practically, someone flying under our Charter. |
| `ivo-pale-call.cores` | 0% | Ships, eventually. A shipyard wants four power cores before it lays a keel, and every medium hull wants four more. I've built hulls from other people's parts for 20 years. I'd like to see you build one from your own. |
| `kade-crownbreaker.fight-warn.p3` | 0% | Retreat if you must, she will wait where you left her. I would. |
| `rook-comet-patent.licensed.p2` | 0% | The consortium will remember it, so regrettably will its lawyers. |
| `varga-checkpoint.again` | 0% | Transponder read. Again. You are becoming a regular captain, which on my forms is a box I have to tick. Anything to declare. |
| `brrk-ember-run.hello.p2` | 0% | I have a family matter and you have a ship. These two facts want to meet. |
| `achterberg-survey.crownbreaker.p2` | 0% | It's terrible engineering and it is going to keep working, which is the worst kind. Please don't let it ram the crown. I've only just finished measuring it. |
| `banda-crown-watch.bye` | 0% | Back to it then. It is a very exciting filing. Some days it gets a new staple. |
| `pip-vault-heart.deed` | 0% | Someone who expected to be dead for a long time and wanted to be polite about it. I approve of the paperwork. |
| `ivo-ore-crown.helix` | 0% | Helix wants the crown so it can sell us our own alloy at Helix prices. That's not a conspiracy, it's their business plan and Rook will show you the slides. Between us, I'd rather lose to a better claim than win on paper, but I'd rather not lose. |
| `kade-armada.paid` | 0% | We have a clean ledger, you and I. Rare, do not spoil it. |
| `prism-under-rain-vault.opened` | 0% | It sang! The whole nave sang one chord, and then it was silent again. A bell's silence now, after the strike. Whatever the heart told you, the rubble is louder now. The poetry has vowels. |
| `vess-salvage-broker.dealt` | 0% | Nobody's captain. Bring me salvage or bring me a seed capsule. I pay well for one and very well for the other. |
| `dory-stranded.later` | 0% | I'll be here, not going anywhere, literally. The Foundry Exchange sells coolant and any refinery makes it out of water ice. |
