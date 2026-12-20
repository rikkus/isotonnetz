// The two downhill diagonals are a major third and a descending minor third.
// Their difference gives the line of fifths. All views use these same coordinates.
export const mod = (x,n=12) => ((x%n)+n)%n
export const names = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','B♭','B']
export const pitch = ({u,v}) => mod(7 + 4*u - 3*v)
export const origin = {u:0,v:0}
export const same = (a,b) => a.u === b.u && a.v === b.v
export const dirs = [[1,-1],[1,0],[0,1],[-1,1],[-1,0],[0,-1]]
export function neighbor({u,v},d) {
  const [a,b]=dirs[mod(d,6)]
  return {u:u+a,v:v+b}
}
export function distance(a,b) {
  let x=a.u-b.u,y=a.v-b.v
  return Math.max(Math.abs(x), Math.abs(y), Math.abs(x+y))
}
export function triad(pos,i) {
  i=mod(i,6)
  const nodes=[pos,neighbor(pos,i),neighbor(pos,i+1)]
  const root=pitch(nodes[[0,2,2,1,1,0][i]])
  const notes=[root,mod(root+(i%2?3:4)),mod(root+7)]
  return {nodes,notes,root,index:i,label:names[root]+(i%2?' minor':' major'),pos}
}
export const around = p=>dirs.map((_,i)=>triad(p,i))

export const motions={
  'Willow Bend':'Pivot to the next triangle, keeping two notes in common.',
  'Petal Skip':'Skip a triangle around one note. The melody jumps with it.',
  'Mirror Bloom':'Cross to the opposite triangle and invert the melody. Try C major to G minor around G.',
  'Moon Bridge':'Carry two notes of the last chord onto a new tile.',
  'Silver Thread':'Link two chords through one shared note while walking.',
  'Starfall':'Leap to a chord with three fresh notes and a descending melody.',
  'Still Water':'In Full path, return to your starting tile and hear the same note in a new harmony.'
}
export function movement(a,b) {
  const shared=a.notes.filter(n=>b.notes.includes(n)).length
  if(shared===3) return 'Still Water'
  if(same(a.pos,b.pos)) {
    const d=mod(a.index-b.index,6)
    return ['','Willow Bend','Petal Skip','Mirror Bloom','Petal Skip','Willow Bend'][d]
  }
  return ['Starfall','Silver Thread','Moon Bridge'][shared]
}
export const random=(lo,hi)=>lo+Math.random()*(hi-lo)
export const pick=xs=>xs[Math.floor(random(0,xs.length))]
const weightChoice=(items,weights)=>{
  let v=Math.random()*weights.reduce((a,b)=>a+b,0)
  return items.find((item,i)=>(v-=weights[i])<0)??items.findLast((_,i)=>weights[i]>0)
}
const sameTriad=(a,b)=>a.root===b.root && a.index%2===b.index%2
// The last edge of a walk belongs to two triangles. Prefer one that also
// echoes earlier footsteps and can carry voices over from the held chord.
export class Harmony {
  constructor(){
    this.chord=triad(origin,1)
    this.arp=triad(origin,0)
    this.motion=movement(triad(origin,0),this.chord)
    this.phrase=pick([[1,1,-2,3,-1],[-1,2,-1,-1,3],[2,-1,1,-2,3]])
    this.turn=0
  }
  change(pos,energy,trail=null) {
    const old=this.chord
    const options=around(pos)
    const turn=this.phrase[this.turn++%this.phrase.length]
    const target=mod(old.index+turn,6)
    if(this.turn%this.phrase.length===0 && Math.random()<.5) this.phrase.reverse()
    const recent=trail?.slice(0,-1).map(pitch)
    const echo=c=>1+recent.filter(n=>c.notes.includes(n)).length
    let chord=options[target]
    if(trail){
      const approach=recent.at(-1)
      const weights=options.map(c=>{
        if(!c.notes.includes(approach) || sameTriad(c,old))return 0
        const shared=c.notes.filter(n=>old.notes.includes(n)).length
        const continuity=[.6+energy,2,5][shared]
        return continuity*echo(c)*(c.index===target?1.7:1)
      })
      chord=weightChoice(options,weights)
    }
    this.motion=trail && same(pos,old.pos)?'Still Water':movement(old,chord)
    this.chord=chord
    // When the two layers play together, favour relative major/minor pairs
    // and pentatonic unions. Save parallel major/minor for changes in time.
    const arpWeights=options.map(c=>{
      if(trail && sameTriad(c,this.arp))return 0
      if(c.root===chord.root)return c.index===chord.index?1.2:0
      const pool=new Set([...c.notes,...chord.notes])
      const seconds=[...pool].filter(n=>pool.has(mod(n+1))).length
      const weight=pool.size===4 ? (seconds===0?7:2.5) : (seconds===0?2.8:0)
      return trail?weight*echo(c):weight
    })
    this.arp=weightChoice(options,arpWeights)
    return this.motion
  }
}
