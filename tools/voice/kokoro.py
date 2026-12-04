"""Kokoro-82M adapter for tools/voice/render.ts (M5-VOICE-01). Authoring tool only: never run by CI,
`npm run check` or the game.

    python -I tools/voice/kokoro.py <jobs.json>

jobs.json: {"model": path, "modelSha256": hex, "lexicon": dir, "voices": dir,
            "voiceSha256": {name: hex}, "jobs": [{"text", "voice" | "blend", "speed", "accent", "out"}]}

A job names one voice, or a blend: [[name, weight], ...]. A blend is the weighted mean of the voices' style
vectors (M5-VOICE-02): Kokoro's voices are points in one style space, so a female and a male voice averaged
give a voice between them (the Klykk's androgynous voice). Weights are normalised to sum to 1.

Loads the official ONNX export (onnx-community/Kokoro-82M-v1.0-ONNX) with onnxruntime: the model and the
voice style arrays are plain data (ONNX graph, float32 .bin), never PyTorch pickles. Every file's SHA-256
is checked against the tracked record (audio/voice/engines.json) before it is read.

Phonemes: misaki's English lexicon (us_gold/us_silver or gb_gold/gb_silver JSON, read as data from the
misaki 0.9.4 wheel; none of misaki's code is imported) and, for words it does not list, eSpeak NG's IPA
(the system espeak-ng binary) mapped to Kokoro's symbols the way misaki's own espeak fallback maps them.
A word can carry its own phonemes inline as [Word](/phonemes/), Kokoro's convention, for alien names.

Regional English (M5-VOICE-06 accent options; since M5-VOICE-07 also the cast's people accents): a job's accent may be `espeak:<variant>`, one of eSpeak NG's
regional English voices (ACCENTS below; never an MBROLA voice). Then every phrase is phonemised by eSpeak NG in that
variant (Scottish, Lancashire, West Midlands, RP, Caribbean, New York City) and only the diphthongs and affricates
are mapped to Kokoro's symbols, so the variant's own vowels, r and th survive: a real accent in the phonemes, not
just in the voice's colour.
"""
import hashlib
import json
import re
import subprocess
import sys
import wave

import numpy as np
import onnxruntime as ort

RATE = 24000

# Kokoro v1.0 vocabulary (config.json of the export; ids are the model's input ids).
VOCAB = {';': 1, ':': 2, ',': 3, '.': 4, '!': 5, '?': 6, '—': 9, '…': 10, '"': 11, '(': 12, ')': 13, '“': 14, '”': 15, ' ': 16, '̃': 17, 'ʣ': 18, 'ʥ': 19, 'ʦ': 20, 'ʨ': 21, 'ᵝ': 22, 'ꭧ': 23, 'A': 24, 'I': 25, 'O': 31, 'Q': 33, 'S': 35, 'T': 36, 'W': 39, 'Y': 41, 'ᵊ': 42, 'a': 43, 'b': 44, 'c': 45, 'd': 46, 'e': 47, 'f': 48, 'h': 50, 'i': 51, 'j': 52, 'k': 53, 'l': 54, 'm': 55, 'n': 56, 'o': 57, 'p': 58, 'q': 59, 'r': 60, 's': 61, 't': 62, 'u': 63, 'v': 64, 'w': 65, 'x': 66, 'y': 67, 'z': 68, 'ɑ': 69, 'ɐ': 70, 'ɒ': 71, 'æ': 72, 'β': 75, 'ɔ': 76, 'ɕ': 77, 'ç': 78, 'ɖ': 80, 'ð': 81, 'ʤ': 82, 'ə': 83, 'ɚ': 85, 'ɛ': 86, 'ɜ': 87, 'ɟ': 90, 'ɡ': 92, 'ɥ': 99, 'ɨ': 101, 'ɪ': 102, 'ʝ': 103, 'ɯ': 110, 'ɰ': 111, 'ŋ': 112, 'ɳ': 113, 'ɲ': 114, 'ɴ': 115, 'ø': 116, 'ɸ': 118, 'θ': 119, 'œ': 120, 'ɹ': 123, 'ɾ': 125, 'ɻ': 126, 'ʁ': 128, 'ɽ': 129, 'ʂ': 130, 'ʃ': 131, 'ʈ': 132, 'ʧ': 133, 'ʊ': 135, 'ʋ': 136, 'ʌ': 138, 'ɣ': 139, 'ɤ': 140, 'χ': 142, 'ʎ': 143, 'ʒ': 147, 'ʔ': 148, 'ˈ': 156, 'ˌ': 157, 'ː': 158, 'ʰ': 162, 'ʲ': 164, '↓': 169, '→': 171, '↗': 172, '↘': 173, 'ᵻ': 177}

# eSpeak IPA to Kokoro symbols (misaki 0.9.4 espeak.py EspeakFallback.E2M, longest first).
E2M = sorted({
    'ʔˌn̩': 'ʔn', 'ʔn̩': 'ʔn', 'a^ɪ': 'I', 'a^ʊ': 'W', 'd^ʒ': 'ʤ', 'e^ɪ': 'A', 'e': 'A', 't^ʃ': 'ʧ',
    'ɔ^ɪ': 'Y', 'ə^l': 'ᵊl', 'ʲo': 'jo', 'ʲə': 'jə', 'ʲ': '', 'ɚ': 'əɹ', 'r': 'ɹ', 'x': 'k', 'ç': 'k', 'ɐ': 'ə',
    'ɬ': 'l', '̃': '',
}.items(), key=lambda kv: -len(kv[0]))

# eSpeak NG regional English voices allowed for accents (M5-VOICE-06; kept equal to REGIONAL in tools/voice/recipes.ts); all gmw/, none MBROLA.
ACCENTS = {'en-gb-scotland', 'en-gb-x-gbclan', 'en-gb-x-gbcwmd', 'en-gb-x-rp', 'en-029', 'en-us-nyc', 'en-us', 'en-gb'}
# Regional IPA to Kokoro symbols: only the diphthongs and affricates Kokoro writes as one symbol; everything else kept.
ACCENT_MAP = [('a^ɪ', 'I'), ('a^ʊ', 'W'), ('e^ɪ', 'A'), ('ɔ^ɪ', 'Y'), ('o^ʊ', 'O'), ('ə^ʊ', 'Q'), ('d^ʒ', 'ʤ'), ('t^ʃ', 'ʧ'), ('ʉ', 'u'), ('ɚ', 'əɹ'), ('^', '')]

PUNCT = set(';:,.!?—…"()“”')
TOKEN = re.compile(r"\[([^\]]+)\]\(/([^/]+)/\)|([A-Za-z][A-Za-z']*)|([0-9]+)|([;:,.!?—…\"()“”])")


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def checked(path, want):
    got = sha256(path)
    if got != want:
        raise SystemExit(f'kokoro.py: {path} has SHA-256 {got}, the tracked record says {want}; refusing to load it')
    return path


class G2P:
    def __init__(self, lexicon_dir, british):
        self.british = british
        prefix = 'gb' if british else 'us'
        self.lex = {}
        for name in (f'{prefix}_silver.json', f'{prefix}_gold.json'):  # gold last: it wins
            with open(f'{lexicon_dir}/{name}', encoding='utf-8') as f:
                self.lex.update(json.load(f))
        self.cache = {}

    def lookup(self, word):
        for w in (word, word.lower(), word.capitalize()):
            v = self.lex.get(w)
            if isinstance(v, dict):
                v = v.get('DEFAULT') or next((x for x in v.values() if x), None)
            if v:
                return v
        lw = word.lower()
        if lw.endswith("'s") and self.lookup(lw[:-2]):
            base = self.lookup(lw[:-2])
            return base + ('ᵻz' if base[-1] in 'szʃʒʧʤ' else 's' if base[-1] in 'ptkfθ' else 'z')
        return None

    def espeak(self, word):
        if word in self.cache:
            return self.cache[word]
        out = subprocess.run(['espeak-ng', '-q', '--ipa', '--tie=^', '-v', 'en-gb' if self.british else 'en-us', word], capture_output=True, text=True, check=True).stdout
        ps = ' '.join(out.split())
        for old, new in E2M:
            ps = ps.replace(old, new)
        ps = re.sub(r'(\S)̩', r'ᵊ\1', ps).replace(chr(809), '')
        if self.british:
            ps = ps.replace('e^ə', 'ɛː').replace('iə', 'ɪə').replace('ə^ʊ', 'Q')
        else:
            ps = ps.replace('o^ʊ', 'O').replace('ɜːɹ', 'ɜɹ').replace('ɜː', 'ɜɹ').replace('ɪə', 'iə').replace('ː', '')
        ps = ps.replace('o', 'ɔ').replace('ɾ', 'T').replace('ʔ', 't').replace('^', '')
        self.cache[word] = ps
        return ps

    def word(self, w):
        hit = self.lookup(w)
        if hit:
            return hit
        if '-' in w:
            return ' '.join(self.word(p) for p in w.split('-') if p)
        return self.espeak(w)

    def __call__(self, text):
        text = text.replace('...', '…').replace(' - ', ' — ')
        parts = []
        words = []
        # Hyphenated words come apart into words (the word pattern has no hyphen), as Kokoro reads them.
        for m in TOKEN.finditer(text):
            override, phon, word, number, punct = m.groups()
            if override:
                parts.append(('w', phon))
            elif word:
                parts.append(('w', self.word(word)))
            elif number:
                parts.append(('w', self.espeak(number)))
            else:
                parts.append(('p', punct))
            words.append(override or word or number or punct)
        # Function words as misaki's special cases read them (it uses part-of-speech tags; the article reading is
        # by far the common one in these lines): "a" is ɐ, not the letter; "the" is ði before a vowel.
        vowels = 'AIOWYaeiouæɑɒɔəɛɜɪʊʌᵊ'
        for i, (kind, s) in enumerate(parts):
            if kind != 'w':
                continue
            nxt = next((p for k, p in parts[i + 1:] if k == 'w'), '')
            starts_vowel = nxt.lstrip('ˈˌ')[:1] in vowels
            if s in ('ˈA', 'A') and words[i] in ('a', 'A'):
                parts[i] = ('w', 'ɐ')
            elif words[i] in ('an', 'An'):
                parts[i] = ('w', 'ɐn')
            elif words[i] in ('the', 'The', 'THE'):
                parts[i] = ('w', 'ði' if starts_vowel else 'ðə')
            elif words[i] in ('to', 'To'):
                parts[i] = ('w', 'tʊ' if starts_vowel else 'tə')
            elif words[i] == 'I':
                parts[i] = ('w', 'ˌI')
        out = ''
        for kind, s in parts:
            if kind == 'p':
                out = out.rstrip() + s + ' '
            else:
                out += s + ' '
        return ''.join(c for c in out.strip() if c in VOCAB)


class RegionalG2P:
    """Phonemes from an eSpeak NG regional English voice, phrase by phrase (M5-VOICE-06 accent options)."""

    def __init__(self, variant):
        if variant not in ACCENTS:
            raise SystemExit(f'kokoro.py: accent espeak:{variant} is not an allowed regional English voice')
        self.variant = variant

    def phrase(self, words):
        out = subprocess.run(['espeak-ng', '-q', '--ipa', '--tie=^', '-v', self.variant, ' '.join(words)], capture_output=True, text=True, check=True).stdout
        ps = ' '.join(out.split())
        ps = re.sub(r'(\S)̩', r'ᵊ\1', ps)
        for old, new in ACCENT_MAP:
            ps = ps.replace(old, new)
        return ps

    def __call__(self, text):
        text = text.replace('...', '…').replace(' - ', ' — ')
        out = ''
        run = []

        def flush():
            nonlocal out, run
            if run:
                out += self.phrase(run) + ' '
                run = []
        for m in TOKEN.finditer(text):
            override, phon, word, number, punct = m.groups()
            if override:
                flush()
                out += phon + ' '
            elif word or number:
                run.append(word or number)
            else:
                flush()
                out = out.rstrip() + punct + ' '
        flush()
        return ''.join(c for c in out.strip() if c in VOCAB)


def chunks(ps, limit=400):
    """Split a long phoneme string at sentence ends so each piece stays in the model's best range."""
    if len(ps) <= limit:
        return [ps]
    pieces, cur = [], ''
    for sent in re.split(r'(?<=[.!?…])\s+', ps):
        if cur and len(cur) + len(sent) + 1 > limit:
            pieces.append(cur)
            cur = sent
        else:
            cur = f'{cur} {sent}'.strip()
    if cur:
        pieces.append(cur)
    return pieces


def main():
    spec = json.load(open(sys.argv[1], encoding='utf-8'))
    sess = ort.InferenceSession(checked(spec['model'], spec['modelSha256']), providers=['CPUExecutionProvider'])
    g2p = {False: G2P(spec['lexicon'], False), True: G2P(spec['lexicon'], True)}
    regional = {}

    def phonemise(text, accent):
        if accent and accent.startswith('espeak:'):
            variant = accent.split(':', 1)[1]
            if variant not in regional:
                regional[variant] = RegionalG2P(variant)
            return regional[variant](text)
        return g2p[accent == 'gb'](text)
    styles = {}
    report = []
    def style_of(name):
        if name not in styles:
            path = f"{spec['voices']}/{name}.bin"
            styles[name] = np.fromfile(checked(path, spec['voiceSha256'][name]), dtype=np.float32).reshape(-1, 1, 256)
        return styles[name]

    for job in spec['jobs']:
        blend = job.get('blend') or [[job['voice'], 1.0]]
        total = sum(w for _, w in blend)
        if total <= 0:
            raise SystemExit('kokoro.py: a blend needs a positive total weight')
        mixed = sum(style_of(name).astype(np.float64) * (w / total) for name, w in blend).astype(np.float32)
        ps = phonemise(job['text'], job.get('accent'))
        audio = []
        for piece in chunks(ps):
            ids = [VOCAB[c] for c in piece][:510]
            style = mixed[len(ids)]
            wav = sess.run(None, {'input_ids': np.array([[0, *ids, 0]], dtype=np.int64), 'style': style, 'speed': np.array([job.get('speed', 1.0)], dtype=np.float32)})[0][0]
            audio.append(wav)
            audio.append(np.zeros(int(RATE * 0.12), dtype=np.float32))
        pcm = np.concatenate(audio[:-1]) if audio else np.zeros(RATE // 10, dtype=np.float32)
        pcm16 = (np.clip(pcm, -1, 1) * 32767).astype('<i2')
        with wave.open(job['out'], 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(pcm16.tobytes())
        report.append({'out': job['out'], 'phonemes': ps, 'seconds': round(len(pcm) / RATE, 3)})
    json.dump(report, sys.stdout, ensure_ascii=False)


if __name__ == '__main__':
    main()
