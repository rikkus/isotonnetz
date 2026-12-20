import {names, pitch, same, mod} from '../engine/index.js'
import {grid, valid} from './world.js'

const TAU=Math.PI*2
const point=({u,v})=>[(u-v)*20,(u+v)*10]
const buffer=(w,h)=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
function seed(n){
  return ()=>{
    n=(Math.imul(1664525,n)+1013904223)>>>0
    return n/4294967296
  }
}
let rand=seed(13)
const int=(a,b)=>a+Math.floor(rand()*(b-a+1))
const one=list=>list[int(0,list.length-1)]
let ctx
const rect=(x,y,w,h,c)=>{
  if(c)ctx.fillStyle=c
  ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
}
function line(x,y,X,Y,c,w=1){
  let steps=Math.max(Math.abs(X-x),Math.abs(Y-y),1)
  for(let i=0;i<=steps;i++) rect(x+(X-x)*i/steps,y+(Y-y)*i/steps,w,w,c)
}
function oval(x,y,rx,ry,c){
  for(let j=-ry;j<=ry;j++){
    let a=Math.round(rx*Math.sqrt(1-j*j/ry/ry))
    rect(x-a,y+j,a*2+1,1,c)
  }
}
function glow(x,y,r,color,opacity=.5){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(.32,color+'85')
  g.addColorStop(1,color+'00')
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  ctx.globalAlpha*=opacity
  rect(x-r,y-r,r*2,r*2,g)
  ctx.restore()
}
function star(x,y,r,col){
  rect(x-r,y,r*2+1,1,col)
  rect(x,y-r,1,r*2+1,col)
  if(r>2)rect(x-1,y-1,3,3,col)
}
function diamond(x,y,w,c){
  for(let i=-w/2;i<w/2;i++){
    const size=w-Math.abs(2*i+1)+1
    rect(x-size,y+i,size*2,1,c)
  }
}
function outline(x,y,w,c,size=1){
  for(let j=0;j<size;j++){
    for(let i=-w/2;i<w/2;i++){
      const a=w-Math.abs(2*i+1)
      rect(x-a-1+j*2,y+i,2,1,c)
      rect(x+a-1-j*2,y+i,2,1,c)
    }
  }
}
function backdrop(w,h){
  rand=seed(793)
  const sky=ctx.createLinearGradient(0,0,0,h)
  ;['#091428','#112847','#1a435a','#102941','#071120'].forEach((col,i)=>sky.addColorStop(i*.25,col))
  rect(0,0,w,h,sky)
  // Faint bands of drifting mist behind the trees.
  for(let i=0;i<230;i++){
    let x=int(0,w),y=int(.13*h,h*.72)
    for(let j=0;j<6;j++) rect(x+int(-15,15),y+int(-4,4),int(7,56),int(1,4),'#469bc508')
  }
  for(let i=0;i<w*h/480;i++) {
    const x=int(0,w),y=int(0,h*.64)
    let col=one(['#89dce572','#86bfe784','#9dfcef85','#bad8ff3d'])
    if(rand()>.955) {star(x,y,1,col);glow(x,y,5,'#a6dbff',.33)}
    else rect(x,y,1,1,col)
  }
  function silhouette(x,y,height,color){
    rect(x-1,y-height,2,height,color)
    for(let k=0;k<8;k++){
      const l=height*(.16+k*.105),width=height*(.025+k*.019)
      for(let j=0;j<l*.42;j++){
        let a=Math.floor(width*j/(l*.42)+rand()*1.6)
        rect(x-a,y-height+l*.58+j,a*2+1,1,color)
        if(j%3===0)rect(x-a-1,y-height+l*.58+j+1,2*a+3,1,color)
      }
    }
  }
  for(let layer=0;layer<5;layer++){
    const col=['#15314b','#102a42','#0c2036','#091a2d','#081324'][layer]
    let ridge=0
    for(let x=0;x<w;x++){
      if(x%4===0)ridge=Math.min(8,Math.max(-8,ridge+int(-2,2)))
      const side=Math.min(1,Math.abs(x-w/2)/(w*.5))
      const bank=Math.floor(h*(.41+layer*.125-.16*side**2)+ridge+9*Math.sin(x/31+layer*21)+10*Math.cos(x/64))
      rect(x,bank,1,h-bank,col)
      if(rand()<.19-layer*.035) silhouette(x,bank+8,int(16+layer*3,43+layer*17),col)
    }
    if(layer<4) {
      const fog=ctx.createLinearGradient(0,h*(.23+.12*layer),0,h*(.52+.13*layer))
      fog.addColorStop(0,'#11345c00')
      fog.addColorStop(1,layer<2?'#367d946a':'#25627d55')
      rect(0,0,w,h,fog)
    }
  }
  // Deepen the corners so the island floats clear of the far canopy.
  const g=ctx.createRadialGradient(w*.5,h*.46,h*.13,w*.5,h*.52,Math.max(w,h)*.63)
  g.addColorStop(0,'#01152c00')
  g.addColorStop(1,'#020817d9')
  rect(0,0,w,h,g)
}

const rockDark=['#121930','#15253d','#132239','#1b2c44','#16223a']
function crag(x,y,r,light=0){
  const dark=light?'#193047':'#0b192c', mid=light?'#36576a':'#1c3547',lit=light?'#73999a':'#325064'
  oval(x,y,r,Math.ceil(r*.52),dark)
  rect(x-r+1,y-r*.6,r*1.6,r*.68,mid)
  rect(x-r*.6,y-r*.8,r*1.22,r*.35,lit)
  rect(x-r*.9,y-r*.45,Math.ceil(r*.32),r*.65,lit)
  if(r>4)rect(x+1,y-r*.55,r*.48,r*.65,'#11263780')
}
function soil(x,y,depth,small=false){
  const a=small?10:20
  const d=depth+int(-5,8)
  for(let i=-a;i<a;){
    let wid=Math.min(a-i,int(3,8)),l=d+int(-4,5)
    const top=y+Math.floor((a-Math.abs(i))/2)
    const color=one(rockDark)
    rect(x+i,top-10,wid,l+8,'#0b1428')
    rect(x+i,top,wid-1,l-5,color)
    rect(x+i,top+3,1,l*.69,'#273452')
    if(rand()>.5)rect(x+i+1,top+int(10,18),1,int(4,10),'#304366')
    for(let j=0;j<l-14;j+=int(6,14)){
      rect(x+i,top+j,wid,int(1,2),'#101d33')
      rect(x+i+int(0,1),top+j+1,int(1,3),1,'#35506b80')
    }
    i+=wid
  }
  for(let i=-a;i<a;i++){
    const top=y+Math.floor((a-Math.abs(i)-1)/2)
    const drop=int(3,7)
    const moss=i<0?'#1e6459':'#12454b'
    rect(x+i,y-3,1,top-y+drop+4,'#0c303c')
    rect(x+i,y-3,1,top-y+drop+1,moss)
    if(rand()>.44)rect(x+i,top+drop,1,int(1,6),'#103b45')
    if(rand()>.84){
      const len=int(4,24)
      rect(x+i,top+2,1,len,'#164b48')
      for(let j=4;j<len;j+=int(2,4))rect(x+i+int(-1,0),top+j,2,2,one(['#1f6d56','#287960','#215857']))
    }
  }
}
function turf(x,y,a=20){
  diamond(x,y,a,one(['#25715e','#2b8669','#288068','#226c5d']))
  for(let j=0;j<a*2;j++){
    const offset=int(-a/2+1,a/2-1),l=a-Math.abs(offset)*2
    const u=x+int(-l,l-2),v=y+offset
    rect(u,v,int(1,4),1,one(['#31967a','#164f50','#44a967','#287668','#144852']))
    if(rand()<.28)blade(u,v)
  }
}
function blade(x,y){
  const c=one(['#72bd64','#499b59','#40b478','#329560','#53a95e','#1a5b50'])
  rect(x-1,y,4,1,'#185451')
  rect(x,y-int(1,3),1,3,c)
  rect(x+1,y-1,1,2,c)
  rect(x+2,y-2,1,1,c)
}
function blooms(x,y,kind,count){
  const cols=[['#ff996c','#ffcb6c','#fffbae'],['#9477fc','#cb8efe','#f8beff'],['#8dc5ef','#c5f6ff','#faffeb'],['#ff8198','#feacc1','#ffe4d5']][kind]
  for(let i=0;i<count;i++){
    const u=x+int(-7,7),v=y+int(-3,3)
    const a=int(1,4)
    blade(u,v)
    rect(u,v-a,1,a,'#76b15f')
    rect(u-1,v-a,2,2,cols[0])
    rect(u,v-a-1,1,2,cols[1])
    rect(u,v-a,1,1,cols[2])
  }
}
const treeColors=[
  ['#0b2431','#0d3f43','#145851','#1e7960','#38a374','#79d387'],
  ['#0a2536','#0a3843','#0f5052','#197365','#299277','#58c895'],
  ['#121f38','#133245','#17475c','#176369','#20857c','#4fbc94'],
  ['#0d2c32','#0f473c','#136452','#2c8651','#51ac60','#88ca68']
]
function pine(x,y,h,palette){
  const colors=treeColors[palette]
  const radius=h*.252
  oval(x,y+1,Math.floor(radius*.94),Math.ceil(h*.065),'#08253179')
  const trunk=Math.max(2,Math.round(h/13))
  rect(x-trunk/2,y-h*.47,trunk,h*.47,'#102637')
  rect(x-trunk/2,y-h*.3,Math.ceil(trunk/3),h*.29,'#584437')
  rect(x-trunk/2+1,y-h*.21,1,h*.19,'#856245')
  for(let i=5;i>=0;i--){
    const ht=Math.floor(h*(.25+i*.025)),w=radius*(.225+i*.149)
    const b=Math.round(y-h*(.77-i*.123))
    const top=b-ht
    for(let j=0;j<=ht;j++){
      const k=j/ht
      let width=Math.round(w*(.12*k+.88*k*k)+rand()*.9)
      const t=top+j
      rect(x-width,t,width*2+1,2,colors[k>.65?0:1])
      rect(x-width,t,Math.ceil(width*(1.23+rand()*.34)),1,colors[k>.68?1:2])
      rect(x-width,t,Math.max(1,Math.ceil(width*.72)),1,colors[3])
    }
    for(let q=0;q<Math.ceil(w*1.4);q++){
      const dx=int(-w,w),f=Math.abs(dx/w),y0=b-ht*(1-f)*rand()*.49+int(-2,2)
      const l=ht*(.12+rand()*.15)
      const start=Math.min(4,Math.max(0,(dx<0?3:1)+int(-1,1)))
      for(let k=0;k<l;k++){
        const xx=x+dx+Math.sign(dx)*k*.54
        rect(xx,y0+k,Math.ceil(l*.48-k*.26)+1,2,colors[k<l*.5?start:Math.max(0,start-1)])
        if(k===0 && rand()<.65) rect(xx,y0,2,1,colors[start+1])
      }
    }
    for(let j=0;j<ht*.73;j++){
      const dx=-w*(j/ht)**2
      rect(x+dx-1,top+j,int(1,2),1,colors[int(3,4)])
    }
  }
  rect(x-1,y-h,2,4,colors[4])
  rect(x-1,y-h-1,1,3,colors[5])
}
function crystal(x,y,s){
  oval(x,y,Math.round(6*s),Math.round(2*s),'#0a3441')
  for(const [offset,height,angle] of [[-4,9,-.25],[4,8,.42],[1,15,.06]]){
    for(let i=0;i<s*height;i++){
      const w=Math.min(2.5*s,(height*s-i)*.55)
      const dx=x+offset*s+angle*i
      rect(dx-w,y-i,w*2,1,'#289bba')
      rect(dx-w,y-i,w,1,'#61ebee')
      if(i>height*s*.54)rect(dx-w,y-i,1,1,'#d1fffa')
    }
  }
  glow(x,y-7*s,s*18,'#23c8ff',.44)
}
function lantern(x,y,r){
  oval(x,y,6,2,'#112933')
  rect(x-2,y-r,5,r,'#3d3940')
  rect(x-2,y-r,1,r,'#997346')
  rect(x-5,y-2,11,2,'#293c46')
  rect(x-4,y-r-2,9,2,'#53463b')
  rect(x-3,y-r-9,7,7,'#e58437')
  rect(x-2,y-r-8,5,5,'#ffe482')
  rect(x-1,y-r-7,3,4,'#fff8bb')
  rect(x-5,y-r-10,11,2,'#173238')
  rect(x-3,y-r-12,7,2,'#376459')
  rect(x-1,y-r-14,3,2,'#60826a')
  glow(x,y-r-4,23,'#ff9a22',.43)
  glow(x,y-r-4,11,'#ffbf39',.57)
}
function stone(x,y,h,symbol){
  oval(x,y,11,4,'#142f38')
  rect(x-8,y-h+2,15,h-2,'#1d3746')
  rect(x-6,y-h,12,h-2,'#314d58')
  rect(x-7,y-h+2,10,h-4,'#527171')
  rect(x-6,y-h,8,2,'#8fada0')
  rect(x-8,y-h+3,2,h-6,'#81a299')
  for(let j=0;j<35;j++)rect(x+int(-6,3),y-int(3,h-2),int(1,2),1,one(['#446268','#647f76','#476069']))
  rect(x-5,y-h+5,7,13,'#183c43')
  if(symbol){
    line(x-2,y-h+6,x-2,y-h+16,'#7cf9cd')
    line(x-5,y-h+8,x-2,y-h+11,'#7cf9cd')
    line(x-2,y-h+13,x+1,y-h+10,'#7cf9cd')
  }else{
    for(const d of [-1,1]){
      line(x-2,y-h+6,x-2+d*3,y-h+11,'#67ffdf')
      line(x-2+d*3,y-h+11,x-2,y-h+16,'#67ffdf')
    }
  }
  glow(x-1,y-h+11,15,'#36ecb6',.44)
  for(let i=0;i<5;i++)blade(x+int(-6,5),y+int(-2,1))
  for(let i=0;i<6;i++)rect(x+int(-4,5),y-h-1,3,int(1,5),'#33865a')
}
function tile(p){
  const [x,y]=point(p),edge=Math.max(Math.abs(p.u),Math.abs(p.v))===4
  const color=one(edge?['#26635d','#226162','#26655f','#255d60']:['#30766b','#327970','#2c7169','#307269','#316f6b','#36796d'])
  diamond(x,y,20,'#123f48')
  diamond(x,y-1,18,color)
  // Broken edges and flecks of lichen in the flagstones.
  for(let i=-17;i<18;i++){
    const h=Math.floor((18-Math.abs(i))/2)
    rect(x+i,y-h-1,1,1,rand()<.7?'#589980':'#45866f')
    rect(x+i,y+h-1,1,1,i<0?'#235b55':'#205457')
  }
  for(let j=0;j<16;j++){
    const dx=int(-15,14),dy=int(-7,7)
    if(Math.abs(dx)+Math.abs(dy*2)>14)continue
    rect(x+dx,y+dy-1,int(1,3),1,one(['#97dc991e','#94d59620','#14385824','#154f522a']))
  }
  for(let j=0;j<(edge?10:4);j++){
    const dx=int(-17,17),dy=(9-Math.abs(dx)/2)*one([-1,1])
    rect(x+dx,y+dy-1,int(1,3),1,one(['#338465','#3f8963','#4f9d72','#144f50']))
    if(rand()<(edge?.36:.07))blade(x+dx,y+dy)
  }
}

const falls=[[-110,60,1],[70,80,-1]]
function island(){
  rand=seed(1177)
  const boundary=[]
  for(let v=-6;v<=5;v++)for(let u=-6;u<=5;u++){
    let x=(u-v)*20, y=(u+v)*10
    if(Math.abs(u-v)>10 || u+v>9)continue
    if((u===-6 || v===-6) && rand()<.29)continue
    boundary.push({x,y,u,v})
  }
  boundary.sort((a,b)=>a.y-b.y)
  for(const p of boundary) soil(p.x,p.y,int(28,44))
  for(const p of boundary) if(!valid(p))turf(p.x,p.y)
  for(const p of grid) tile(p)
  // Narrow rivulets disappear between the hanging roots.
  for(const [x,y,d] of falls){
    for(let i=-23;i<=0;i++){
      const offset=x-d*(i*.5+Math.sin(i*.35)*3)
      rect(offset-10,y+i,20,1,'#174456')
      rect(offset-8,y+i,17,1,one(['#2780a0','#388fa5','#2c899c']))
      rect(offset+int(-8,6),y+i,int(2,4),1,'#77d5c8')
    }
  }
  for(let i=0;i<60;i++){
    const p=one(boundary.filter(p=>!valid(p)))
    const u=p.x+int(-9,9),v=p.y+int(-4,4)
    if(falls.some(([x,y])=>Math.abs(u-x)<13 && v>y-22))continue
    crag(u,v,int(2,6),rand()<.48)
  }
  const scene=[]
  const add=(fn,x,y,...args)=>scene.push({x,y,draw:()=>fn(x,y,...args)})
  for(let i=0;i<132;i++){
    const p=one(boundary.filter(p=>!valid(p)))
    const u=p.x+int(-12,12),v=p.y+int(-4,5)
    if(falls.some(([x,y])=>Math.abs(u-x)<13 && v>y-23))continue
    if(i%4===0)add(blooms,u,v,int(0,3),int(2,6))
    else add(blade,u,v)
  }
  for(const p of [
    [-192,-2,39,2],[-161,-22,53,1],[-133,-38,43,0],[-90,-63,63,2],[-56,-80,52,0],[-31,-94,63,1],
    [25,-91,43,2],[55,-82,71,0],[76,-67,52,1],[124,-47,58,2],[141,-34,41,3],[171,-21,60,0],
    [192,-4,36,1],[-178,13,58,0],[-160,25,30,3],[-117,-44,30,3],[41,-77,33,3],
    [182,11,39,2],[144,34,55,1],[131,44,29,3],
    [-82,69,36,1],[-63,77,22,0],[106,52,24,0],[24,97,25,0]
  ])add(pine,...p)
  for(const p of [[-104,-43,27,1],[99,-54,32,0],[33,83,19,0]])add(stone,...p)
  for(const p of [[-133,40,1.1],[-165,-5,.74],[9,-92,1.25],[142,-17,1.12],[86,67,1],[-13,94,.82]])add(crystal,...p)
  for(const p of [[-64,-60,9],[152,17,9],[-39,80,9],[-153,22,10]])add(lantern,...p)
  for(const p of [[-16,-90,1],[113,-37,0],[158,7,1],[-86,-48,2],[-114,36,3],[-59,72,2],[46,84,1],[-185,7,0],[130,-29,2],[105,44,2]])add(blooms,...p,7)
  for(const o of scene.sort((a,b)=>a.y-b.y))o.draw()
  for(const p of grid){
    if(Math.abs(p.u)+Math.abs(p.v)<3) continue
    const [u,v]=point(p)
    if(rand()<.55)blade(u+int(-2,2),v+9)
    if(rand()<.19)blooms(u+17,v,int(0,3),2)
  }
  glow(-14,-15,110,'#4db693',.105)
}
function cascade(x,y,d,t){
  for(let i=-9;i<=9;i++){
    const v=y+Math.floor(-i*d*.5)-2
    const shade=['#2475a8','#38a1bd','#5fcbdb','#68e3e5','#358eb1'][(Math.abs(i+9)*7)%5]
    const h=80+10*Math.sin(i*1.25+t)
    const water=ctx.createLinearGradient(x,v,x,v+h)
    water.addColorStop(0,shade)
    water.addColorStop(.28,shade+'bc')
    water.addColorStop(1,'#23669a00')
    rect(x+i,v-2,1,h,water)
    rect(x+i,v-3,1,Math.floor(2+Math.sin(t*4+i)),'#a6f4df')
    const k=mod(t*39+i*13,53)
    ctx.globalAlpha=(1-k/53)*.65
    rect(x+i,v+k,1,3+i%3,'#a4ffff')
    ctx.globalAlpha=1
  }
  glow(x,y+6,22,'#35d6fb',.25)
  for(let i=0;i<9;i++){
    const k=mod(i*3.8+t*1.4,1)
    rect(x+Math.cos(i*2)*(7+5*k),y+1+k*k*39,1,2,'#85e6fb98')
  }
}
function moteIsland(x,y,h){
  soil(x,y,h,true)
  turf(x,y,10)
  crag(x,y-1,3,1)
  blade(x+5,y+1)
  if(h>13)crystal(x-4,y,.55)
}
// The cloak, face, scarf and feet are separate so footfalls and turns don't
// stretch the sprite. Dots are transparent pixels.
const hood=[
  '......ooo...........',
  '.....orrrooo........',
  '....orhhhrhrooo.....',
  '...orhllhhhhhoro....',
  '...ohlllhhhhhhhro...',
  '..orhlhhhrrrrrhhro..',
  '..orhhhrrooooorrro..',
  '.orhhhrrobbbbboorro.',
  '.orhhrrobbbbbbbbbro.',
  '.orhrrsobbbbbbbbbbo.',
  '.orrssobbbybbbbbybo.',
  '.orsssobbbybbbbbybo.',
  '.ossssobbbbbbbbbbbo.',
  '..ossssobbbbbbbbbo..',
  '...osssoobbbbbbbo...',
  '....oooyyyyyyyyo....',
  '....oryygggggyro....',
  '....orhrrgggyhro....',
  '...orhhrrsggsrhro...',
  '...orhrrrsggsrrro...',
  '..orhrrsssggsssrro..',
  '..orssssssggssssso..',
  '...oooooooooooooo...'
]
const colors={o:'#281e30',b:'#171629',h:'#ff6943',r:'#ed4035',l:'#ffab65',s:'#aa2836',g:'#f4a23a',y:'#fff7b1'}
function hero(x,y,t,facing,walk,scale){
  oval(x,y,9,3,'#112431a0')
  glow(x,y-9,20,'#ffb245',.27)
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y))
  ctx.scale(facing*scale,scale)
  const stride=walk?Math.round(Math.sin(walk*TAU)*2):0
  rect(-6-stride,-6,5,6-Math.max(0,stride),'#231c2c')
  rect(2+stride,-6,5,6+Math.min(0,stride),'#231c2c')
  rect(-5-stride,-3,3,1,'#86513d')
  rect(3+stride,-3,3,1,'#86513d')
  ctx.translate(0,walk?-Math.abs(stride):Math.round(Math.sin(t*2.4)*.72))
  for(let i=0;i<11;i++){
    const k=-10+Math.sin(t*4-i*.62)*(i/8)-i/5
    rect(-i-5,k,1,3,i%4===3?'#f59636':'#ffbf46')
    rect(-i-5,k,1,1,'#ffe575')
  }
  for(let j=0;j<hood.length;j++){
    for(let i=0;i<hood[j].length;i++){
      const color=colors[hood[j][i]]
      if(color)rect(i-10,j-26,1,1,color)
    }
  }
  ctx.restore()
}
function floatingNote(x,y,t){
  const v=mod(t,2.8)
  ctx.globalAlpha=Math.sin(Math.PI*v/2.8)
  x+=Math.sin(v*3)*2;y-=v*8
  glow(x,y,6,'#ffd554',.38)
  rect(x,y-6,1,6,'#fff19e')
  rect(x-2,y-1,3,2,'#ffd265')
  rect(x+1,y-5,2,2,'#fff19e')
  ctx.globalAlpha=1
}
export class Grove {
  constructor(canvas){
    this.canvas=canvas
    this.target=canvas.getContext('2d',{alpha:false})
    this.w=0; this.h=0
    this.hover=null
    this.dest=null
    this.labels=false
    this.facing=1
    this.island=buffer(500,362)
    ctx=this.island
    ctx.translate(250,180)
    island()
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  resize(){
    const {clientWidth:w,clientHeight:h}=this.canvas
    if(!w || !h) return false
    if(w===this.w&&h===this.h)return true
    this.w=w; this.h=h
    const dpr=Math.min(2,window.devicePixelRatio||1)
    this.canvas.width=Math.round(w*dpr)
    this.canvas.height=Math.round(h*dpr)
    this.target.imageSmoothingEnabled=false
    this.scale=Math.min(w/485,(h-(h<350?27:38))/333)
    const W=Math.ceil(w/this.scale),H=Math.ceil(h/this.scale)
    this.cx=Math.round(W/2); this.cy=Math.round((H-30/this.scale)/2+8)
    this.back=buffer(W,H)
    this.frame=buffer(W,H)
    ctx=this.back
    backdrop(W,H)
    ctx.translate(this.cx,this.cy)
    for(const d of [[-214,50,14],[221,-45,11],[-181,-77,9],[214,62,9],[-146,99,11],[150,114,15],[-219,-36,7],[177,-85,18]]){
      moteIsland(...d)
    }
    ctx.drawImage(this.island.canvas,-250,-180)
    ctx=this.frame
    ctx.translate(this.cx,this.cy)
    this.particles=Array.from({length:135},()=>[int(-W/2,W/2),int(-H/2,H/2),rand()*TAU,rand()])
    return true
  }
  locate(event){
    const box=this.canvas.getBoundingClientRect()
    const x=(event.clientX-box.left)*this.frame.canvas.width/box.width-this.cx
    const y=(event.clientY-box.top)*this.frame.canvas.height/box.height-this.cy
    const pos={u:Math.round(x/40+y/20),v:Math.round(y/20-x/40)}
    return valid(pos)?pos:null
  }
  render(state,t){
    if(!this.resize())return
    ctx=this.frame
    const {pos,walk,path,time}=state
    if(this.reduced)t=0
    const [x,y]=point(pos)
    ctx.drawImage(this.back.canvas,-this.cx,-this.cy)
    for(const f of falls)cascade(...f,t)
    for(let i=0;i<this.particles.length;i++){
      const [u,v,ph,k]=this.particles[i]
      if(Math.abs(u)+Math.abs(v*2)<173 && k<.9)continue
      const a=u+4*Math.cos(t*.45+ph),b=v+5*Math.sin(t*.47+ph)
      const bness=Math.sin(t*(k+1)+ph)
      if(bness<-.35)continue
      ctx.globalAlpha=(.35+bness)*.72
      glow(a,b,k*6+2,k>.46?'#ffcf4a':'#58ffde',.4)
      const col=k>.46?'#ffe47c':'#86fff4'
      if(k>.91 && bness>.35)star(a,b,1,col)
      else rect(a,b,1,1,col)
      ctx.globalAlpha=1
    }
    if(this.hover||this.dest){
      for(const p of [this.hover,this.dest]){
        if(!p)continue
        const [a,b]=point(p)
        diamond(a,b,20,'#9effdc4c')
        outline(a,b,20,'#bfffecc9')
      }
    }
    // Trace the last few steps, oldest to newest.
    for(let i=0;i<path.length;i++){
      const [a,b]=point(path[i])
      const [c,d]=i<path.length-1?point(path[i+1]):[x,y]
      const alpha=Math.min(1,(i+1)/path.length)*Math.max(.07,1-(time-path[i].t)/15)
      if(i===path.length-1 && !walk)continue
      ctx.globalAlpha=alpha
      diamond(a,b,18,'#fabe483b')
      outline(a,b,18,'#f7c74f90')
      line(a,b,c,d,'#ffc146',2)
      line(a,b,c,d,'#fff398')
      glow(a,b,10,'#ffb138',.46)
      diamond(a,b,4,'#ffcf50')
      diamond(a,b,2,'#ffffcf')
      ctx.globalAlpha=1
    }
    const pulse=.5+.5*Math.sin(t*3)
    diamond(x,y,20,'#cd8b34')
    diamond(x,y,18,'#f3b649')
    outline(x,y,20,'#ffef92',1)
    outline(x,y,16,'#ffd96d')
    glow(x,y,29+pulse*3,'#ffb229',.42)
    // Small lights mark the actual tile centres on the trail.
    for(let i=1;i<path.length-1;i++){
      const [a,b]=point(path[i])
      const strength=Math.min(1,(i+1)/path.length)*Math.max(0,1-(time-path[i].t)/12)
      if(Math.hypot(x-a,y-b)<12)continue
      ctx.globalAlpha=strength
      oval(a,b,3,2,'#a56422')
      oval(a,b,2,2,'#ffcc47')
      oval(a,b,1,1,'#ffffca')
      ctx.globalAlpha=1
    }
    if(walk){
      const [a]=point(walk.from),[b]=point(walk.to)
      if(a!==b)this.facing=Math.sign(b-a)
    }
    hero(x,y,t,this.facing,walk?.phase||0,this.scale<1.2?1.15:1)
    floatingNote(x+14,y-13,t)
    floatingNote(x-16,y-19,t+1.3)
    // Render text at display resolution over the low-resolution art.
    const screen=this.target
    const W=screen.canvas.width,H=screen.canvas.height
    screen.drawImage(ctx.canvas,0,0,W,H)
    const s=W/ctx.canvas.width
    const px=Math.round((this.cx+x)*s), py=Math.round((this.cy+y-42)*s)
    if(this.labels){
      const fontSize=Math.max(s*7.6,Math.min(11*W/this.w,s*13))
      screen.save()
      screen.font='bold '+fontSize+'px ui-monospace, monospace'
      screen.textAlign='center'
      screen.textBaseline='middle'
      screen.lineWidth=Math.max(1.5,1.1*s)
      screen.lineJoin='round'
      screen.strokeStyle='#122d3aaf'
      screen.fillStyle='#d6ffef'
      for(const p of grid){
        const [a,b]=point(p)
        const X=(this.cx+a)*s,Y=(this.cy+b-1)*s
        if(Math.abs(x-a)<15 && b<y+4&&b>y-32)continue
        screen.strokeText(names[pitch(p)],X,Y)
        screen.fillText(names[pitch(p)],X,Y)
      }
      screen.restore()
    }
    const size=Math.max(s*9,Math.min(s*14,13*W/this.w))
    const text=names[pitch(state.tile)]
    screen.font='bold '+size+'px ui-monospace, monospace'
    const width=(text.length>1?2.25:1.7)*size,height=size*1.55
    screen.fillStyle='#14202c'
    screen.strokeStyle='#ffdc7a'
    screen.lineWidth=Math.max(1.4,s*.9)
    screen.beginPath()
    screen.roundRect(px-width/2,py-height/2,width,height,size*.28)
    screen.fill()
    screen.stroke()
    screen.fillStyle='#ffdc7a'
    screen.beginPath()
    screen.moveTo(px-size*.26,py+height/2)
    screen.lineTo(px+size*.26,py+height/2)
    screen.lineTo(px,py+height/2+size*.3)
    screen.fill()
    screen.textAlign='center';screen.textBaseline='middle'
    screen.fillText(text,px,py+size*.05)
  }
}
