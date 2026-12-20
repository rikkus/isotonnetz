import assert from 'node:assert/strict'
import {around,pitch,distance,same,origin,movement,motions,mod,neighbor} from '../engine/index.js'
import {grid,route,valid,Wanderer} from '../demo/world.js'
import {angles} from '../demo/torus.js'
import {Walk,heading,mappings} from '../engine/index.js'
import {torusState} from '../demo/torus-state.js'
import {Score} from '../engine/index.js'
import {Arpeggio,degreeMidi,sharedScale} from '../engine/index.js'

// Deterministic test walks. The web app uses independent randomness every run.
let seed=27
Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
for(const pos of grid){
  for(const t of around(pos)){
    assert.deepEqual(t.nodes.map(pitch).sort(),[...t.notes].sort())
    assert(t.notes.includes(pitch(pos)))
  }
  for(const dest of grid){
    const path=route(pos,dest)
    assert.equal(path.length,distance(pos,dest))
    assert(same(path.at(-1)??pos,dest))
    for(const [i,p] of path.entries()){
      assert(valid(p))
      assert.equal(distance(p,path[i-1]??pos),1)
    }
  }
  const [a,b]=angles(pos)
  for(const [du,dv,x,y] of [[12,-12,1,0],[3,4,0,1]]){
    const q={u:pos.u+du,v:pos.v+dv}
    assert.equal(pitch(pos),pitch(q))
    const [A,B]=angles(q)
    assert(Math.abs(A-a-2*Math.PI*x)<1e-9)
    assert(Math.abs(B-b-2*Math.PI*y)<1e-9)
  }
}
const triads=around(origin)
assert.equal(triads[2].label,'C major')
assert.equal(triads[5].label,'G minor')
assert.equal(movement(triads[2],triads[5]),'Mirror Bloom')
console.log('Checked all '+grid.length**2+' routes, all six triads per tile, both torus seams and the opposite chord move.')

// The full half-second starts after landing. A new departure cancels it
// immediately, even if the next step takes longer than half a second.
{
  const gains=[], pads=new Set(), footsteps=[]
  const instrument={
    context:{currentTime:0},
    walking(on){gains.push(on)},
    pad(midi){
      const voice={midi,release(){pads.delete(voice)}}
      pads.add(voice)
      return voice
    },
    pluck(part,midi){if(part==='steps')footsteps.push(mod(midi))}
  }
  const held=new Score(instrument,mappings.full)
  held.begin()
  const {chord,arp}=held.harmony
  const original=[...pads]
  const b={u:1,v:0},dSharp={u:2,v:0}
  const advance=t=>{
    instrument.context.currentTime=t
    held.advance(t)
  }
  held.depart(.1)
  held.arrive(b,.4)
  advance(.899)
  assert.equal(held.harmony.chord,chord)
  assert.equal(held.harmony.arp,arp)
  held.depart(.899)
  // Simulate an unusually slow step crossing the original idle deadline.
  for(let i=36;i<=248;i++)advance(i/40)
  held.arrive(dSharp,6.25)
  advance(6.749)
  assert.equal(held.harmony.chord,chord)
  assert.equal(held.harmony.arp,arp)
  assert.deepEqual([...pads],original)
  assert(held.arp.statement>0)
  assert.deepEqual(footsteps,[7,11,3])
  assert.deepEqual(gains,[true])
  advance(6.75)
  assert.deepEqual(gains,[true,false])
  assert.notEqual(held.harmony.chord.label,chord.label)
  assert.notEqual(held.harmony.arp.label,arp.label)
  assert(held.harmony.chord.notes.includes(11))
  assert(held.harmony.chord.notes.includes(3))
  assert(held.harmony.arp.notes.includes(3))
  const first=held.harmony.chord
  advance(7)
  assert.equal(held.harmony.chord,first)
  for(let i=281;i<=780;i++)advance(i/40)
  assert.notEqual(held.harmony.chord,first)
  held.stop()
  assert(!pads.size)
}
console.log('Checked a 499 ms stop, a slow step, the exact 500 ms change and continued idle changes.')

// Replay an hour of demo time under each rule, including extended rests.
for(const mapping of [mappings.full,mappings.compass]){
  const visited=new Set(), seen=new Set(), heard=new Set()
  const voices=new Set()
  let sounding, footsteps=0
  const synth={
    context:{currentTime:0},
    walking(){},
    pluck(part,midi,t,amp,pan){
      assert(Number.isFinite(t) && Number.isFinite(pan) && amp>0 && amp<1.5)
      assert(midi>=48 && midi<=96)
      if(part==='steps'){
        footsteps++
        assert.equal(mod(midi),pitch(pos))
      }else{
        const h=score.harmony
        assert(score.scale.includes(mod(midi)))
        assert([...h.arp.notes,...h.chord.notes].every(pc=>score.scale.includes(pc)))
        sounding=mod(midi)
      }
      heard.add(mod(midi))
    },
    pad(midi){
      const voice={midi,release(){assert(voices.delete(voice))}}
      voices.add(voice)
      return voice
    }
  }
  let anchor=origin, count=0, start=origin
  let pos=origin, sequence=[pitch(pos)], next, at=2.9, heldPair, deadline=Infinity, stops=0
  const demo=new Wanderer(),score=new Score(synth,mapping)
  function verifyStop(){
    assert.notEqual(score.harmony.chord.label,heldPair[0].label)
    assert.notEqual(score.harmony.arp.label,heldPair[1].label)
    const path=score.move.path
    assert.equal(score.lastWalk.steps,count)
    assert(same(score.lastWalk.from,start))
    if(mapping===mappings.compass){
      assert(same(path[0],anchor))
      assert.equal(path.length,count>=3?3:2)
      assert.equal(distance(path.at(-1),anchor),path.length-1)
      if(count>=3)assert.equal(heading(path[0],path[1]),heading(path[1],path[2]))
    }else{
      assert(same(path.at(-1),pos))
      assert.equal(pitch(path.at(-2)),sequence.at(-2))
    }
    assert(score.harmony.chord.notes.includes(pitch(path.at(-2))))
    anchor=path.at(-1)
    start=pos
    count=0
    heldPair=null
    deadline=Infinity
    stops++
  }
  score.begin()
  for(let tick=1;tick<=3600*40;tick++){
    const t=tick/40
    synth.context.currentTime=t
    if(t>=at && !next){
      score.depart(t)
      if(t>=deadline)verifyStop()
      heldPair??=[score.harmony.chord,score.harmony.arp]
      deadline=Infinity
      next=demo.next(pos)
      assert(next.travel>0&&next.gap>=0)
      at+=next.travel
    }
    if(next && t>=at){
      assert(valid(next.p))
      assert.equal(distance(next.p,pos),1)
      pos=next.p
      visited.add(JSON.stringify(pos))
      count++
      sequence.push(pitch(pos))
      score.arrive(pos,t)
      deadline=t+.5
      if(sequence.length===6)assert.deepEqual(sequence,[7,2,6,3,11,7])
      at+=next.gap
      next=null
    }
    score.advance(t)
    if(sounding!==undefined){
      const event=score.events.at(-1)
      assert.equal(event.pc,sounding)
      assert.equal(!!event.extension,!score.harmony.arp.notes.includes(sounding))
      assert.equal(!score.harmony.arp.notes.includes(sounding),[4,6,9,11,13].includes(event.degree))
      sounding=undefined
    }
    seen.add(score.harmony.motion)
    assert.equal(voices.size,4)
    for(const v of voices)assert(score.harmony.chord.notes.includes(mod(v.midi)))
    if(heldPair && t<deadline){
      assert.equal(score.harmony.chord,heldPair[0])
      assert.equal(score.harmony.arp,heldPair[1])
    }else{
      if(heldPair)verifyStop()
      assert(same(score.harmony.chord.pos,anchor))
      assert(same(score.harmony.arp.pos,anchor))
      assert(score.harmony.chord.notes.includes(pitch(anchor)))
      assert(score.harmony.arp.notes.includes(pitch(anchor)))
    }
    assert(score.events.length<60)
  }
  score.stop()
  assert.equal(voices.size,0)
  assert.equal(heard.size,12)
  assert(visited.size>=grid.length-2)
  assert.equal(footsteps,mapping===mappings.full?sequence.length:0)
  if(mapping===mappings.full)assert.equal(seen.size,Object.keys(motions).length)
  console.log(mapping.label+' • One hour simulated with '+stops+' stops and '+footsteps+' footstep notes. Reached all '+visited.size+' tiles, heard all 12 pitches and encountered all '+seen.size+' movements.')
}

// Compare long stationary and walking performances in the same harmony.
const h={chord:triads[1],arp:triads[0],motion:'Willow Bend'}
const scale=sharedScale(h)
assert.deepEqual(scale,[7,9,11,0,2,4,6])
assert.deepEqual([4,6,9,11,13].map(d=>degreeMidi(scale,55,d)),[60,64,69,72,76])
function perform(walking){
  const arp=new Arpeggio()
  let ideas=0,repeated=0,variations=0,longRests=0,notes=0,velocity=0
  let prev,first,fullPulse=0,eighths=0,triplets=0
  const colours=new Map()
  for(let tick=0;tick<3600*40;tick++){
    const t=tick/40
    if(walking && tick%12===0)arp.step(t)
    const note=arp.advance(t,h,scale)
    if(!note)continue
    assert(scale.includes(mod(note.midi)))
    if(!h.arp.notes.includes(mod(note.midi))){
      colours.set(note.degree,(colours.get(note.degree)??0)+1)
    }
    if(note.statement!==prev?.statement){
      if(prev){
        const rest=note.at-prev.at
        assert(rest>=1.5*arp.beat-.035)
        if(rest>=7.5*arp.beat)longRests++
      }
      assert(arp.repeat>=0 && arp.repeat<=4)
      if(arp.running){assert(note.drive>.72);fullPulse++}
      if(!arp.repeat){
        ideas++
        first={degrees:arp.degrees,ticks:arp.ticks}
        if(arp.motif.repeats>0)repeated++
      }else if(arp.varied){
        variations++
        assert([3,4].includes(arp.repeat))
        assert.notEqual(first.degrees.at(-1),arp.degrees.at(-1))
        assert.deepEqual(first.degrees.slice(0,-1),arp.degrees.slice(0,-1))
      }else{
        assert.deepEqual(first.degrees,arp.degrees)
        assert.deepEqual(first.ticks,arp.ticks)
      }
    }else{
      const beats=(note.at-prev.at)/arp.beat
      if(Math.abs(beats-.5)<.085)eighths++
      if(Math.abs(beats-2/3)<.085)triplets++
    }
    velocity+=note.velocity
    notes++
    prev=note
  }
  assert(repeated>ideas/2 && variations>0)
  assert(eighths>0 && triplets>0)
  assert.equal(colours.size,5)
  assert(colours.get(9)+colours.get(11)+colours.get(13)>colours.get(4)+colours.get(6))
  assert.equal(fullPulse>0,walking)
  return {notes,average:velocity/notes,ideas,repeated,variations,longRests,fullPulse,eighths,triplets}
}
const quiet=perform(false),active=perform(true)
assert(quiet.longRests>50 && quiet.longRests>active.longRests)
assert(active.notes>quiet.notes*1.5 && active.average>quiet.average*2)
const release=new Arpeggio()
for(let i=0;i<10;i++)release.step(i*.3)
assert(release.activity(2.7)>.9 && release.activity(5)<.1)
console.table({quiet,active})

// Check the user's two sample walks and all six bisectors, with a
// musical starting position independent of the physical starting tile.
{
  const anchor={u:14,v:-20}
  const map=(dirs,start=origin)=>{
    const walk=new Walk(start,anchor)
    let p=start
    for(const dir of dirs)walk.land(p=neighbor(p,dir))
    const result=walk.resolve(mappings.compass)
    assert.equal(walk.resolve(mappings.compass),result)
    assert.equal(result.path[0],anchor)
    assert.equal(result.path.length,dirs.length>=3?3:2)
    return result
  }
  const left=map([3,3,3,4])
  assert.equal(left.direction,'left')
  assert.deepEqual(left.path,[anchor,{u:13,v:-19},{u:12,v:-18}])
  // A nine-step walk can end one tile away. The recent tail alone heads right.
  assert.equal(map([3,3,3,3,3,0,0,0,0],{u:2,v:-2}).direction,'left')
  assert.equal(map([0,0,3]).direction,'right')
  for(let d=0;d<6;d++){
    for(const n of [1,2,3,4])assert.deepEqual(map(Array(n).fill(d)).path[1],neighbor(anchor,d))
    const tied=new Set()
    for(let i=0;i<100;i++){
      const result=map([d+1,d+1,d,d])
      tied.add(heading(result.path[0],result.path[1]))
    }
    assert.deepEqual(tied,new Set([d,(d+1)%6]))
  }
  const loops=new Set(Array.from({length:200},()=>map([3,0]).direction))
  assert.equal(loops.size,6)
  console.log('Compass passed all six headings, random ties, loops, long walks and retraced steps.')
}

// Exercise the view, the audio clock, and switching modes before and
// after the 500 ms boundary. Only Full path should play the tile notes.
{
  const notes=[]
  const instrument={context:{currentTime:0},walking(){},pad:()=>({release(){}}),
    pluck(part,midi){if(part==='steps')notes.push(mod(midi))}}
  const score=new Score(instrument)
  assert.equal(score.mapping,mappings.compass)
  score.begin()
  let pos=origin
  const game=t=>({pos,tile:pos,time:t,harmony:score.harmony})
  const view=t=>torusState(game(t),score)
  const walk=(dir,t)=>{
    score.depart(t-.25)
    pos=neighbor(pos,dir)
    score.arrive(pos,t)
    score.advance(t)
  }
  const initial=score.harmony.chord
  walk(3,.25)
  walk(3,.75)
  walk(3,1.25)
  walk(4,1.75)
  score.setMapping(mappings.full,1.9)
  assert(same(view(1.9).tile,pos))
  score.setMapping(mappings.compass,2)
  score.advance(2.249)
  assert.equal(score.harmony.chord,initial)
  assert(same(view(2.249).tile,origin))
  assert.deepEqual(notes,[])
  assert(!score.events.some(e=>e.part==='steps'))
  assert(score.events.some(e=>e.part==='arps'))
  score.advance(2.25)
  assert.equal(score.move.direction,'left')
  assert.equal(pitch(score.harmony.chord.pos),5)
  assert.equal(pitch(view(2.51).tile),0)
  assert.equal(pitch(view(2.75).tile),5)
  assert.equal(view(2.75).path.length,3)
  score.setMapping(mappings.full,3)
  assert(same(score.harmony.chord.pos,pos))
  assert.equal(pitch(view(3).tile),6)
  score.setMapping(mappings.compass,3.2)
  assert.equal(pitch(view(3.2).tile),5)
  assert.equal(notes.length,0)
  walk(0,4)
  walk(0,4.5)
  score.advance(5)
  assert.equal(score.move.direction,'right')
  assert.equal(score.move.path.length,2)
  assert.deepEqual(score.harmony.chord.pos,{u:-1,v:1})
  assert(!same(score.harmony.chord.pos,pos))
  const afterStop=score.harmony.chord
  for(let i=201;i<1000;i++)score.advance(i/40)
  assert.notEqual(score.harmony.chord,afterStop)
  assert.deepEqual(score.harmony.chord.pos,{u:-1,v:1})
  assert(same(view(25).tile,score.harmony.chord.pos))
  // Change the mapping during a walk. Only the tile reached in Full path sounds.
  score.setMapping(mappings.full,25)
  walk(0,25.5)
  const audible=pitch(pos)
  score.setMapping(mappings.compass,25.6)
  walk(0,26)
  score.advance(26.5)
  assert.deepEqual(notes,[audible])
  assert.equal(score.lastWalk.steps,2)
  score.stop()
  console.log('The walk, moving torus, idle harmony and live mapping switch stay in sync.')
}

// Delay changes use the existing landing time and never interrupt a stride.
for(const mapping of Object.values(mappings)){
  const synth={context:{currentTime:0},walking(){},pad:()=>({release(){}}),pluck(){}}
  for(let i=0;i<=40;i++){
    const score=new Score(synth,mapping)
    score.begin()
    score.depart(0)
    score.setDelay(i/20)
    score.advance(.9)
    assert(!score.move)
    score.arrive(neighbor(origin,1),1)
    const at=1+i/20
    if(i)score.advance(at-.001)
    assert(!score.move)
    score.advance(at)
    assert.equal(score.move.at,at)
  }
  const score=new Score(synth,mapping)
  score.begin()
  score.depart(0)
  score.arrive(neighbor(origin,1),1)
  score.advance(1.25)
  score.setDelay(1.5)
  score.advance(1.6)
  assert(!score.move)
  score.setDelay(.3)
  score.advance(1.61)
  assert.equal(score.move.at,1.61)
}
console.log('All 41 reaction delays and live adjustments passed in both modes.')

// The rhythm tracks the actual motion, independently of reaction delay.
const {Rhythm}=await import('../engine/index.js')
{
  const r=new Rhythm()
  r.depart(1)
  assert.equal(r.activity(1.5),.5)
  assert.equal(r.activity(2),1)
  r.arrive(2)
  assert.equal(r.activity(5),1)
  assert.equal(r.activity(6),.5)
  assert.equal(r.activity(7),0)
  r.depart(8)
  assert.equal(r.activity(8.5),.5)
  r.arrive(8.5)
  assert.equal(r.activity(9),1)
  const bass=[],hits=[]
  const pattern=new Rhythm()
  for(let i=0;i<4000;i++){
    const t=i/40
    const chord=triads[Math.floor(t/3)%6]
    pattern.advance(t,chord,(part,note,at,amp,length)=>{
      if(part==='bass'){
        assert([chord.root,mod(chord.root+7)].includes(mod(note)))
        assert(length>0)
        bass.push(note)
      }else hits.push(note)
    })
  }
  assert(bass.length>50&&hits.length>50)
}
console.log('Verified rhythm ramps and root/fifth bass notes.')

const {Tempo}=await import('../engine/index.js')
{
  const tempo=new Tempo()
  const score=new Score({context:{currentTime:0},walking(){},pad:()=>({release(){}}),pluck(){}})
  score.begin()
  score.advance(.24)
  const before=score.tempo.position(.24)
  score.setTempo(144,.24)
  assert.equal(score.tempo.position(.24),before)
  assert.equal(score.rhythm.tempo,score.arp.tempo)
  assert.equal(score.arp.beat,60/144)
  for(const bpm of [60,108,180]){
    tempo.set(bpm,0)
    const rhythm=new Rhythm(tempo), arp=new Arpeggio(tempo)
    let notes=0
    for(let i=0;i<4000;i++){
      const t=i/100
      rhythm.advance(t,triads[0],(part,note)=>{
        if(part==='bass')assert(note>=21&&note<=39)
      })
      if(arp.advance(t,h,scale))notes++
    }
    assert(notes>0)
    assert(Math.abs(rhythm.count-40*bpm/15)<=2)
  }
}
console.log('Verified shared tempo, live phase continuity and the lower bass register.')
