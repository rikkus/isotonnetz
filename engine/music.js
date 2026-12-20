import {mod, random, pitch, origin, same, Harmony} from './tonnetz.js'
import {Walk,mappings} from './mapping.js'
import {Arpeggio,sharedScale} from './arpeggio.js'
import {Rhythm} from './rhythm.js'
import {Tempo} from './tempo.js'

const frequency=midi=>440*2**((midi-69)/12)
const register=(note,low)=>low+mod(note-low)
const types=['chords','arps','steps','bass','drums']
const drumKinds=['kick','snare','ghost','hat','open','metal']
const trim=part=>part==='chords'?10**(-10/20):1

// All envelopes use the audio clock. A suspended transport keeps its exact
// position, including the tails of strings, plucked notes and the room.
export class Instrument {
  constructor(){
    this.levels={chords:.46, arps:.05, steps:.82, bass:.04, drums:.68, volume:.75,
      kick:.30, snare:.09, ghost:.43, hat:.60, open:.83, metal:.55}
    this.context=null
    this.bassSamples=new Map()
  }
  open(){
    if(!this.context){
      const ctx=this.context=new (window.AudioContext||window.webkitAudioContext)()
      const gain=(to,amount=1)=>{
        const g=ctx.createGain()
        g.gain.value=amount
        g.connect(to)
        return g
      }
      this.master=gain(ctx.destination,0)
      this.analyser=ctx.createAnalyser()
      this.analyser.fftSize=1024
      this.analyser.connect(this.master)
      const limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-15
      limit.knee.value=10
      limit.ratio.value=4
      limit.attack.value=.012
      limit.release.value=.38
      limit.connect(this.analyser)
      const mix=this.mix=gain(limit,.83)
      const verb=ctx.createConvolver()
      const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*3.9),ctx.sampleRate)
      for(let channel=0;channel<2;channel++){
        const data=impulse.getChannelData(channel)
        let low=0
        for(let i=0;i<data.length;i++){
          const t=i/ctx.sampleRate
          low=low*.56+random(-.44,.44)
          data[i]=low*Math.exp(-1.64*t)*Math.min(1,t*29)
        }
      }
      verb.buffer=impulse
      verb.connect(gain(mix,.33))
      const echo=ctx.createDelay()
      echo.delayTime.value=.427
      const damp=ctx.createBiquadFilter()
      damp.type='lowpass'
      damp.frequency.value=2150
      echo.connect(damp)
      damp.connect(gain(echo,.23))
      damp.connect(gain(verb,.52))
      damp.connect(gain(mix,.13))
      this.channels={}
      for(const type of types){
        const ch=this.channels[type]=gain(mix,this.levels[type]*trim(type))
        ch.connect(gain(verb,type==='bass'?.055:type==='drums'?.14:type==='chords'?.77:1.1))
        if(type==='arps'||type==='steps')ch.connect(echo)
      }
      const wave=harmonics=>ctx.createPeriodicWave(new Float32Array(harmonics.length),Float32Array.from(harmonics))
      this.warm=wave([0,1,.37,.19,.14,.09,.07,.04,.03,.022,.016,.01,.009])
      this.felt=wave([0,1,.31,.11,.055,.025,.018,.009])
      this.air=wave([0,1,.065,.11,.018,.022])
      this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.5),ctx.sampleRate)
      const samples=this.noise.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
      this.bassSample(28)
      this.openBus()
    }
    clearTimeout(this.suspendTimer)
    const ctx=this.context
    const ready=ctx.resume()
    this.master.gain.setTargetAtTime(this.levels.volume,ctx.currentTime,.035)
    return ready
  }
  openBus(){
    this.bus={}
    for(const type of types){
      this.bus[type]=this.context.createGain()
      this.bus[type].connect(this.channels[type])
    }
    for(const kind of drumKinds){
      const gain=this.context.createGain()
      gain.gain.value=this.levels[kind]
      gain.connect(this.bus.drums)
      this.bus[kind]=gain
    }
  }
  walking(active,at){
    // Move the gain of existing voices without retriggering their attacks
    // or changing the user's mixer levels.
    const fade=active ? .1 : .32
    this.bus.chords.gain.setTargetAtTime(active?1.32:1,at,fade)
    this.bus.arps.gain.setTargetAtTime(active?1.12:1,at,fade)
  }
  clear(){
    if(!this.context) return
    for(const g of Object.values(this.bus)){
      g.gain.setTargetAtTime(0,this.context.currentTime,.026)
      setTimeout(()=>g.disconnect(),250)
    }
    this.openBus()
  }
  pause(){
    if(!this.context) return
    this.master.gain.setTargetAtTime(0,this.context.currentTime,.012)
    this.suspendTimer=setTimeout(()=>this.context.suspend(),70)
  }
  level(part,value,playing){
    this.levels[part]=value
    if(!this.context || (part==='volume'&&!playing)) return
    const dest=part==='volume'?this.master:drumKinds.includes(part)?this.bus[part]:this.channels[part]
    dest.gain.setTargetAtTime(value*trim(part),this.context.currentTime,.022)
  }
  pan(part,x){
    const pan=this.context.createStereoPanner()
    pan.pan.value=Math.max(-1,Math.min(1,x))
    pan.connect(this.bus[part])
    return pan
  }
  // A felt hammer, with separate decay times for the soundboard and attack.
  pluck(part,midi,t,velocity,pan,bright){
    const ctx=this.context, f=frequency(midi), step=part==='steps'
    const out=this.pan(part,pan)
    const length=(step?2.1:2.75)*random(.86,1.1)*Math.pow(410/f,.24)
    const tone=(ratio,wave,gain,attack,life,drift)=>{
      const osc=ctx.createOscillator(),env=ctx.createGain()
      if(wave) osc.setPeriodicWave(wave)
      osc.frequency.setValueAtTime(f*ratio,t)
      osc.detune.setValueAtTime(drift+random(1,4),t)
      osc.detune.setTargetAtTime(drift,t+.01,.035)
      env.gain.setValueAtTime(0,t)
      env.gain.linearRampToValueAtTime(gain*velocity,t+attack)
      env.gain.exponentialRampToValueAtTime(gain*velocity*.3,t+life*.21)
      env.gain.exponentialRampToValueAtTime(.00001,t+life)
      osc.connect(env).connect(out)
      osc.start(t)
      osc.stop(t+life+.04)
    }
    tone(1,step?this.felt:this.air,.17,.009,length,random(-1.4,1.4))
    tone(1.002,null,.067,.025,length*1.17,-1)
    tone(2.001,null,.032+bright*.029,.005,length*.53,.4)
    tone(3.012,null,.027*bright,.003,.38,0)
    // A short, slightly inharmonic attack separates a footfall from a
    // sustained melodic note. In brighter passages let upper partials ring.
    if(step){
      tone(2.74,null,.019,.0018,.097,-6)
      tone(4.19,null,.011,.002,.16,3)
    }else if(bright>.47){
      tone(4.01,null,.016*bright,.006,length*.72,2)
      tone(6.03,null,.007*bright,.003,length*.39,-3)
    }
    if(step || bright>.6) tone(5.026,null,.013*bright,.002,.124,1.1)
  }
  bassSample(midi){
    if(this.bassSamples.has(midi))return this.bassSamples.get(midi)
    // Render an original picked-string sample with a pickup response and
    // overdriven amplifier, in the low register of an electric bass.
    const ctx=this.context,rate=ctx.sampleRate,f=frequency(midi)
    const sample=ctx.createBuffer(1,Math.ceil(rate*2.5),rate)
    const data=sample.getChannelData(0)
    const phase=Array.from({length:24},()=>random(-.18,.18))
    const harmonics=phase.map((p,i)=>({
      frequency:f*(i+1)*Math.sqrt(1+.00004*i*i),
      gain:Math.sin(Math.PI*.79*(i+1))*Math.sin(Math.PI*.19*(i+1))/(i+1),
      phase:p,decay:.6+i*.31
    }))
    let previous=0
    for(let i=0;i<data.length;i++){
      const time=i/rate
      let string=0
      for(const h of harmonics)string+=h.gain*Math.sin(2*Math.PI*h.frequency*time+h.phase)*Math.exp(-h.decay*time)
      const pickNoise=(Math.random()*2-1)*Math.exp(-time*115)*.1
      const amp=Math.tanh(4.8*(string+pickNoise))
      previous+=.36*(amp-previous)
      data[i]=previous*Math.min(1,time*650)
    }
    this.bassSamples.set(midi,sample)
    return sample
  }
  bass(midi,t,velocity,length,drive){
    const ctx=this.context
    const out=this.pan('bass',0)
    const env=ctx.createGain(),filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.setValueAtTime(1250+drive*2400,t)
    filter.frequency.exponentialRampToValueAtTime(420+drive*900,t+length)
    filter.Q.value=.7
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(.24*velocity,t+.012)
    env.gain.exponentialRampToValueAtTime(.055*velocity,t+length)
    env.gain.exponentialRampToValueAtTime(.00001,t+length+.065)
    const gate=ctx.createGain()
    filter.connect(env).connect(gate).connect(out)
    const source=ctx.createBufferSource()
    // A sampled low E, transposed like a traditional sampler.
    source.buffer=this.bassSample(28)
    source.playbackRate.value=2**((midi-28)/12)
    source.connect(filter)
    source.start(t)
    source.stop(t+length+.08)
    return at=>gate.gain.setTargetAtTime(0,at,.012)
  }
  drum(kind,t,velocity,drive){
    const ctx=this.context
    const out=this.pan(kind,kind==='hat'||kind==='open'?.27:kind==='metal'?-.35:0)
    const tone=(from,to,level,life,wave='sine')=>{
      const osc=ctx.createOscillator(),env=ctx.createGain()
      osc.type=wave;osc.frequency.setValueAtTime(from,t)
      osc.frequency.exponentialRampToValueAtTime(to,t+life*.7)
      env.gain.setValueAtTime(level*velocity,t)
      env.gain.exponentialRampToValueAtTime(.00001,t+life)
      osc.connect(env).connect(out);osc.start(t);osc.stop(t+life+.01)
    }
    const noise=(freq,type,level,life)=>{
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain()
      source.buffer=this.noise;filter.type=type;filter.frequency.value=freq;filter.Q.value=.8
      env.gain.setValueAtTime(level*velocity,t)
      env.gain.exponentialRampToValueAtTime(.00001,t+life)
      source.connect(filter).connect(env).connect(out);source.start(t);source.stop(t+life)
    }
    if(kind==='kick'){
      tone(135+drive*55,44,.43,.23)
      noise(2800,'highpass',.07+.10*drive,.035)
    }else if(kind==='snare'||kind==='ghost'){
      tone(190,115,.14,.12,'triangle')
      noise(1500+drive*1300,'highpass',.31,.17)
    }else if(kind==='metal'){
      tone(713,423,.065,.18,'square');tone(1117,827,.045,.13,'triangle')
      noise(3900,'highpass',.12,.10)
    }else{
      noise(6100+drive*2300,'highpass',.19,kind==='open'?.25:.055)
      if(drive>.25)tone(5621,4811,.021,.037,'square')
    }
  }
  // Sustained voices stay alive across shared tones. Detuning, filtered
  // partials, and slow swells keep a held voicing moving.
  pad(midi,t,strength,pan,bass){
    const ctx=this.context, out=this.pan('chords',pan)
    const env=ctx.createGain(), filter=ctx.createBiquadFilter()
    const f=frequency(midi)
    filter.type='lowpass'
    filter.Q.value=-2
    filter.frequency.setValueAtTime(f*1.6,t)
    filter.frequency.linearRampToValueAtTime(f*(bass?2.8:4.4)+strength*390,t+1.4)
    filter.frequency.setTargetAtTime(f*2.3,t+1.6,2.8)
    env.gain.value=0
    const peak=strength*(bass?.082:.046)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(peak*.7,t+(bass?.21:.43))
    env.gain.linearRampToValueAtTime(peak,t+random(1,1.6))
    env.gain.setTargetAtTime(peak*.59,t+1.74,2.4)
    filter.connect(env).connect(out)
    const oscillators=[]
    for(const offset of bass?[-2,2]:[-5,4.5]){
      const osc=ctx.createOscillator()
      osc.setPeriodicWave(bass?this.felt:strength<.69?this.air:this.warm)
      osc.frequency.value=f
      osc.detune.value=offset+random(-1.15,1.15)
      osc.connect(filter)
      osc.start(t)
      oscillators.push(osc)
    }
    return {midi,release:at=>{
      // A second envelope avoids discontinuities during a fast change of tile.
      const gate=ctx.createGain()
      env.disconnect()
      env.connect(gate).connect(out)
      gate.gain.setTargetAtTime(0,at,bass?.2:.34)
      for(const osc of oscillators) osc.stop(at+2.2)
    }}
  }
}

export class Score {
  constructor(synth,mapping=mappings.compass){
    this.synth=synth
    this.mapping=mapping
    this.walk=null
    this.lastWalk=null
    this.move=null
    this.harmony=new Harmony()
    this.voices=new Map()
    this.events=[]
    this.lastStep=-100
    this.nextChord=0
    this.settleDelay=.5
    this.settleAt=Infinity
    this.tempo=new Tempo()
    this.arp=new Arpeggio(this.tempo)
    this.rhythm=new Rhythm(this.tempo)
    this.releaseBass=null
    this.lastNote=67
    this.energy=.4
  }
  time(t,delay=0){
    return Math.max(this.synth.context.currentTime+.004,this.start+t+delay)
  }
  begin(){
    this.start=this.synth.context.currentTime
    this.voice(0,true)
    if(this.mapping.footsteps)this.note('steps',7,67,0,.72,0)
    this.nextChord=6
  }
  note(part,pc,midi,t,amp,pan,arp){
    const bright=arp ? .12+.76*arp.drive : this.energy
    this.synth.pluck(part,midi,this.time(t),amp,pan,bright)
    const event={part,pc,t,amp}
    if(arp){
      event.statement=arp.statement
      event.degree=arp.degree
      event.extension=arp.extension
      event.root=this.harmony.arp.root
    }
    this.events.push(event)
  }
  voice(t,fresh){
    if(this.releaseBass && this.bassRoot!==this.harmony.chord.root){this.releaseBass(this.time(t));this.releaseBass=null}
    this.scale=sharedScale(this.harmony,this.scale)
    const chord=this.harmony.chord, voices=this.voices
    const voicing=[...chord.notes.map(n=>register(n,49)),register(chord.root,33)]
    const attack=this.time(t)
    for(const [midi,voice] of voices){
      if(!voicing.includes(midi) || fresh){
        voice.release(attack)
        voices.delete(midi)
      }
    }
    for(const [i,midi] of voicing.entries()){
      if(voices.has(midi)) continue
      const offset=random(.01,.077)
      const strength=(.5+this.energy*.64)*random(.89,1.12)
      voices.set(midi,this.synth.pad(midi,attack+offset,strength,[0,-.41,.43,0][i],i===3))
      if(i!==3) this.events.push({part:'chords',pc:mod(midi),t:t+offset,amp:.58})
    }
  }
  stop(){
    for(const voice of this.voices.values())voice.release(this.synth.context.currentTime)
    this.voices.clear()
  }
  setTempo(bpm,t=0){
    if(this.tempo.bpm===bpm)return
    const oldBeat=this.tempo.beat
    this.tempo.set(bpm,t)
    this.arp.retime(t,oldBeat)
  }
  setDelay(seconds){
    this.settleDelay=seconds
    // Measure an in-progress pause from landing, even when the slider moves.
    if(Number.isFinite(this.settleAt))this.settleAt=this.lastStep+seconds
  }
  depart(t){
    // A new step can start on the very tick a previous rest reaches the delay.
    if(t>=this.settleAt)this.settle(t)
    if(!this.walk){
      this.walk=new Walk(this.lastWalk?.tail.at(-1)??origin,this.harmony.chord.pos)
      this.synth.walking(true,this.time(t))
    }
    this.settleAt=Infinity
    this.arp.step(t)
    this.rhythm.depart(t)
  }
  arrive(pos,t){
    const elapsed=t-this.lastStep
    this.lastStep=t
    this.walk.land(pos)
    this.rhythm.arrive(t)
    this.settleAt=t+this.settleDelay
    if(!this.mapping.footsteps)return
    const pc=pitch(pos)
    const next=[register(pc,55),register(pc,55)+12].sort((a,b)=>Math.abs(a-this.lastNote)-Math.abs(b-this.lastNote))[0]
    const midi=next>77?register(pc,58):next
    this.note('steps',pc,midi,t,random(.66,.94)*(elapsed<.45?.81:1),Math.max(-.46,Math.min(.46,(pos.u-pos.v)*.085)))
    this.lastNote=midi
  }
  setMapping(mapping,t){
    if(this.mapping===mapping)return
    this.mapping=mapping
    // During a walk the held voices are untouched. At rest, audition
    // the same completed walk under the newly selected rule.
    if(!this.walk && this.lastWalk)this.mapLastWalk(t,true)
  }
  mapLastWalk(t,preview=false){
    const {path,direction}=this.lastWalk.resolve(this.mapping)
    const previous=this.move?.path
    this.move={mapping:this.mapping,direction,at:t,preview,
      path:path.map(p=>({...p,t}))}
    if(preview && path.length===previous.length && path.every((p,i)=>same(p,previous[i])))return
    this.harmony.change(path.at(-1),this.energy,path)
    this.voice(t,false)
    this.nextChord=(preview?t:this.lastStep)+random(3.6,5.5)
  }
  settle(t){
    this.lastWalk=this.walk
    this.walk=null
    this.settleAt=Infinity
    this.synth.walking(false,this.time(t))
    this.mapLastWalk(t)
  }
  advance(t){
    this.events=this.events.filter(e=>e.t>t-3.8)
    this.energy=.47+.205*Math.sin(t*.092)+.18*Math.sin(t*.25)+.105*Math.sin(t*.041)
    // The first change follows the end of the walk. Later changes at
    // rest still wait for a phrase ending, with the original timing.
    if(t>=this.settleAt){
      this.settle(t)
    }else if(!this.walk && t>=this.nextChord && !this.arp.playing){
      this.harmony.change(this.harmony.chord.pos,this.energy)
      this.voice(t,true)
      this.nextChord=t+random(4.7,7.9)*(1.11-this.energy*.28)
    }
    this.rhythm.advance(t,this.harmony.chord,(part,note,at,velocity,length,drive)=>{
      if(part==='bass'){
        this.releaseBass?.(this.time(at))
        this.bassRoot=this.harmony.chord.root
        this.releaseBass=this.synth.bass?.(note,this.time(at),velocity,length,drive)
      }else this.synth.drum?.(note,this.time(at),velocity,drive)
    })
    // Don't schedule a pluck across the upcoming change of key.
    if(this.arp.next>=this.settleAt)return
    const note=this.arp.advance(t,this.harmony,this.scale)
    if(note)this.note('arps',mod(note.midi),note.midi,note.at,note.velocity,note.pan,note)
  }
}
