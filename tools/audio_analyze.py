#!/usr/bin/env python3
"""Measures the WAVs made by tools/audio.mjs (numpy + Pillow only).
audio_analyze.py stats a.wav b.wav …      peak, true-ish peak, LUFS, DC, spectral balance, stereo width
audio_analyze.py onsets a.wav bpm [offset]  how well the energy onsets sit on the 16th grid
audio_analyze.py spec a.wav out.png [t0 t1 fmax]   spectrogram
audio_analyze.py clicks a.wav              sample jumps that stick out of their surroundings
audio_analyze.py f0 a.wav                  pitch track and spectral peaks over time (voices)
"""
import sys, struct, numpy as np
def load(p):
    b = open(p, 'rb').read(); sr = struct.unpack('<I', b[24:28])[0]; return np.frombuffer(b[44:], '<f4').reshape(-1, 2).astype(float), sr
def kw(sr, f):  # K-weighting magnitude²
    s = 2j*np.pi*f
    w1 = 2*np.pi*1681.97; q1 = 0.7072; A = 10**(3.99984/40); h1 = (A*A*0+ (s*s*10**(3.99984/20) + s*w1/q1*10**(3.99984/40) + w1*w1)/(s*s + s*w1/q1 + w1*w1))
    w2 = 2*np.pi*38.135; q2 = 0.5003; h2 = s*s/(s*s + s*w2/q2 + w2*w2)
    return np.abs(h1*h2)**2
def blocks(x, sr, win=.4, hop=.1):
    n = int(win*sr); h = int(hop*sr); K = kw(sr, np.fft.rfftfreq(n, 1/sr)); out = []
    for i in range(0, max(1, len(x)-n+1), h):
        s = x[i:i+n]
        if len(s) < n: s = np.pad(s, ((0, n-len(s)), (0, 0)))
        S = np.abs(np.fft.rfft(s, axis=0))**2; S[1:-1] *= 2; out.append((S*K[:, None]).sum()/n/n)
    return np.array(out)
def lufs(x, sr):
    z = blocks(x, sr); L = -0.691+10*np.log10(z+1e-12); g = z[L > -70]
    if not len(g): return -99, -99
    r = -0.691+10*np.log10(g.mean())-10; g2 = z[(L > -70) & (L > r)]; return -0.691+10*np.log10(g2.mean()), L.max()
BANDS = [(20, 60), (60, 150), (150, 400), (400, 1000), (1000, 2500), (2500, 6000), (6000, 16000)]
def bands(x, sr):
    m = x.mean(1); n = 8192; w = np.hanning(n); acc = 0
    m = np.pad(m, (n//2, n))
    for i in range(0, len(m)-n+1, n//2): acc = acc+np.abs(np.fft.rfft(m[i:i+n]*w))**2
    f = np.fft.rfftfreq(n, 1/sr); t = acc[(f > 20)].sum(); return [10*np.log10(acc[(f >= a) & (f < b)].sum()/t+1e-9) for a, b in BANDS]
def clicks(x, sr, k=14):
    d = np.abs(np.diff(x, 2, axis=0)).max(1); n = 256; m = len(d)//n; e = np.sqrt((d[:m*n].reshape(m, n)**2).mean(1)); loc = np.convolve(e, np.ones(9)/9, 'same')+1e-5
    pk = d[:m*n].reshape(m, n).max(1); bad = np.where((pk > k*loc) & (pk > .02))[0]; return [(round(b*n/sr, 3), round(float(pk[b]), 3)) for b in bad]
def spec(p, out, t0=0, t1=None, fmax=12000):
    from PIL import Image, ImageDraw
    x, sr = load(p); m = x.mean(1)[int(t0*sr):int(t1*sr) if t1 else None]; n = 2048 if len(m) > sr*2 else 1024; W = 1300; H = 520; hop = max(1, (len(m)-n)//W); w = np.hanning(n)
    S = np.array([np.abs(np.fft.rfft(m[i:i+n]*w, 4096)) for i in range(0, max(1, len(m)-n), hop)][:W]).T; S = 20*np.log10(S/S.max()+1e-6); f = np.fft.rfftfreq(4096, 1/sr)
    log = fmax > 9000; ys = np.geomspace(fmax, 40, H) if log else np.linspace(fmax, 0, H); img = np.array([S[min(len(f)-1, int(round(y/sr*4096)))] for y in ys]); v = np.clip((img+75)/75, 0, 1)
    rgb = np.stack([np.clip(v*2.2-.5, 0, 1), np.clip(v*2-1, 0, 1)*.9+v*.1, np.clip(np.sin(v*np.pi)*.8+(v > .9)*(v-.9)*8, 0, 1)], -1); im = Image.fromarray((rgb*255).astype('uint8')); d = ImageDraw.Draw(im)
    for q in ([50, 100, 200, 500, 1000, 2000, 5000, 10000] if log else range(1000, int(fmax), 1000)):
        y = int(np.argmin(abs(ys-q))); d.line([(0, y), (8, y)], fill='white'); d.text((10, y-5), str(q), fill='white')
    dur = len(m)/sr
    for k in range(1, 10): d.line([(im.width*k/10, H-6), (im.width*k/10, H)], fill='white'); d.text((im.width*k/10+2, H-14), f'{t0+dur*k/10:.2f}', fill='white')
    im.save(out)
def onsets(p, bpm, off=.05):
    x, sr = load(p); m = x.mean(1); n = 1024; h = 128; w = np.hanning(n); P = None; fl = []
    for i in range(0, len(m)-n, h):
        S = np.log1p(80*np.abs(np.fft.rfft(m[i:i+n]*w))); fl.append(0 if P is None else np.maximum(S-P, 0).sum()); P = S
    fl = np.array(fl); th = np.convolve(fl, np.ones(65)/65, 'same')*1.7; pk = [i for i in range(1, len(fl)-1) if fl[i] > th[i] and fl[i] >= fl[i-1] and fl[i] > fl[i+1]]; t = (np.array(pk)*h+n*.55)/sr-off
    return t/(60/bpm)
def f0(p):
    x, sr = load(p); m = x.mean(1); n = 1024; rows = []
    for i in range(0, len(m)-n*2, 441*2):
        s = m[i:i+2*n]
        if np.sqrt((s**2).mean()) < 1e-3: continue
        S = np.abs(np.fft.rfft(s*np.hanning(2*n), 16384)); a = np.fft.irfft(np.abs(np.fft.rfft(s*np.hanning(2*n), 4*n))**2); a[:int(sr/2200)] = 0; k = int(np.argmax(a[:int(sr/150)])); fr = np.fft.rfftfreq(16384, 1/sr); env = np.convolve(S, np.ones(161)/161, 'same')
        pk = [int(fr[j]) for j in range(1, len(env)-1) if env[j] > env[j-1] and env[j] >= env[j+1] and env[j] > env.max()*.06 and fr[j] < 6500][:6]; rows.append((round(i/sr, 2), int(sr/k) if k else 0, round(20*np.log10(np.sqrt((s**2).mean())), 1), pk))
    return rows
if __name__ == '__main__':
    c, *a = sys.argv[1:]
    if c == 'stats':
        print(f"{'file':34}{'len':>6}{'peak':>7}{'LUFS':>7}{'maxM':>7}{'DC':>9}  "+' '.join(f'{lo}-{hi}'.rjust(9) for lo, hi in BANDS)+'  S/M clicks')
        for p in a:
            x, sr = load(p); I, M = lufs(x, sr); s = (x[:, 0]-x[:, 1]); mm = x.sum(1); print(f"{p.split('/')[-1][:-4]:34}{len(x)/sr:6.1f}{20*np.log10(np.abs(x).max()+1e-9):7.2f}{I:7.1f}{M:7.1f}{x.mean():9.5f}  "+' '.join(f'{b:9.1f}' for b in bands(x, sr))+f"  {10*np.log10((s**2).sum()/(mm**2).sum()+1e-9):5.1f} {len(clicks(x, sr))}")
    if c == 'spec': spec(a[0], a[1], *(float(v) for v in a[2:]))
    if c == 'clicks':
        for p in a: x, sr = load(p); print(p.split('/')[-1], clicks(x, sr)[:12])
    if c == 'onsets':
        b = onsets(a[0], float(a[1]), float(a[2]) if len(a) > 2 else .05)*4; e = b-np.round(b); print('onsets', len(b), 'median error (16ths)', round(float(np.median(e)), 3), 'spread', round(float(np.std(e)), 3), 'within ±0.2:', round(float((abs(e) < .2).mean()), 3))
    if c == 'f0':
        for r in f0(a[0]): print(*r)
    if c == 'levels':
        R = []
        for p in a: x, sr = load(p); I, M = lufs(x, sr); R.append((p.split('stem-')[-1][:-4], I, M, bands(x, sr)))
        for n, I, M, b in R: print(f'{n:20}{I:7.1f} max {M:6.1f}   '+' '.join(f'{v:7.1f}' for v in b))
