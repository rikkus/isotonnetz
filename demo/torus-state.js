// Animate only the mapped steps, on the score clock. The musical change
// itself happens immediately at the end of the reaction delay.
export function torusState(game,score){
  if(score.mapping.follow)return game
  const {move}=score
  const target=game.harmony.chord.pos
  if(!move || move.mapping!==score.mapping){
    return {...game,pos:target,tile:target,walk:null,path:[]}
  }
  const path=move.path
  const phase=move.preview ? path.length-1 : Math.max(0,(game.time-move.at)/.24)
  const index=Math.min(Math.floor(phase),path.length-1)
  const tile=path[index],next=path[index+1]
  const f=phase-index
  const k=f*f*(3-2*f)
  const pos=next ? {u:tile.u+(next.u-tile.u)*k,v:tile.v+(next.v-tile.v)*k} : tile
  return {...game,pos,tile,walk:!!next,path:path.slice(0,index+1)}
}
