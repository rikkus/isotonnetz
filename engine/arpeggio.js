import {mod, random, pick} from './tonnetz.js'
import {Tempo} from './tempo.js'

// The major scale and its relative minor have the same seven pitch classes.
// Keep that collection through related chord changes whenever possible.
const scales=Array.from({length:12},(_,tonic)=>[0,2,4,5,7,9,11].map(n=>mod(tonic+n)))
const home=triad=>scales[mod(triad.root+(triad.index%2?3:0))]
export function sharedScale({chord,arp},previous){
  const notes=[...chord.notes,...arp.notes]
  return [previous,home(arp),home(chord),...scales].find(s=>s && notes.every(pc=>s.includes(pc)))
}

// Degrees are relative to the arpeggio root. Count octaves too, so a sixth
// and a thirteenth have the same pitch class but different registers.
export function degreeMidi(scale,root,degree){
  const index=scale.indexOf(mod(root))
  const target=scale[(index+degree-1)%7]
  return root+mod(target-root)+12*Math.floor((degree-1)/7)
}

// Spell altered degrees against the sounding root. For example, a
// diatonic ninth on the third chord of a major key can be a flat ninth.
const intervals={4:5,6:9,9:14,11:17,13:21}
function intervalLabel(degree,semitones){
  if(!(degree in intervals))return ''
  const change=semitones-intervals[degree]
  return (change<0?'♭':change>0?'♯':'')+degree+'th'
}

const shapes={
  'Willow Bend': [[1,3,5,3],[1,3,5,8,5]],
  'Petal Skip': [[1,5,3,5,1],[1,5,8,3]],
  'Moon Bridge': [[3,1,5,3],[5,8,3,5]],
  'Silver Thread': [[5,3,1,3,5],[5,1,3,5]],
  'Starfall': [[8,5,3,1]],
  'Still Water': [[1,3,1],[5,3,5]]
}
// One tension, then a return to a chord tone. Compound intervals get
// more space than the two shorter passing figures.
const colours=[
  [5,8,9,8],[8,9,10,8],[5,9,8],[8,9,5,3],
  [8,11,10,8],[12,11,10],[5,8,11,10,8],
  [8,10,13,12],[12,13,12,10,8],
  [3,4,5],[8,6,5,3]
]
// Six ticks per beat. 3 gives an eighth note, 2 and 4 give triplet
// subdivisions. The empty slots in each figure are intentional rests.
const rhythms={
  3:[[0,4,15],[0,9,16],[0,12,15],[0,3,14],[0,8,18]],
  4:[[0,4,12,16],[0,3,12,20],[0,9,15,18],[0,8,12,21],[0,3,14,18]],
  5:[[0,3,10,18,21],[0,4,12,15,20],[0,8,10,18,21]]
}
const runs={3:[0,6,12],4:[0,6,12,18],5:[0,6,9,12,18]}
const mirror={1:8,3:5,5:3,8:1,10:1,12:3,4:5,6:3,9:5,11:3,13:1}

function makeMotif(motion,last){
  let degrees
  // Introduce the ninth over the opening G major triad. Return to this
  // figure across the first walk before letting the movement choose one.
  if(!last) degrees=pick([[5,8,9,8],[8,9,10,8]])
  else if(motion==='Mirror Bloom') degrees=last.degrees.map(d=>mirror[d])
  else if(Math.random()<.42) degrees=pick(colours)
  else degrees=pick(shapes[motion]??shapes['Willow Bend'])
  const ticks=last?pick(rhythms[degrees.length]):pick([[0,4,12,15],[0,3,12,16]])
  const repeats=last?pick([0,0,1,1,2,3,3,3,4,4]):3
  // A repeat is a return after the initial statement.
  const variation=repeats===4?pick([3,4]):3
  const endings=degrees.some(d=>d>8)?[3,5,8,10,12]:[1,3,5,8]
  const ending=pick(endings.filter(d=>d!==degrees.at(-1)&&d!==degrees.at(-2)&&Math.abs(d-degrees.at(-2))<=5))
  return {degrees,ticks,repeats,variation,ending,pan:random(-.2,.2)}
}

export class Arpeggio {
  constructor(tempo=new Tempo()){
    this.tempo=tempo
    this.beat=tempo.beat
    this.motif=null
    this.next=tempo.beat
    this.statement=0
    this.lastStep=-Infinity
    this.restUntil=0
    this.drive=0
    this.playing=false
  }
  activity(t){
    // A single step is a small accent. Only several closely spaced steps
    // can build a full pulse. Release it over the first few beats of rest.
    return this.drive*Math.exp(-Math.max(0,t-this.lastStep-.22)/.84)
  }
  step(t){
    this.drive=Math.min(1,this.activity(t)+.39)
    this.lastStep=t
    // Wake up during a long rest without restarting a sounding phrase.
    if(!this.playing && this.drive>.55 && this.next>t+.75){
      this.next=Math.min(this.next,this.tempo.grid(Math.max(this.restUntil,t+random(.21,.41))))
    }
  }
  start(t,motion){
    if(!this.motif || this.repeat===this.motif.repeats){
      this.motif=makeMotif(motion,this.motif)
      this.repeat=0
    }else this.repeat++
    this.statement++
    const m=this.motif
    this.varied=this.repeat===m.variation
    this.degrees=[...m.degrees]
    this.ticks=[...m.ticks]
    if(this.varied){
      // Keep the head intact and answer it with a new cadence.
      this.degrees[this.degrees.length-1]=m.ending
      this.ticks[this.ticks.length-1]+=this.ticks.at(-1)-this.ticks.at(-2)>5?-3:3
    }
    this.beat=this.tempo.beat
    this.onset=t
    this.index=0
    this.playing=true
    this.high=this.degrees.some(d=>d>8)
    // A sustained run can bring out the quarter-note pulse. Decide on
    // each beat whether to return to the original, more spacious rhythm.
    this.running=!this.varied && this.activity(t)>.72 && Math.random()<.56
  }
  retime(t,oldBeat){
    const ratio=this.tempo.beat/oldBeat
    this.next=t+(this.next-t)*ratio
    this.restUntil=t+(this.restUntil-t)*ratio
    if(this.playing)this.onset=t+(this.onset-t)*ratio
    this.beat=this.tempo.beat
  }
  advance(t,harmony,scale){
    if(!this.playing && t>this.next+.035)this.next=this.tempo.time(Math.floor(this.tempo.position(t)*2)/2)
    if(t+.035<this.next)return
    const at=Math.max(t,this.next)
    if(!this.playing)this.start(this.next,harmony.motion)
    const drive=this.activity(at),m=this.motif,i=this.index
    const degree=this.degrees[i]
    const low=this.high?52:57
    const root=low+mod(harmony.arp.root-low)
    const midi=degreeMidi(scale,root,degree)
    const last=i===this.degrees.length-1
    const accent=i===0 ? 1.14 : last ? .79 : 1
    const velocity=(.225+.54*drive)*accent*random(.86,1.07)
    const pan=m.pan+.13*Math.sin(i*1.1)+random(-.04,.04)
    if(last){
      this.playing=false
      // Count silence from the last attack. Give new ideas more room,
      // particularly at rest, where eight beats is two bars of 4/4.
      const finished=this.repeat===m.repeats
      const gap=drive>.68 ? pick([1.5,2,2,3]) :
        drive>.24 ? pick([2,3,4,5]) :
        finished ? pick([6,8,8,10,12]) : pick([2,3,4,6,8,8,8])
      this.restUntil=at+1.5*this.beat
      this.next=this.tempo.grid(Math.max(this.restUntil,this.onset+gap*this.beat))
    }else{
      this.index++
      if(drive<.66)this.running=false
      const ticks=this.running?runs[this.degrees.length]:this.ticks
      this.onset+=this.beat*(ticks[this.index]-ticks[i])/6
      // Resync after a throttled tab to avoid a backlog of attacks.
      if(this.onset<t)this.onset=this.tempo.grid(t+this.beat/3,6)
      this.next=this.onset+random(-.018,.022)
    }
    const extension=intervalLabel(degree,midi-root)
    return {at,midi,degree,extension,velocity,pan,drive,statement:this.statement}
  }
}
