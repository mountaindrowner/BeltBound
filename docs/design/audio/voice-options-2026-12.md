# Voice options for the intro and beyond (research, 2026-12-07)

Status: **research only.** Nothing was installed, no account was made, no paid or free API was called, and no website demo was used. One small Hugging Face download (a 4.5 KB `config.json`) and one 1 KB range read of a model file were made to check that downloads work here. Quality notes come from public leaderboards, model cards and reviews, **not from our own listening**. Prices and terms change; the owner should look at the live pages before paying.

Owner's ask (Decisions, 2026-12-05 round): "really high quality AI voice creators", maybe "a trial of 11 Labs without having to sign up, like the free stuff, if possible, so we can voice the intro, maybe".

## What we have today

- Every voiced line (741 clips) is rendered offline by our own pipeline: Kokoro-82M v1.0 (Apache-2.0 code and weights, official ONNX export run with onnxruntime, SHA-256 checked), eSpeak NG for garble only, our own motion and radio/translator chain (`tools/voice/`, `audio/voice/cast.json`, `audio/provenance/voice.m5-voice-03.md`). Character voices are blends of Kokoro's preset voices; no person's voice was cloned.
- **The intro is not voiced.** It is six beats in `src/render/intro-script.ts`: five narrator lines and PIP's "Emergency power. Hello. I am PIP." That is about **720 characters**, under a minute of speech. Even twenty takes of every line is only about 15,000 characters, so any option below can afford it.
- Kokoro is clean and fast but flat for dramatic narration. That is the gap the owner is hearing.

## 1. ElevenLabs: the short answer

**A free, no-sign-up ElevenLabs voice for the game's intro is not possible.**

- **No account, no audio.** ElevenLabs' own quickstart starts with "create your free ElevenLabs account". The no-account parts of the website are listen-only preset samples. We will not script or scrape those pages, and anything made that way would fall under free-user terms anyway.
- **Free plan (needs an account):** 10,000 credits a month. ElevenLabs' Terms of Use say a Free User "may only use the Services for non-commercial purposes". The Help Center says the free plan "does not include a commercial license and cannot be used for any commercial purpose". Anything shared non-commercially must credit "elevenlabs.io" or "11.ai". Audio made on the free plan **never** becomes commercial, even if you upgrade later: "Content created outside of a paid subscription (before or after) cannot be used commercially".
- **Cheapest commercial plan: Starter, $6 a month** (about $5 a month billed yearly). It gives 30,000 credits a month, a commercial licence and Instant Voice Cloning. The pricing page has shown a $1 first month as a promotion; one report dates that offer to 18 October 2026, so it may have ended. Creator costs $22 a month (121,000 credits, Professional Voice Cloning) and Pro costs $99 a month (600,000 credits).
- **One paid month is enough for the intro.** Audio made while subscribed "can be used commercially, and indefinitely". The owner could subscribe for one month, make and download the takes, then cancel. Download everything first: ElevenLabs does not promise to keep your files after you downgrade.
- **Games are allowed.** The ElevenCreative terms let paid output go into games and other productions. You may not sell or license the clips on their own, or hand them out as loose sample files. Lines built into the game are fine.
- **Best models today:** Eleven v4 (launched 28 September 2026) and v3 both take audio tags such as `[whispers]`, `[sighs]` and `[laughs]` for delivery. The API list price is reported at $80 per million characters for v4 and $40 for v4 Turbo. Through the website, a Starter plan's credits cover this.
- **Things to watch:**
  - Some Voice Library voices carry restrictions set by their owners, or cost extra credits.
  - Pick a default voice or one made with Voice Design. Never clone a real person without their written consent.
  - ElevenLabs' docs say the current Default voices expire on 31 December 2026. We could not confirm the details, so if the owner picks a default voice, render before then or check its status.

Note: `elevenlabs.io` is not reachable from this sandbox, so we could not open the official pages directly. The ElevenLabs facts above come from search-engine extracts of ElevenLabs' own pages (URLs below). The owner should confirm the price on the live pricing page before paying.

## 2. Other hosted voice services

All of these need an account and an API key or console login. Using any of them needs the owner's approval, and none can be tried from here without signing up.

| Service | Free allowance | Commercial use of the audio | Paid price | Notes |
|---|---|---|---|---|
| ElevenLabs | 10k credits/month, account required | Free: **no** (attribution required). Paid: yes, and it stays yours after you cancel | Starter $6/mo; Creator $22/mo | Best-known quality; v4 tops vendor benchmarks; audio tags |
| Hume Octave | 10k characters/month | Free and Starter: **no** (Hume's TTS FAQ) | Creator about $14/mo (third-party figure) | Voices designed from a text description; strong on emotion |
| Inworld TTS | small trial credit | Check the terms (we found no clear statement) | TTS-2 about $25 per million characters on demand | Ranks well; cheap per character; built for games and agents |
| Google Cloud TTS (Chirp 3 HD, Gemini-TTS) | 1M Chirp 3 HD characters a month, plus $300 of new-account credit | Paid cloud service; check Google's service terms | $30 per million characters after the free allowance | Needs a billing account (a card) even for the free allowance |
| Azure AI Speech (neural) | F0 tier: 0.5M characters a month | Forum answers disagree on whether F0 audio may be used commercially. Treat the free tier as **not safe** | $15 per million characters | Needs an Azure subscription |
| OpenAI `gpt-4o-mini-tts` | none | Yes, but you **must tell players the voice is AI-generated** | token-priced, about $0.015 per minute (community estimate) | Shutting down on **6 January 2027**: avoid |

For a one-off intro, ElevenLabs Starter for one month is the simplest paid route. It costs a few dollars, and the commercial licence is plain.

## 3. Open models we can run ourselves (free, offline)

Licences were checked on 2026-12-07 against each model's Hugging Face API metadata and model card. Code and weights are judged separately: **the weights licence decides commercial use.** "Gated" means Hugging Face makes you log in and accept terms first, which is a sign-up.

| Model | Quality for narration and characters | Weights licence | Commercial? | Size, CPU | Voice making | Traps |
|---|---|---|---|---|---|---|
| **Kokoro-82M** (in use) | clean, natural, flat for drama | Apache-2.0 | yes | 82M, very fast on CPU | presets and our blends | none known; training data disclosed and attributed |
| **Chatterbox Turbo** (Resemble AI) | strong, expressive; tags like `[laugh]` and `[chuckle]` | MIT | yes | 350M; **official ONNX export** (`ResembleAI/chatterbox-turbo-ONNX`), 8-bit set about 1.1 GB, fp32 about 3.2 GB; runs on onnxruntime, no PyTorch | clones from a reference clip | **retired, no updates since Aug 2026**. Training data not disclosed. Has an optional watermark. Clone only voices we own |
| Chatterbox / Multilingual (original) | strong; has an "exaggeration" knob | MIT | yes | 500M; community ONNX exports | reference clip | same as Turbo |
| **Qwen3-TTS** 0.6B / 1.7B (Alibaba) | very good; follows spoken-style instructions | Apache-2.0 | yes | 1.7B VoiceDesign about 4.5 GB; needs PyTorch; Qwen says 10-50x slower on CPU than GPU | **designs a voice from a written description**; also clones | PyTorch install problem in this sandbox (section 4) |
| **VoxCPM2** (OpenBMB, Apr 2026) | very good, 48 kHz | Apache-2.0 | yes | 2B, about 8 GB VRAM; near real time only on strong CPUs | voice design from text, cloning | needs PyTorch; heavy |
| Pocket TTS (Kyutai) | good for its size | CC-BY-4.0 (credit Kyutai) | yes, with credit | 100M, about 6x real time on 2 CPU cores | 20+ preset voices; cloning weights gated | needs PyTorch. **Each preset voice has its own licence**: some come from Expresso, which is CC-BY-NC (non-commercial). Check each voice |
| Dia / Dia2 (Nari Labs) | expressive two-speaker dialogue with laughs | Apache-2.0 | yes | 1.6-2B, GPU in practice | random voice unless given an audio prompt | card calls it "intended for research and educational use"; English only; max 2 minutes |
| Maya1 (Maya Research) | expressive, emotion tags | Apache-2.0 | yes | 3.3B, single GPU | voice from a text description | GPU only; Llama-style architecture (Apache as declared) |
| Sesame CSM-1B | expressive conversation | Apache-2.0 | yes | 1B, GPU | prompt audio | **gated** (login), and it needs Llama-3.2 tokenizer access |
| Orpheus 3B (Canopy Labs) | very expressive | tagged Apache-2.0, but **built on Llama-3.2-3B** | probably, under Llama 3.2 Community Licence terms | 3B, GPU | presets, cloning | **gated**; Llama licence trap ("Built with Llama", acceptable-use policy) |
| NeuTTS Air (Neuphonic) | good, made for CPU | Apache-2.0 | yes | 0.5B, GGUF on CPU | cloning | **gated**; watermarked |
| Zonos v0.1 (Zyphra) | good | Apache-2.0 | yes | about 1.6B, GPU | cloning, emotion | uses eSpeak phonemes (GPL tool) |
| IndexTTS2 (bilibili) | very expressive, emotion control | bilibili Model Use License | yes for us, under a custom licence | GPU | cloning | custom licence: revocable; separate licence needed above 100M MAU or RMB 1bn revenue; may not be used to train other models |
| Step-Audio-EditX | top open model on one leaderboard | code Apache-2.0; **weights licence not stated** | unclear | 12-16 GB GPU | editing, emotion | unclear licence: avoid |
| Fish Audio S2 Pro | top open-weights arena scores | Fish Audio Research License | **no** (paid licence needed) | 4.4B, GPU | cloning | non-commercial |
| Voxtral TTS (Mistral) | high | CC-BY-NC-4.0 | **no** | 4B | cloning | non-commercial |
| Breeze TTS 2 | reported top of an open arena (Aug 2026) | reported non-commercial | **no** | GPU | | unconfirmed; gated |
| F5-TTS | good cloning | CC-BY-NC-4.0 | **no** | GPU | cloning | non-commercial (Emilia data) |
| XTTS-v2 (Coqui) | good | Coqui Public Model License | **no** | GPU | cloning | non-commercial; Coqui closed, so there is nobody to buy a licence from |
| StyleTTS 2 | good | MIT with conditions | yes, with care | small | presets, cloning | you must tell listeners the speech is synthetic unless you have the voice owner's permission |
| Piper | fair, robotic | engine GPL-3.0; voices vary | depends on the voice | tiny, CPU | presets | many English voices trained on research-only data (already rejected 2026-11-30) |
| Kyutai TTS 1.6B | good | CC-BY-4.0 | yes, with credit | 1.6B, GPU | voice embeddings | credit needed |

Cloning and consent: every cloning model here forbids cloning a person without their explicit consent (Pocket TTS, Dia, Maya1 and others say so in their cards). For BELTBORN, the safe reference voices are our own synthetic Kokoro renders, or a real person who signs a release, such as the owner.

## 4. Can we try one here?

Checks made on 2026-12-07:

- **Hugging Face downloads work.** `config.json` from `Qwen/Qwen3-TTS-12Hz-0.6B-Base` returned 200 (4,494 bytes). A 1 KB range read of a model file through the Xet CDN (`us.aws.cdn.hf.co`) returned 206. The Hugging Face API answered for every model listed above.
- **PyPI works.**
- **Disk:** 6.9 GB free. **CPU:** 4 cores, 15 GB RAM. **onnxruntime** 1.29.0 and **numpy** are already installed system-wide, and **ffmpeg** is present.
- **PyTorch is the blocker.** `download.pytorch.org`, the host for CPU-only builds, is refused by the proxy (403). PyPI's Linux `torch` 2.15.0 is a 514 MB wheel that also pulls CUDA packages (cuDNN, NCCL, cuSPARSELt, NVSHMEM, Triton), several more GB. That leaves too little disk for comfort. So Qwen3-TTS, VoxCPM2, Pocket TTS, Dia and the rest are **not practical here** unless `download.pytorch.org` is allowed, or the owner runs them on their own PC.
- **Chatterbox Turbo is feasible here without PyTorch.** Resemble AI publishes an official ONNX export (MIT) that runs on the onnxruntime we already use for Kokoro.

### What a Chatterbox Turbo trial would install (not done; the lead decides)

Everything would go in the scratchpad (`/tmp/claude-0/-home-user-BeltBound/0c1efa1a-9595-5dc0-aa9e-9c1755a5316c/scratchpad/voice-trial/`). Nothing would be added to the project.

1. **Model:** `ResembleAI/chatterbox-turbo-ONNX`, pinned at revision `d21799bd0354adb85e348b8a0442a8405110a2cf` (MIT, ungated). Download only the 8-bit set: `onnx/{speech_encoder,embed_tokens,language_model,conditional_decoder}_quantized.onnx` with their `.onnx_data` files, about 1.07 GB. Also download `tokenizer.json` (3.4 MB) and the small config JSONs. Record each file's SHA-256 against the Hub's `X-Linked-ETag`, as M5-VOICE-01 did. If 8-bit sounds rough, the fp32 set is about 3.2 GB and still fits.
2. **Python:** a venv with `--system-site-packages` (to reuse onnxruntime and numpy), plus `tokenizers==0.23.3` (Hugging Face, Apache-2.0, a 3.3 MB binary wheel installed with `--only-binary :all:`). The model card's example also uses `transformers` and `librosa`. A short adapter can do without them: `tokenizers` reads `tokenizer.json`, and ffmpeg handles resampling. That needs checking.
3. **Reference voice:** a 10-15 second **dry Kokoro render** from our own pipeline, for example a narrator blend of `bm_fable` or `bm_george`. Chatterbox copies the timbre of the reference, so the trial clones only a synthetic voice and no person.
4. **Render:** the five narrator beats and PIP's line, a few takes each. Leave the optional watermark on or off as the owner prefers; it is not a licence condition. CPU speed on 4 cores is unmeasured; we expect minutes, not hours, for under a minute of audio.
5. **Compare:** put the takes next to Kokoro renders of the same lines on a listening page for the owner. Nothing goes into `audio/` until the owner approves. If approved, it becomes a new engine adapter in `tools/voice/` with a provenance record like `voice.m5-voice-03.md`, credits for MIT/Resemble AI, and a note that the model is retired.

Network: Hugging Face is already allowed, so no new host is needed. Nothing ships in the game except the rendered MP3s.

## 5. Recommendation

1. **Free and commercially safe for the intro:** trial **Chatterbox Turbo (MIT, official ONNX)** here with a synthetic Kokoro reference voice. It is the only clearly licensed, expressive model that runs on this machine without PyTorch.
   - If the owner would rather describe the narrator in words ("a weathered, wry woman in her fifties, unhurried"), the best free choice is **Qwen3-TTS 1.7B VoiceDesign (Apache-2.0)**, with **VoxCPM2 (Apache-2.0)** as the alternative. Either needs PyTorch: allow `download.pytorch.org` for this environment, or run it on the owner's PC (fast with an NVIDIA GPU).
   - Keep Kokoro as the baseline and fallback.
2. **If the owner wants to pay:** **ElevenLabs Starter, about $6 for one month**, on the owner's own account.
   - Use Eleven v4 (or v3) with audio tags, and a default voice or a Voice Design voice. Do not clone a real person, and avoid restricted Voice Library voices.
   - Make all the intro takes in that month, download them, then cancel. The commercial licence for those clips continues.
   - First check the live price and terms, and the default-voice expiry on 31 December 2026.
   - The clips then get a provenance record like our other audio.
3. **Not recommended:**
   - the ElevenLabs free plan or any no-account route (non-commercial, attribution required)
   - Azure F0 audio (commercial rights disputed)
   - OpenAI TTS (shuts down in January 2027; requires an AI disclosure)
   - any non-commercial weights: F5-TTS, XTTS-v2, Fish S2 Pro, Voxtral TTS, Breeze TTS 2
   - unclear or gated licences (Step-Audio-EditX, Orpheus) without a closer read
4. **Scope note:** voicing the intro narrator is new voice work beyond the cast sheet. It is small, but it should get its own ticket.

## Questions for the owner

1. **Is a paid month of ElevenLabs on your own account acceptable for the intro?** Suggested answer: first hear a free Chatterbox trial next to Kokoro. Pay for one ElevenLabs Starter month (about $6) only if neither is good enough.
2. **May we run the Chatterbox Turbo trial in the sandbox?** It needs about 1.1 GB of downloads from Hugging Face, which is already allowed, plus one small Python package. Suggested answer: yes.
3. **Do you want the narrator's voice designed from a written description?** That needs Qwen3-TTS or VoxCPM2, which means allowing `download.pytorch.org` for this environment or running it on your PC. Suggested answer: only if the Chatterbox trial falls short.
4. **Who is the intro's narrator?** A neutral narrator, or a character (for example PIP or a Calloway voice)? Suggested answer: a neutral, wry narrator voice that is distinct from PIP; PIP keeps his own voice for his line.

## Sources (accessed 2026-12-07)

ElevenLabs (official pages, read through search extracts because elevenlabs.io is blocked here):
- Pricing: https://elevenlabs.io/pricing and API pricing: https://elevenlabs.io/pricing/api
- Terms of Use (non-EEA; updated about Oct 2026): https://elevenlabs.io/terms-of-use
- ElevenCreative terms (games, no standalone resale): https://elevenlabs.io/creative-terms
- Billing (free plan: non-commercial with attribution): https://elevenlabs.io/docs/overview/administration/billing
- "Can I publish the content I generate?": https://help.elevenlabs.io/hc/en-us/articles/13313564601361-Can-I-publish-the-content-I-generate-on-the-platform
- "What happens to my content after my subscription ends?": https://help.elevenlabs.io/hc/en-us/articles/15993008593297-What-happens-to-my-content-after-my-subscription-ends
- Quickstart (account required): https://elevenlabs.io/docs/eleven-creative/quickstart
- Voice Library restrictions: https://help.elevenlabs.io/hc/en-us/articles/33569002955153-Why-can-t-I-use-some-voices-from-the-Voice-Library and https://elevenlabs.io/docs/eleven-creative/voices/voice-library
- Eleven v4: https://elevenlabs.io/blog/eleven-v4 ; TechCrunch 2026-09-28: https://techcrunch.com/2026/09/28/elevenlabs-new-v4-speech-model-supports-more-expression-control-and-90-languages/
- Third-party price check: https://dupple.com/learn/is-elevenlabs-free

Other services:
- Hume pricing https://hume.ai/pricing and TTS FAQ https://dev.hume.ai/docs/text-to-speech-tts/faq
- Inworld pricing https://inworld.ai/pricing and billing https://docs.inworld.ai/tts/resources/billing
- Google Cloud TTS pricing https://cloud.google.com/text-to-speech/pricing
- Azure Speech pricing https://azure.microsoft.com/en-us/pricing/details/speech/ ; F0 commercial-use thread https://learn.microsoft.com/en-us/answers/questions/6085784/commercial-use-of-azure-ai-speech-free-tier-f0-neu
- OpenAI TTS guide (disclosure, deprecation) https://developers.openai.com/api/docs/guides/text-to-speech ; service terms https://openai.com/policies/service-terms/

Open models (Hugging Face API `https://huggingface.co/api/models/<id>` and model cards):
- Kokoro https://huggingface.co/hexgrad/Kokoro-82M
- Chatterbox https://huggingface.co/ResembleAI/chatterbox ; Turbo ONNX https://huggingface.co/ResembleAI/chatterbox-turbo-ONNX ; GitHub README (retired Aug 2026) https://github.com/resemble-ai/chatterbox
- Qwen3-TTS https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign ; CPU FAQ https://www.mintlify.com/QwenLM/Qwen3-TTS/resources/faq ; CPU benchmarks https://ocdevel.com/blog/20260711-quantized-cpu-tts
- VoxCPM2 https://huggingface.co/openbmb/VoxCPM2 ; CPU benchmark https://sleepingrobots.com/dreams/voxcpm-strix-halo
- Pocket TTS https://huggingface.co/kyutai/pocket-tts-without-voice-cloning ; voice licences https://huggingface.co/kyutai/tts-voices
- Dia2 https://huggingface.co/nari-labs/Dia2-2B ; Maya1 https://huggingface.co/maya-research/maya1 ; Sesame CSM https://huggingface.co/sesame/csm-1b ; Orpheus https://huggingface.co/canopylabs/orpheus-3b-0.1-ft ; NeuTTS Air https://huggingface.co/neuphonic/neutts-air ; Zonos https://huggingface.co/Zyphra/Zonos-v0.1-transformer
- IndexTTS2 https://huggingface.co/IndexTeam/IndexTTS-2 ; licence https://github.com/index-tts/index-tts/blob/main/LICENSE
- Step-Audio-EditX https://huggingface.co/stepfun-ai/Step-Audio-EditX ; Fish S2 Pro https://huggingface.co/fishaudio/s2-pro ; Voxtral TTS https://huggingface.co/mistralai/Voxtral-4B-TTS-2603 ; F5-TTS https://huggingface.co/SWivid/F5-TTS ; XTTS-v2 https://huggingface.co/coqui/XTTS-v2 ; Kyutai TTS https://huggingface.co/kyutai/tts-1.6b-en_fr
- StyleTTS 2 pretrained-model conditions https://github.com/yl4579/StyleTTS2
- Leaderboards: https://artificialanalysis.ai/text-to-speech/leaderboard/open-weights ; Breeze TTS 2 report https://www.orcarouter.ai/blog/breeze-tts-2-tops-open-weights-speech-arena
- PyPI metadata: https://pypi.org/project/torch/ , https://pypi.org/project/tokenizers/ , https://pypi.org/project/pocket-tts/ , https://pypi.org/project/qwen-tts/ , https://pypi.org/project/voxcpm/
