"""Intelligibility check for translator voices (M5-VOICE-01). QA tool only: never run by CI, the build or the game.

    python -I tools/voice/asr-check.py <whisper-dir> <jobs.json>

jobs.json: [{"file": path, "ref": "the words that should be heard"}, ...]. Prints JSON: per file, what a speech
recogniser heard and the word error rate (WER) against `ref`.

A machine stand-in for a listener, not a replacement for one: Whisper base.en (OpenAI, Apache-2.0) from the
ONNX export onnx-community/whisper-base.en, run with onnxruntime (graph files only; no pickles). Greedy decoding,
no timestamps, one 30 s window. A lower WER means the words survived the translator chain; it says nothing about
whether the voice is charming.
"""
import json
import subprocess
import sys

import numpy as np
import onnxruntime as ort

RATE = 16000
N_FFT = 400
HOP = 160
SOT, NO_TIMESTAMPS, EOT = 50257, 50362, 50256


def load(path):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def mel_filters(n_mels=80):
    # Slaney-style mel filterbank (librosa's default, as Whisper uses), 0-8 kHz.
    def hz_to_mel(f):
        f = np.asarray(f, dtype=np.float64)
        lin = f / (200.0 / 3)
        log = 15.0 + np.log(np.maximum(f, 1e-10) / 1000.0) / (np.log(6.4) / 27.0)
        return np.where(f >= 1000.0, log, lin)

    def mel_to_hz(m):
        m = np.asarray(m, dtype=np.float64)
        lin = m * (200.0 / 3)
        log = 1000.0 * np.exp((np.log(6.4) / 27.0) * (m - 15.0))
        return np.where(m >= 15.0, log, lin)

    fft_freqs = np.linspace(0, RATE / 2, N_FFT // 2 + 1)
    mel_pts = mel_to_hz(np.linspace(hz_to_mel(0), hz_to_mel(RATE / 2), n_mels + 2))
    fdiff = np.diff(mel_pts)
    ramps = mel_pts[:, None] - fft_freqs[None, :]
    weights = np.zeros((n_mels, len(fft_freqs)))
    for i in range(n_mels):
        lower = -ramps[i] / fdiff[i]
        upper = ramps[i + 2] / fdiff[i + 1]
        weights[i] = np.maximum(0, np.minimum(lower, upper))
    weights *= (2.0 / (mel_pts[2:n_mels + 2] - mel_pts[:n_mels]))[:, None]
    return weights.astype(np.float32)


def features(audio, filters):
    audio = np.pad(audio[: RATE * 30], (0, max(0, RATE * 30 - len(audio))))
    padded = np.pad(audio, (N_FFT // 2, N_FFT // 2), mode='reflect')
    window = (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(N_FFT) / N_FFT)).astype(np.float32)
    frames = np.lib.stride_tricks.sliding_window_view(padded, N_FFT)[::HOP]
    power = np.abs(np.fft.rfft(frames * window, axis=1)) ** 2
    power = power[:-1].T
    log = np.log10(np.maximum(filters @ power, 1e-10))
    log = np.maximum(log, log.max() - 8.0)
    return ((log + 4.0) / 4.0)[None].astype(np.float32)


def byte_decoder():
    bs = list(range(ord('!'), ord('~') + 1)) + list(range(ord('¡'), ord('¬') + 1)) + list(range(ord('®'), ord('ÿ') + 1))
    cs = bs[:]
    n = 0
    for b in range(256):
        if b not in bs:
            bs.append(b)
            cs.append(256 + n)
            n += 1
    return {chr(c): b for b, c in zip(bs, cs)}


def words(text):
    out = []
    for w in ''.join(c.lower() if c.isalnum() or c == "'" else ' ' for c in text).split():
        out.append(w.strip("'"))
    return [w for w in out if w]


def wer(ref, hyp):
    r, h = words(ref), words(hyp)
    d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        prev, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            cur = min(d[j] + 1, d[j - 1] + 1, prev + (r[i - 1] != h[j - 1]))
            prev, d[j] = d[j], cur
    return d[len(h)] / max(1, len(r))


def main():
    root = sys.argv[1]
    jobs = json.load(open(sys.argv[2], encoding='utf-8'))
    enc = ort.InferenceSession(f'{root}/onnx/encoder_model.onnx', providers=['CPUExecutionProvider'])
    dec = ort.InferenceSession(f'{root}/onnx/decoder_model.onnx', providers=['CPUExecutionProvider'])
    vocab = json.load(open(f'{root}/tokenizer.json', encoding='utf-8'))['model']['vocab']
    inverse = {v: k for k, v in vocab.items()}
    bd = byte_decoder()
    filters = mel_filters()
    out = []
    for job in jobs:
        hidden = enc.run(None, {'input_features': features(load(job['file']), filters)})[0]
        tokens = [SOT, NO_TIMESTAMPS]
        for _ in range(160):
            logits = dec.run(['logits'], {'input_ids': np.array([tokens], dtype=np.int64), 'encoder_hidden_states': hidden})[0]
            nxt = int(np.argmax(logits[0, -1]))
            if nxt == EOT:
                break
            tokens.append(nxt)
        text = bytes(bd[c] for t in tokens[2:] if t < EOT for c in inverse.get(t, '')).decode('utf-8', errors='replace').strip()
        out.append({'file': job['file'], 'heard': text, 'wer': round(wer(job['ref'], text), 3)})
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
