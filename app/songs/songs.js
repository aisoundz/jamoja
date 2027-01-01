// Workout songs, made on HT9 in the AnisBuilds studio. Each file is songs/<id>.m4a.
// slot: warm, strength, speed, core or recover decides which workouts play it.
// For the DJ mix, measured by tools/song_beats.py: t exact tempo, b0 first downbeat (seconds), key (Camelot), i where the song gets going, o where it starts to end.
export const SONGS = [
  {"id": "midnight-party", "n": "Midnight Party", "by": "AnisBuilds", "slot": "warm", "m": "Club bounce", "bpm": 102, "secs": 118, "t": 102, "b0": 0.018, "key": "6A", "i": 18.843, "o": 117.677},
  {"id": "velvet-party", "n": "Velvet Party", "by": "AnisBuilds", "slot": "warm", "m": "Club bounce", "bpm": 102, "secs": 85, "t": 102, "b0": 0.002, "key": "6A", "i": 9.413, "o": 84.704},
  {"id": "titan-roar", "n": "Titan Roar", "by": "AnisBuilds", "slot": "strength", "m": "Stadium drums", "bpm": 76, "secs": 146, "t": 76, "b0": 0.026, "key": "1A", "i": 25.287, "o": 138.964},
  {"id": "monument-march", "n": "Monument March", "by": "AnisBuilds", "slot": "strength", "m": "Stadium drums", "bpm": 90, "secs": 145, "t": 90, "b0": 2.661, "key": "2B", "i": 10.661, "o": 138.668},
  {"id": "colossal-empire", "n": "Colossal Empire", "by": "AnisBuilds", "slot": "strength", "m": "Dark stadium", "bpm": 80, "secs": 119, "t": 80.45, "b0": 2.982, "key": "9A", "i": 11.185, "o": 106.648},
  {"id": "velvet-staircase", "n": "Velvet Staircase", "by": "AnisBuilds", "slot": "strength", "m": "Piano banger", "bpm": 93, "secs": 147, "t": 93, "b0": 0.028, "key": "7A", "i": 20.674, "o": 141.971},
  {"id": "borough-charge", "n": "Borough Charge", "by": "AnisBuilds", "slot": "speed", "m": "Drill", "bpm": 144, "secs": 147, "t": 144, "b0": 1.651, "key": "4A", "i": 13.735, "o": 145.411},
  {"id": "concrete-block", "n": "Concrete Block", "by": "AnisBuilds", "slot": "speed", "m": "Drill", "bpm": 140, "secs": 118, "t": 140, "b0": 1.688, "key": "9A", "i": 13.688, "o": 111.403},
  {"id": "aurora-rise", "n": "Aurora Rise", "by": "AnisBuilds", "slot": "core", "m": "Festival house", "bpm": 128, "secs": 145, "t": 128, "b0": 1.396, "key": "10A", "i": 18.273, "o": 136.407},
  {"id": "strobe-nation", "n": "Strobe Nation", "by": "AnisBuilds", "slot": "core", "m": "Arena pop", "bpm": 120, "secs": 145, "t": 120, "b0": 0.004, "key": "5A", "i": 8.006, "o": 144.04},
  {"id": "runway-crush", "n": "Runway Crush", "by": "AnisBuilds", "slot": "core", "m": "Arena pop", "bpm": 128, "secs": 119, "t": 128, "b0": 1.871, "key": "6A", "i": 10.308, "o": 104.05},
  {"id": "strobe-season", "n": "Strobe Season", "by": "AnisBuilds", "slot": "core", "m": "Arena pop", "bpm": 128, "secs": 119, "t": 128, "b0": 0.026, "key": "7A", "i": 0.026, "o": 112.539},
  {"id": "laser-crush", "n": "Laser Crush", "by": "AnisBuilds", "slot": "core", "m": "Arena pop", "bpm": 123, "secs": 118, "t": 123, "b0": 0.206, "key": "12B", "i": 15.816, "o": 117.284},
  {"id": "aurora-state", "n": "Aurora State", "by": "AnisBuilds", "slot": "core", "m": "Festival house", "bpm": 126, "secs": 112, "t": 126, "b0": 1.875, "key": "4A", "i": 15.214, "o": 108.585},
  {"id": "prism-rush", "n": "Prism Rush", "by": "AnisBuilds", "slot": "core", "m": "Festival house", "bpm": 122, "secs": 117, "t": 122, "b0": 1.959, "key": "9A", "i": 15.729, "o": 110.151},
  {"id": "lumen-pulse", "n": "Lumen Pulse", "by": "AnisBuilds", "slot": "core", "m": "Festival house", "bpm": 125, "secs": 117, "t": 125, "b0": 0.036, "key": "1A", "i": 15.395, "o": 115.227},
  {"id": "ironside-block", "n": "Ironside Block", "by": "AnisBuilds", "slot": "speed", "m": "Drill", "bpm": 140, "secs": 114, "t": 140, "b0": 1.705, "key": "9A", "i": 14.989, "o": 110.982},
  {"id": "steel-slide", "n": "Steel Slide", "by": "AnisBuilds", "slot": "speed", "m": "Drill", "bpm": 141, "secs": 118, "t": 141, "b0": 1.663, "key": "10B", "i": 12.727, "o": 111.454},
  {"id": "slow-study", "n": "Slow Study", "by": "AnisBuilds", "slot": "recover", "m": "Calm lo-fi", "bpm": 80, "secs": 118, "t": 80, "b0": 2.974, "key": "5B", "i": 11.974, "o": 107.974},
  {"id": "winter-home", "n": "Winter Home", "by": "AnisBuilds", "slot": "recover", "m": "Soft piano", "bpm": 64, "secs": 143, "t": 64.36, "b0": 0.124, "key": "7A", "i": 29.956, "o": 134.369},
];
