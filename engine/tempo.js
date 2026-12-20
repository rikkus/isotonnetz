// An unbroken beat position, including changes in BPM during playback.
export class Tempo {
  constructor(bpm=108){
    this.bpm=bpm
    this.beat=60/bpm
    this.anchorTime=0
    this.anchorBeat=0
  }
  position(t){return this.anchorBeat+(t-this.anchorTime)/this.beat}
  time(position){return this.anchorTime+(position-this.anchorBeat)*this.beat}
  set(bpm,t){
    this.anchorBeat=this.position(t)
    this.anchorTime=t
    this.bpm=bpm
    this.beat=60/bpm
  }
  grid(t,subdivision=2){
    return this.time(Math.ceil(this.position(t)*subdivision-1e-8)/subdivision)
  }
}
