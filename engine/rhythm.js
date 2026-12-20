import {pick,random,mod} from './tonnetz.js'

import {Tempo} from './tempo.js'
const bassPatterns=[
  [[0,0,3],[6,0,2],[10,7,2],[14,0,1]],
  [[0,0,3],[7,7,2],[12,0,3]],
  [[0,0,2],[3,0,1],[6,7,2],[9,0,2],[13,7,2]],
  [[0,0,4],[8,7,3],[12,0,2]],
  [[0,0,2],[5,7,2],[8,0,2],[11,0,1],[15,7,1]],
  [[0,0,5],[6,7,1],[10,0,3]]
]
// Two bars of uneven kick groupings over a stable backbeat. Each
// pattern has a different set of displaced accents and ghost hits.
const drums=[
  {kick:[0,3,6,10,13,16,19,22,25,29],snare:[4,12,20,28],ghost:[7,15,23,30],hat:[1,3,6,9,11,15,17,19,22,25,27,31]},
  {kick:[0,5,8,11,15,18,21,24,27,30],snare:[4,12,20,28],ghost:[3,9,18,26,31],hat:[2,5,7,10,13,15,18,20,23,25,29,31]},
  {kick:[0,3,7,10,14,17,21,24,28,31],snare:[4,12,20,28],ghost:[6,11,19,27,29],hat:[1,4,7,9,12,15,17,20,23,26,29,31]},
  {kick:[0,4,7,12,16,20,23,27,30],snare:[4,12,20,28],ghost:[2,10,15,22,26],hat:[1,3,5,8,11,14,17,19,21,24,27,29]}
]
const clamp=x=>Math.max(0,Math.min(1,x))
export class Rhythm {
  constructor(tempo=new Tempo()){
    this.tempo=tempo
    this.count=0
    this.drive=0
    this.time=0
    this.active=false
    this.lastLanding=-Infinity
    this.bassPair=[0]
    this.drumPattern=0
  }
  activity(t){
    // Split the interval at the end of the three-second grace period.
    // This makes the one- and two-second ramps independent of frame rate.
    const until=this.active?t:Math.min(t,this.lastLanding+3)
    this.drive=clamp(this.drive+Math.max(0,until-this.time))
    this.drive=clamp(this.drive-Math.max(0,t-Math.max(this.time,until))/2)
    this.time=t
    return this.drive
  }
  depart(t){this.activity(t);this.active=true}
  arrive(t){this.activity(t);this.active=false;this.lastLanding=t}
  advance(t,chord,emit){
    const drive=this.activity(t)
    const tick=this.tempo.beat/4
    const position=this.tempo.position(t)*4
    if(position+1e-8<this.count)return
    // Skip missed subdivisions if the tab wakes after being throttled.
    if(position-this.count>=1)this.count=Math.floor(position)
    const n=this.count++
    const step=n%16,bar=Math.floor(n/16),pairStep=n%32
    if(step===0 && bar%4===0){
      const first=pick(bassPatterns.map((_,i)=>i).filter(i=>!this.bassPair.includes(i)))
      this.bassPair=[first]
      if(Math.random()<.65)this.bassPair.push(pick(bassPatterns.map((_,i)=>i).filter(i=>i!==first)))
      this.drumPattern=(this.drumPattern+pick([1,2,3]))%drums.length
    }
    const pattern=bassPatterns[this.bassPair[bar%this.bassPair.length]]
    const bass=pattern.find(([at])=>at===step)
    const at=t+random(.002,.016)
    if(bass){
      const [,interval,length]=bass
      const midi=21+mod(chord.root-21)+interval
      emit('bass',midi,at,(step===0?.9:.66)*random(.88,1.08),length*tick*.83,drive)
    }
    const d=drums[this.drumPattern]
    const hit=(kind,vel)=>emit('drums',kind,at,vel*random(.87,1.1),0,drive)
    if(step===0 || (step===8 && bar%2===0))hit('kick',.52+.43*drive)
    else if(d.kick.includes(pairStep)&&Math.random()<drive)hit('kick',.48+.42*drive)
    if(step===8)hit('snare',.27+.27*drive)
    else if(d.snare.includes(pairStep)&&Math.random()<drive)hit('snare',.45+.35*drive)
    else if(d.ghost.includes(pairStep)&&Math.random()<.18+.65*drive)hit('ghost',.15+.16*drive)
    if(step%4===2)hit('hat',.18+.25*drive)
    else if(d.hat.includes(pairStep)&&Math.random()<.12+.83*drive)hit(step===15?'open':'hat',.18+.29*drive)
    if(drive>.35 && step===15 && bar%4===3)hit('metal',.35*drive)
  }
}
