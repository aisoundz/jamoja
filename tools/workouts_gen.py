# Builds app/workouts.js for Jamoja from the Get in Game Shape source (exercise library + stick figures).
import sys, json, re
sys.path.insert(0, '/home/claude/book1/HT7-Book-1-Get-in-Game-Shape-v2/Source/book')
import content as C, poses, fig

def svg(key):
    s, W, H = fig.figure(poses.P[key])
    # book is black on white; Jamoja is dark, so light lines and Jamoja orange accents
    for a, b in (('#000000', '#f2f2f2'), ('#707173', '#8e8e93'), ('#D30C19', '#ff5a1f'), ('#BD1622', '#d9481a'), ('#c4c4c4', '#4a4a4e')):
        s = s.replace(a, b)
    s = s.replace('font-family="Inter"', 'font-family="Inter,system-ui,sans-serif"')
    return re.sub(r'\s+', ' ', s)

cat_of = {}
for cat, desc, items in C.CATS:
    for it in items: cat_of[it[0]] = cat.title().replace('And', 'and')
WEX = {}
for k, it in C.EX.items():
    key, name, targets, steps, cues, mistake, easier, harder = it
    WEX[k] = dict(name=name, targets=targets, steps=steps, cues=cues, mistake=mistake, easier=easier, harder=harder, cat=cat_of.get(k, ''), svg=svg(k))

# Rookie = the book's Week 1 numbers, Pro = Week 3 (Phase 1: Foundation). Rest in seconds.
I = lambda key, r, p, rest, note=None: dict(key=key, r=r, p=p, rest=rest, **({'note': note} if note else {}))
WORKOUTS = [
 dict(id='wo-legs', name='Game Legs', day='Day 1: Lower Body', blurb='Strong legs and hips are the engine. Every sprint, cut and jump starts here.', space='A wall and a little floor', items=[
   I('snap_down', '3x5', '3x6', 30), I('squat', '2x30s', '3x45s', 45, 'Hold the bottom of the squat'), I('squat', '3x10', '4x12', 60, '3 seconds down on every rep'),
   I('split_squat', '3x8/side', '4x10/side', 45), I('glute_bridge', '3x10/side', '4x12/side', 30), I('lat_lunge', '2x8/side', '3x10/side', 45),
   I('wall_sit', '2x30s', '3x45s', 45), I('calf_raise', '2x12/side', '3x15/side', 30)]),
 dict(id='wo-upper', name='Upper Body and Core', day='Day 2: Upper Body and Core', blurb='Strict reps. Full range. No sagging. Finish through contact and hold your ground.', space='A doorway and a towel', items=[
   I('pushup', '4x8', '5x12', 60), I('pushup', '2x15s', '3x20s', 45, 'Hold halfway down'), I('towel_row', '3x15s', '3x25s', 45), I('yw', '3x10', '3x12', 45),
   I('pike_pushup', '3x6', '3x10', 60), I('superman', '3x10', '3x15', 45), I('plank', '3x30s', '3x50s', 45), I('dead_bug', '3x6/side', '3x10/side', 30), I('side_plank', '2x20s/side', '3x30s/side', 30)]),
 dict(id='wo-feet', name='Quick Feet at Home', day='Day 3: Speed and Agility, home version', blurb='Fast feet and a quick first step in a small space. No court, no sprint lane needed.', space='A wall and about 5 steps of room', items=[
   I('wall_drive', '3x5/side', '3x6/side', 45, 'Hold each drive 3 seconds'), I('a_skip', '3x20s', '4x20s', 30, 'Skip in place'), I('pogo', '3x15', '4x20', 45),
   I('high_knees', '3x15s', '4x20s', 30), I('shuffle', '3x20s', '4x25s', 45, 'Shuffle side to side, stay low'), I('mtn_climber', '3x20s', '3x30s', 30)]),
 dict(id='wo-recover', name='Recovery Flow', day='Day 4: Recovery Flow', blurb='Move, breathe and open up the hips and back. Recovery is part of the work.', space='A little floor', items=[
   I('deep_squat', '1x60s', '1x60s', 10), I('wgs', '1x5/side', '1x5/side', 10), I('hip_flexor', '1x45s/side', '1x45s/side', 10), I('down_dog', '1x45s', '1x45s', 10, 'Pedal the heels'),
   I('cobra', '1x10', '1x10', 10, 'Slow reps'), I('inchworm', '1x5', '1x5', 10), I('bird_dog', '1x8/side', '1x8/side', 0)]),
 dict(id='wo-power', name='Total-Body Power', day='Day 5: Total-Body Power', blurb='Jump with intent. Stick every landing. Then a circuit that works everything.', space='Room to jump forward about 2 steps', items=[
   I('vert_jump', '3x5', '5x5', 60, 'Stick the landing'), I('broad_jump', '3x4', '4x5', 60, 'Stick the landing'),
   dict(circuit=True, r=3, p=4, rest=75, items=[I('rev_lunge', '8/side', '10/side', 0), I('pushup', '8', '10', 0), I('sl_rdl', '8/side', '10/side', 0), I('bear_crawl', '20s', '30s', 0, 'Crawl forward and back'), I('hollow', '20s', '30s', 0)])]),
 dict(id='wo-core', name='Core Circuit', day='Day 6: Conditioning and Core', blurb='A strong middle holds your shape through contact, on the way up and on the landing.', space='A little floor', after='In the book, Day 6 starts with road work: a steady 1 mile run that builds to 5 miles by Day 90.', items=[
   dict(circuit=True, r=2, p=3, rest=60, items=[I('mtn_climber', '20s', '30s', 0), I('bird_dog', '8/side', '10/side', 0), I('side_plank', '20s/side', '30s/side', 0), I('vup', '8', '12', 0)])]),
]
used = set()
for w in WORKOUTS:
    for it in w['items']:
        for x in (it['items'] if it.get('circuit') else [it]): used.add(x['key'])
missing = [k for k in used if k not in WEX]; assert not missing, missing
BOOK = dict(title='Get in Game Shape', sub='90 Days to Take Your Game to the Next Level', series='Higher Than 7 Athlete, Book 1', author='Anis Taylor, former NCAA D1 guard', url='https://biz.higherthan7.com/#book', cover='../media/book1-cover.jpg')
js = '// Built from Get in Game Shape (Higher Than 7 Athlete, Book 1) by wo/gen.py. Edit the book source, then rebuild.\n'
js += 'export const BOOK = ' + json.dumps(BOOK) + ';\n'
js += 'export const WEX = ' + json.dumps(WEX, separators=(',', ':')) + ';\n'
js += 'export const WORKOUTS = ' + json.dumps(WORKOUTS, separators=(',', ':')) + ';\n'
open('/home/claude/jamoja-site/app/workouts.js', 'w').write(js)
print(len(js), len(WEX), len(used))
