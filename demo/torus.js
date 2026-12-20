import {names,pitch,mod,same} from '../engine/index.js'

const TAU=2*Math.PI
const R=.432
const mint='#72f3c4', lilac='#c2a2ff', gold='#ffd277'
const mix=(a,b,x)=>a+(b-a)*x
const between=(p,q,t)=>({u:mix(p.u,q.u,t),v:mix(p.v,q.v,t)})
const clamp=x=>Math.min(1,Math.max(0,x))
// A 12 by 7 fundamental domain of the lattice. Going all the way around
// the ring adds (12,-12), while one turn around the tube adds (3,4).
// Their pitch differences are 84 and 0 semitones, so both seams close.
export const angles=({u,v})=>[TAU*(4*u-3*v)/84,TAU*(u+v)/7]
const samples=[]
for(let i=0;i<12;i++) for(let j=0;j<7;j++){
  const pos={u:i,v:j-i}
  const [a,b]=angles(pos)
  samples.push({a,b,pos,pc:pitch(pos)})
}

export class Torus {
  constructor(canvas){
    this.canvas=canvas
    this.ctx=canvas.getContext('2d')
    this.w=0; this.h=0
    this.base=document.createElement('canvas')
    this.old=''
  }
  setup(pos){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    if(!w||!h)return false
    const d=Math.min(2,window.devicePixelRatio||1)
    if(this.w!==w||this.h!==h||this.d!==d){
      this.w=w;this.h=h;this.d=d
      this.canvas.width=this.base.width=Math.round(w*d)
      this.canvas.height=this.base.height=Math.round(h*d)
      this.old=''
    }
    const mobile=w<300
    this.unit=Math.min(w/(mobile?3.17:3.23),h/2.61)
    const [a,b]=angles(pos)
    this.phi=a;this.rho=b
    // Rock both axes slightly with travel, then translate the projected
    // surface so the playing point is invariant, even mid-stride.
    const tilt=.76+Math.sin(b*.5)*.049+Math.sin(a)*.022
    this.sin=Math.sin(tilt);this.cos=Math.cos(tilt)
    const twist=-.242+.074*Math.sin(a*1.4)+.04*Math.sin(b)
    this.st=Math.sin(twist);this.ct=Math.cos(twist)
    this.aa=-.16
    this.bb=tilt
    this.x=0;this.y=0
    const pin=this.project(this.aa,tilt)
    this.x=w*.5-.041*this.unit-pin.x
    this.y=h*.5+.724*this.unit-pin.y
    const key=pos.u+'_'+pos.v
    if(key!==this.old){
      this.old=key
      this.ctx=this.base.getContext('2d')
      this.ctx.setTransform(d,0,0,d,0,0)
      this.ctx.clearRect(0,0,w,h)
      this.drawBody()
    }
    this.ctx=this.canvas.getContext('2d')
    this.ctx.setTransform(1,0,0,1,0,0)
    this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)
    this.ctx.drawImage(this.base,0,0)
    this.ctx.setTransform(d,0,0,d,0,0)
    return true
  }
  project(a,b){
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),r=1+R*cb
    const x=r*sa,y=r*ca*this.sin-R*sb*this.cos
    return {
      x:this.x+this.unit*(x*this.ct-y*this.st), y:this.y+this.unit*(x*this.st+y*this.ct),
      z:r*ca*this.cos+R*sb*this.sin, normal:ca*cb*this.cos+sb*this.sin
    }
  }
  at(p){
    const [a,b]=angles(p)
    return this.project(a-this.phi+this.aa,b-this.rho+this.bb)
  }
  circle(p,r,fill,stroke,size=1){
    const c=this.ctx
    c.beginPath();c.arc(p.x,p.y,r,0,TAU)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=size;c.stroke()}
  }
  glow(p,r,color,amount){
    const c=this.ctx
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
    g.addColorStop(0,color);g.addColorStop(.38,color+'66');g.addColorStop(1,color+'00')
    c.save()
    c.globalAlpha*=amount
    c.globalCompositeOperation='lighter'
    c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2)
    c.restore()
  }
  // The outlines are the two silhouettes of the parametric surface.
  contour(sign){
    const c=this.ctx
    for(let i=0;i<=160;i++){
      const a=TAU*i/160
      const b=Math.atan2(-this.cos*Math.cos(a),this.sin)+(sign<0?Math.PI:0)
      const p=this.project(a,b)
      if(i===0)c.moveTo(p.x,p.y)
      else c.lineTo(p.x,p.y)
    }
    c.closePath()
  }
  drawBody(){
    const c=this.ctx,s=this.unit
    c.save()
    for(let i=0;i<84;i++){
      const x=mod(Math.sin(1283*i)*23.44,1)*this.w, y=mod(Math.cos(i*511)*34.41,1)*this.h
      this.circle({x,y},i%11?.6:1,i%4?'#7ab7d639':'#78fae165')
    }
    this.glow(this,s*1.7,'#248c97',.13)
    c.beginPath()
    this.contour(1);this.contour(-1)
    c.shadowBlur=14*this.d;c.shadowColor='#29d6eb42'
    c.strokeStyle='#54f8ee99';c.lineWidth=1.3;c.stroke()
    c.shadowBlur=0
    let g=c.createLinearGradient(this.x-s*.65,this.y-s,this.x+s*.35,this.y+1.1*s)
    g.addColorStop(0,'#174252')
    g.addColorStop(.2,'#12354b')
    g.addColorStop(.4,'#0d2136')
    g.addColorStop(.7,'#102f42')
    g.addColorStop(1,'#0b2639')
    c.fillStyle=g;c.fill('evenodd')
    c.clip('evenodd')
    this.glow({x:this.x-s,y:this.y-s*.16},s*1.24,'#2f9b9b',.26)
    this.glow({x:this.x+s*.7,y:this.y-s*.95},s,'#259ac5',.25)
    // Orthographic projection of two families of smooth parametric wires,
    // and the three lattice edges. Visibility is determined in 3D from the
    // surface normal. Dim reverse faces give the mesh a glass-like depth.
    const wires=Array.from({length:24},()=>new Path2D())
    const add=(a,b,kind)=>{
      const n=(a.normal+b.normal)/2,z=(a.z+b.z)/2
      const light=clamp(.35+.23*z+.47*n)
      const path=wires[kind*8+(n<-.01?0:Math.max(1,Math.round(light*7)))]
      path.moveTo(a.x,a.y);path.lineTo(b.x,b.y)
    }
    const line=(a,b,da,db,num,kind)=>{
      let p=this.project(a,b)
      for(let i=1;i<=num;i++){
        const q=this.project(a+da*i/num,b+db*i/num)
        add(p,q,kind);p=q
      }
    }
    for(let i=0;i<60;i++)line(this.aa-this.phi+i*TAU/60,0,0,TAU,84,0)
    for(let i=0;i<35;i++)line(0,this.bb-this.rho+i*TAU/35,TAU,0,144,0)
    const markers=[]
    for(const {a,b,pc,pos} of samples){
      const x=this.aa+a-this.phi, y=this.bb+b-this.rho
      line(x,y,TAU/12,0,12,1)
      line(x,y,TAU/21,TAU/7,12,2)
      line(x,y,-TAU/28,TAU/7,12,2)
      const p=this.project(x,y)
      markers.push({...p,pc,pos})
    }
    c.lineCap='round'
    wires.forEach((path,k)=>{
      const kind=Math.floor(k/8),i=k%8
      const alpha=i===0?.045:[.058+i*.022,.15+i*.076,.145+i*.06][kind]
      c.strokeStyle='rgba('+(kind===0?'92,197,227':kind===1?'95,247,220':'99,232,238')+','+alpha+')'
      c.lineWidth=[.57,1.06,.92][kind]*Math.min(1.25,Math.max(.72,s/147))
      c.stroke(path)
    })
    c.restore()
    this.nodes=markers.sort((a,b)=>b.normal+.17*b.z-a.normal-.17*a.z)
  }
  edge(a,b,color,size,alpha=1){
    const c=this.ctx
    let p=this.at(a)
    c.lineCap='round'
    c.strokeStyle=color;c.lineWidth=size
    for(let i=1;i<=16;i++){
      const q=this.at(between(a,b,i/16))
      const k=clamp((p.normal+.16)*3)
      if(k>0){
        c.globalAlpha=alpha*k
        c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke()
      }
      p=q
    }
    c.globalAlpha=1
  }
  triangle(triad,color,opacity){
    const c=this.ctx,ns=triad.nodes
    c.beginPath()
    let alpha=1
    for(let i=0;i<3;i++){
      for(let j=0;j<10;j++){
        const p=this.at(between(ns[i],ns[(i+1)%3],j/10))
        if(i===0&&j===0)c.moveTo(p.x,p.y)
        else c.lineTo(p.x,p.y)
        alpha=Math.min(alpha,clamp(p.normal*3))
      }
    }
    c.closePath()
    c.globalAlpha=alpha*opacity;c.fillStyle=color;c.fill()
    c.globalAlpha=1
    for(let i=0;i<3;i++){
      this.edge(ns[i],ns[(i+1)%3],color,5,.15)
      this.edge(ns[i],ns[(i+1)%3],color,this.unit<90?1.35:2,.94)
    }
  }
  // As a walk rolls a held harmony behind the torus, show the same two
  // triangles on a nearer octave. Shifting u by 3 preserves every pitch.
  visibleHarmony(harmony,tile){
    const {chord,arp}=harmony
    if(same(chord.pos,tile))return harmony
    const points=[...chord.nodes,...arp.nodes]
    let best=-Infinity,offset=0
    for(let k=-3;k<=3;k++){
      const projection=points.map(p=>this.at({u:p.u+3*k,v:p.v}))
      const minimum=Math.min(...projection.map(p=>p.normal))
      if(k===0 && minimum>.14)return harmony
      const depth=projection.reduce((sum,p)=>sum+p.z,0)/projection.length
      const rating=minimum+.32*depth
      if(rating>best){best=rating;offset=3*k}
    }
    const shift=triad=>({...triad,nodes:triad.nodes.map(({u,v})=>({u:u+offset,v}))})
    return {chord:shift(chord),arp:shift(arp)}
  }
  // A colour note can lie outside both triangles. Pick a visible copy,
  // then unwrap it near the player for the travelling light at either seam.
  soundingNode(pc,tile,pin,hot){
    if(pc===pitch(tile))return tile
    const anchor=hot.find(p=>p.pc===pc && p.normal>.08)
    if(anchor)return anchor.node
    let node, best=-Infinity
    for(const p of this.nodes){
      if(p.pc!==pc || p.normal<=.08)continue
      const margin=Math.min(p.x,p.y,this.w-p.x,this.h-p.y)
      const rating=p.normal+.4*p.z-.6*Math.hypot(p.x-pin.x,p.y-pin.y)/this.unit
        -Math.max(0,.18-margin/this.unit)*10
      if(rating>best){node=p.pos;best=rating}
    }
    if(!node)return
    const du=tile.u-node.u,dv=tile.v-node.v
    const ring=Math.round((4*du-3*dv)/84),tube=Math.round((du+dv)/7)
    return {u:node.u+ring*12+tube*3,v:node.v-ring*12+tube*4}
  }
  render(state,t){
    if(!this.setup(state.pos))return
    const c=this.ctx,s=this.unit
    const {path,harmony,events,time}=state
    const {chord,arp}=this.visibleHarmony(harmony,state.tile)
    const pin=this.at(state.pos)
    const hot=[]
    for(const [tr,color] of [[chord,mint],[arp,lilac]]){
      for(const node of tr.nodes){
        if(same(node,state.tile))continue
        const pc=pitch(node)
        const old=hot.find(x=>x.pc===pc)
        if(old){old.extra=color;continue}
        const point=this.at(node)
        const copy=point.normal<.1 && this.soundingNode(pc,state.tile,pin,hot)
        const visible=copy||node
        hot.push({...this.at(visible),node:visible,pc,color})
      }
    }
    const pair=events.filter(e=>e.part==='arps' && e.t<=time).slice(-2)
    const latest=pair.at(-1)
    const age=latest?time-latest.t:Infinity
    if(age<.58 && !arp.notes.includes(latest.pc) && !chord.notes.includes(latest.pc)){
      const node=this.soundingNode(latest.pc,state.tile,pin,hot)
      if(node)hot.push({...this.at(node),node,pc:latest.pc,color:lilac,fade:clamp((.58-age)*6)})
    }
    const labels=[]
    const large=Math.max(7.6,Math.min(22,s*.117))
    const dot=Math.max(2,Math.min(4,s*.022))
    c.textAlign='center';c.textBaseline='middle'
    for(const p of this.nodes){
      if(p.normal<-.03)continue
      const bright=clamp(.3+p.normal*.51+p.z*.23)
      const size=Math.max(9.2,Math.min(18,s*.1))*(.88+bright*.18)
      const dist=q=>Math.hypot(q.x-p.x,q.y-p.y)
      if(hot.some(q=>q.normal>0&&dist(q)<large*1.85)||dist(pin)<large*2)continue
      const a=p.normal<.14?.4:1
      c.globalAlpha=(.32+bright*.68)*a
      this.circle(p,dot*(.54+bright*.5),'#b2ebe5','#0b4059',.65)
      if(p.normal<.27 || p.y<size*1.43+dot || labels.some(q=>dist(q)<size*2.15)) continue
      if(hot.some(q=>dist(q)<size*2.65))continue
      c.font='500 '+size+'px ui-monospace, Menlo, monospace'
      const label=names[p.pc]
      const y=p.y-dot-size*.72
      c.lineJoin='round'
      c.lineWidth=3;c.strokeStyle='#0b2334'
      c.strokeText(label,p.x,y)
      c.fillStyle='#e0fbff'
      c.fillText(label,p.x,y)
      labels.push(p)
    }
    c.globalAlpha=1
    const active=(pc,part)=>events.reduce((k,e)=>{
      const dt=time-e.t
      return dt<0||e.pc!==pc||e.part!==part?k:Math.max(k,Math.exp(-dt*(part==='chords'?2.4:4.5)))
    },0)
    this.triangle(chord,mint,.14)
    this.triangle(arp,lilac,.15)
    for(let i=0;i<path.length;i++){
      const a=path[i],b=path[i+1]||state.pos
      const fade=clamp((i+1)/path.length)*clamp(1-(time-a.t)/10)
      if(fade<.03)continue
      this.edge(a,b,gold,4.7,fade*.18)
      this.edge(a,b,gold,1.85,fade)
      const q=this.at(a)
      if(q.normal>.05){
        c.globalAlpha=fade
        this.circle(q,3,gold)
        c.globalAlpha=1
      }
    }
    if(state.walk){
      const a=this.at(state.tile)
      this.circle(a,dot*1.5,gold)
    }
    // Do not connect the end of one phrase to the beginning of another.
    if(age<.34 && pair.length===2 && pair[0].statement===latest.statement){
      const [a,b]=pair.map(e=>this.soundingNode(e.pc,state.tile,pin,hot))
      if(a&&b){
        const p=this.at(between(a,b,clamp(age/.26)))
        if(p.normal>.05)this.glow(p,large*.85,lilac,1-age/.34)
      }
    }
    hot.push({...pin,color:gold,pc:pitch(state.tile),player:true})
    for(const p of hot){
      const {pc,color,player,extra}=p
      const glowA=active(pc,'arps'),glowC=active(pc,'chords')
      const hit=Math.max(glowA,glowC,player?active(pc,'steps'):0)
      const r=large*(player?1.16:.9)*(1+.12*hit)
      if(p.normal<-.1)continue
      c.globalAlpha=(p.fade??1)*clamp((p.normal+.1)*4)*(player?1:clamp(Math.hypot(pin.x-p.x,pin.y-p.y)/large-1.35))
      this.glow(p,r*(player?3.3:2.55),color,.38+hit*.37)
      if(player)this.circle(p,r+4+Math.sin(t*2)*.55,null,gold+'cf',1.3)
      if(hit>.06){
        c.save();c.globalAlpha*=hit
        this.circle(p,r+(1-hit)*large+4,null,glowA>.05?lilac:glowC>.05?mint:gold,2)
        c.restore()
      }
      this.circle(p,r,!player&&glowA>.16?lilac:color,'#ecffffb0',1)
      if(extra)this.circle(p,r+2.5,null,glowA>.16?mint:extra,2.1)
      if(player && glowA>.15)this.circle(p,r+2,null,lilac,2.5)
      c.fillStyle='#0c2230'
      c.font='bold '+Math.floor(r*(names[pc].length>1?.94:1.18))+'px ui-monospace, Menlo, monospace'
      c.fillText(names[pc],p.x,p.y+.5)
      c.globalAlpha=1
    }
  }
}
