import {dirs,neighbor,distance,same,mod,pick,random} from '../engine/index.js'

export const valid = ({u,v}) => Math.max(Math.abs(u),Math.abs(v)) <= 4 && Math.abs(u)+Math.abs(v)<8
export const grid = []
for(let v=-4;v<=4;v++) for(let u=-4;u<=4;u++) if(valid({u,v})) grid.push({u,v})
export function route(a,b) {
  let pos=a, path=[]
  const length=distance(a,b)
  while(!same(pos,b)){
    const left=distance(pos,b)
    const deviation=p=>Math.abs((p.u-a.u)*(b.v-a.v)-(p.v-a.v)*(b.u-a.u))
    const options=dirs.map((_,d)=>neighbor(pos,d)).filter(p=>valid(p) && distance(p,b)<left)
    if(!options.length || path.length>length) break
    pos=options.sort((p,q)=>deviation(p)-deviation(q))[0]
    path.push(pos)
  }
  return path
}
// Autopilot chooses phrases of steps, with separate timing for reaching
// the next tile and lingering on it. No global route or fixed loop length.
const tours=[
  [[0,1,2,4,4],[0,5,5],[3,3,4,5,5],[0,1,1,2,3,4]],
  [[0,0,0,0],[3,2,3],[2,2,2],[4,4,4,4],[5,5,0]],
  [[1,2,3,4,5,0],[4,4,5],[1,0,5,4,3,2],[2,1]],
  [[4],[4,4],[1,2],[0,5,0],[3,3,3,3]],
  [[0,1,0,1,0],[4,3,4,3],[5,5],[2,2,1,1]],
  [[1,1,2,3,3,4],[3,4,5,0,1,2],[2,1,0,5,4,3]],
  [[3,3,3],[5,0],[2],[1,2,1],[4,4],[5,0,1]],
]
export class Wanderer {
  constructor(){
    this.groups=[]
    this.queue=[]
    this.count=0
    this.lastTour=-1
    this.rotation=0
  }
  plan(pos){
    if(!this.groups.length){
      const index=this.count===0?0:mod(this.lastTour+1+Math.floor(random(0,tours.length-1)),tours.length)
      this.lastTour=index
      this.groups=[...tours[index]]
      this.rotation=this.count===0?0:Math.floor(random(0,6))
      this.reflection=this.count===0?1:pick([1,-1])
    }
    const phrase=this.groups.shift()
    const tryRoute=r=>{
      let p=pos
      return phrase.map(d=>p=neighbor(p,d*this.reflection+r))
    }
    // Turn back from the rim. Occasionally walk to a distant part of the island.
    let path
    for(const d of [0,1,-1,2,-2,3]){
      const attempt=tryRoute(this.rotation+d)
      if(attempt.every(valid)){path=attempt;this.rotation+=d;break}
    }
    if(!path || (this.count>5 && Math.random()<.14)){
      path=route(pos,pick(grid.filter(p=>distance(p,pos)>=3 && distance(p,pos)<=7)))
    }
    const pace=this.count===0?.58:pick([.39,.45,.56,.61,.74,.95,1.15])
    const rest=this.count===0?7.6:(!this.groups.length?random(8.5,15):pick([.28,.65,1.3,2.8,3.5,4.7,6.7,8.5]))
    this.queue=path.map((p,i)=>{
      const length=(this.count===0&&i===1?1.04:pace)*random(.89,1.1)*(i===path.length-1?1.18:1)*(i%2?.97:1.04)
      const travel=Math.min(.58,length*random(.71,.94))
      return {p,travel,gap:length-travel+(i===path.length-1?rest:0)}
    })
    this.count++
  }
  next(pos){
    if(!this.queue.length) this.plan(pos)
    return this.queue.shift()
  }
}
