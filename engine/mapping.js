import {dirs,neighbor,pick} from './tonnetz.js'

const directions=['right','down-right','down-left','left','up-left','up-right']

// Measure the displacement on the regular triangular lattice, before the
// isometric view squashes it. Twice the dot product gives integer scores,
// so exact bisectors (including due north) are ties without rounding.
export function heading(from,to){
  const du=to.u-from.u,dv=to.v-from.v
  const scores=dirs.map(([u,v])=>u*(2*du+dv)+v*(du+2*dv))
  const best=Math.max(...scores)
  const ties=scores.flatMap((s,i)=>s===best?[i]:[])
  return ties.length===1 ? ties[0] : pick(ties)
}

// Each mode supplies a musical path and decides whether island tiles sound.
export const mappings={
  compass:{
    label:'Compass',
    footsteps:false,
    detail:'Follow the overall direction when you stop. One or two steps move one note. Three or more move two.',
    map({from,tail,steps,anchor}){
      const dir=heading(from,tail.at(-1))
      const path=[anchor,neighbor(anchor,dir)]
      if(steps>=3)path.push(neighbor(path[1],dir))
      return {path,direction:directions[dir]}
    }
  },
  full:{
    label:'Full path',
    footsteps:true,
    detail:'Hear each tile as the torus follows your steps. When you stop, the last two tiles guide the new harmony.',
    follow:true,
    map:({tail})=>({path:tail})
  }
}

// A single uninterrupted walk may outlast the visible trail. Keep its
// true origin and step count even when dropping old notes from the tail.
export class Walk {
  constructor(from,anchor){
    this.from=from
    this.anchor=anchor
    this.tail=[from]
    this.steps=0
    this.results=new Map()
  }
  land(tile){
    this.steps++
    this.tail.push(tile)
    if(this.tail.length>7)this.tail.shift()
  }
  resolve(mapping){
    // Switching back to a mode at rest must not roll a tied heading again.
    if(!this.results.has(mapping))this.results.set(mapping,mapping.map(this))
    return this.results.get(mapping)
  }
}
