"""Chamber arrangement after the opening of Satie's Gymnopédie No. 1 (1888, public domain).

    python arrange.py out.mid && fluidsynth -ni -F out.wav -r 44100 -g 0.6 FluidR3_GM.sf2 out.mid
"""
import random
import sys

import mido

TPB, rnd = 480, random.Random(3)
NAMES = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
note = lambda s: NAMES[s[:-1]] + 12 * (int(s[-1]) + 1)

G = ("G2", ["B3", "D4", "F#4"])
D = ("D2", ["A3", "C#4", "F#4"])
BARS = [G, D] * 8 + [("F#2", ["A3", "C#4", "F#4"]), ("B1", ["A3", "D4", "F#4"]), ("E2", ["G3", "B3", "E4"]), ("E2", ["B3", "D4", "G4"]), ("D2", ["A3", "D4", "F#4"]), D]
# (bar, beat, pitch, beats)
PHRASE = [(0, 1, "F#5", 1), (0, 2, "A5", 1), (1, 0, "G5", 1), (1, 1, "F#5", 1), (1, 2, "C#5", 1), (2, 0, "B4", 1), (2, 1, "C#5", 1), (2, 2, "D5", 1), (3, 0, "A4", 3)]
MELODY = ([(b + 4, *r) for b, *r in PHRASE] + [(8, 0, "F#4", 11.5)] + [(b + 12, *r) for b, *r in PHRASE]
          + [(16, 0, "C#5", 3), (17, 0, "F#5", 3), (18, 0, "E4", 11)])

events = {}


def play(channel, pitch, start, length, velocity):
    start = max(0, start + rnd.uniform(-0.012, 0.018))
    track = events.setdefault(channel, [])
    v = max(1, min(127, int(velocity + rnd.uniform(-4, 4))))
    track.append((start, 1, note(pitch), v))
    track.append((start + length, 0, note(pitch), 0))


PIANO, STRINGS, CELLO, OBOE, VIOLINS, HARP = 0, 1, 2, 3, 4, 5
for verse in (0, 1):
    base = verse * len(BARS) * 3
    for i, (bass, chord) in enumerate(BARS):
        t = base + i * 3
        play(CELLO, bass if bass != "B1" else "B2", t, 2.9, 54)
        for k, p in enumerate(chord):
            play(PIANO if verse == 0 else HARP, p, t + 1 + k * 0.018, 1.95, 44)
            if verse or i > 7:
                play(STRINGS, p, t + 0.9, 2.1, 34)
    for bar, beat, pitch, beats in MELODY:
        swell = 8 if pitch in ("A5", "F#5") else 0
        play(PIANO if verse == 0 else VIOLINS, pitch, base + bar * 3 + beat, beats * 0.99, 62 + swell if verse == 0 else 58 + swell)
        if verse == 0 and bar >= 12:
            play(OBOE, pitch, base + bar * 3 + beat, beats * 0.97, 46 + swell)

midi = mido.MidiFile(ticks_per_beat=TPB)
head = mido.MidiTrack([mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(69))])
midi.tracks.append(head)
SETUP = {PIANO: (0, 100, 64), STRINGS: (48, 74, 52), CELLO: (42, 84, 78), OBOE: (68, 62, 46), VIOLINS: (49, 98, 58), HARP: (46, 92, 40)}
for channel, items in sorted(events.items()):
    program, volume, pan = SETUP[channel]
    track = mido.MidiTrack([mido.Message("program_change", channel=channel, program=program)])
    for control, value in ((7, volume), (10, pan), (91, 88), (93, 12)):
        track.append(mido.Message("control_change", channel=channel, control=control, value=value))
    now = 0
    for start, on, pitch, velocity in sorted(items):
        tick = round(start * TPB)
        track.append(mido.Message("note_on" if on else "note_off", channel=channel, note=pitch, velocity=velocity, time=tick - now))
        now = tick
    midi.tracks.append(track)
midi.save(sys.argv[1])
