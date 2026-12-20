import {Grove} from './art.js'
import {Torus} from './torus.js'
import {Instrument,Score,mappings,names,same,neighbor,origin,motions} from '../engine/index.js'
import {route,valid,Wanderer} from './world.js'
import {torusState} from './torus-state.js'

const $=s=>document.querySelector(s)
const icon=(id,name)=>$(id+' use').setAttribute('href','#'+name)
const toggle=(id,attr)=>{const b=$(id),on=b.getAttribute(attr)!=='true';b.setAttribute(attr,on);return on}
function logo(){
  const font={
    T:[31,31,4,4,4,4,4],o:[0,0,14,27,27,27,14],n:[0,0,30,27,27,27,27],
    e:[0,0,14,27,31,24,15],t:[0,12,31,12,12,12,7],z:[0,0,31,3,6,12,31],
    G:[15,24,24,27,27,27,15],r:[0,0,23,27,24,24,24],v:[0,0,27,27,27,14,4]
  }
  const mark=$('#wordmark')
  let x=0,word=''
  for(const char of 'Tonnetz Grove'){
    if(char===' '){x+=4;continue}
    font[char].forEach((bits,y)=>{
      for(let i=0;i<5;i++) if(bits&(16>>i))word+='M'+(x+i)+' '+y+'h1v1h-1Z'
    })
    x+=6
  }
  mark.setAttribute('viewBox','0 0 '+(x-1)+' 7')
  mark.innerHTML='<path d="'+word+'"/>'
}
logo()
const grove=new Grove($('#scene'))
const torus=new Torus($('#ring'))
const sound=new Instrument()
let score,demo,mode,playing,tile,walk,path,buffer,held,pace=1,nextWalk,time,started
let mapping=mappings.compass
let lastVolume=75
function init(){
  score=new Score(sound,mapping)
  score.setDelay(delay.valueAsNumber)
  score.setTempo(+$('#tempo').value)
  demo=new Wanderer()
  mode='demo';playing=false;tile=origin;walk=null
  // Opening tableau. The score starts on G, the end of the trail.
  path=[[-3,3],[-3,2],[-2,1],[-2,0],[-1,0],[0,0]].map(([u,v],i)=>({u,v,t:(i-5)*.61}))
  buffer=[];held=new Map();time=0;nextWalk=2.9
  grove.dest=null
  grove.facing=1
  started=false
  transport()
}
function transport(){
  $('#start span').textContent=mode==='demo'&&playing?'Pause demo':mode==='demo'&&time>0?'Resume':'Play demo'
  icon('#start',mode==='demo'&&playing?'pause':'play')
  $('#hold').hidden=mode!=='manual'
  $('#hold').ariaLabel=playing?'Pause free play':'Resume free play'
  $('#hold').title=$('#hold').ariaLabel
  icon('#hold',playing?'pause':'play')
}
let messageTimer
function notice(msg){
  clearTimeout(messageTimer)
  $('#message').textContent=msg;$('#message').hidden=false
  messageTimer=setTimeout(()=>$('#message').hidden=true,3500)
}
function play(){
  if(playing)return
  try{
    const ready=sound.open()
    ready.catch(()=>{
      playing=false
      transport()
      notice('Tap Play to enable sound.')
    })
    if(!started){
      score.begin()
      started=true
    }else score.start=sound.context.currentTime-time
    playing=true
  }catch(error){
    console.error(error)
    notice('Audio unavailable. Try a browser with Web Audio.')
  }
  transport()
}
function pause(){
  if(!playing)return
  update()
  playing=false
  held.clear()
  sound.pause()
  transport()
}
function restart(){
  const on=playing
  score.stop()
  sound.clear()
  init()
  if(on)play()
}
function runDemo(){
  if(mode==='demo'&&playing){pause();return}
  if(mode==='manual'){
    held.clear();buffer=[];grove.dest=null
    demo=new Wanderer()
    mode='demo'
    nextWalk=time+.55
  }
  play()
  transport()
}
function takeOver(){
  if(mode!=='manual'){
    mode='manual'
    buffer=[]
  }
  play()
  transport()
}
function goTo(p){
  if(!p)return
  takeOver()
  held.clear()
  buffer=route(walk?.to||tile,p)
  grove.dest=buffer.length?p:null
}
function startWalk(p,travel,gap){
  score.depart(time)
  walk={from:tile,to:p,start:time,duration:travel,phase:0}
  nextWalk=time+travel+gap
}
function update(){
  if(!playing||sound.context.state!=='running')return
  time=Math.max(0,sound.context.currentTime-score.start)
  if(walk){
    walk.phase=Math.min(1,(time-walk.start)/walk.duration)
    if(walk.phase===1){
      tile=walk.to;walk=null
      if(grove.dest && same(tile,grove.dest))grove.dest=null
      path.push({...tile,t:time})
      if(path.length>7)path.shift()
      score.arrive(tile,time)
    }
  }
  if(!walk){
    if(mode==='demo'&&time>=nextWalk){
      const {p,travel,gap}=demo.next(tile)
      startWalk(p,travel/pace,gap/pace)
    }else if(mode==='manual'){
      if(buffer.length)startWalk(buffer.shift(),.295,0)
      else if(held.size){
        const p=neighbor(tile,Array.from(held.values()).at(-1))
        if(valid(p))startWalk(p,.305,0)
      }
    }
  }
  score.advance(time)
}
function state(){
  const f=walk?walk.phase*walk.phase*(3-2*walk.phase):0
  const pos=walk?{u:tile.u+(walk.to.u-tile.u)*f,v:tile.v+(walk.to.v-tile.v)*f}:tile
  return {pos,tile,walk,path,time,harmony:score.harmony,events:score.events}
}

const wave=$('#waves'),pen=wave.getContext('2d')
let waveW=0,waveH=0,frame=0
let signal=new Float32Array(1024),levels=[],lastSample=0
function waveform(){
  const dpr=Math.min(devicePixelRatio,2)
  const w=wave.clientWidth,h=wave.clientHeight
  if(!w)return
  if(waveW!==w||waveH!==h){
    waveW=w;waveH=h
    wave.width=Math.floor(w*dpr);wave.height=Math.floor(h*dpr)
    pen.setTransform(dpr,0,0,dpr,0,0)
  }
  const n=Math.floor(w/5)
  if(time===0){levels=[];lastSample=0}
  if(playing && time>lastSample+.071){
    sound.analyser.getFloatTimeDomainData(signal)
    let sum=0
    for(const v of signal)sum+=v*v
    levels.unshift(Math.min(.98,.024+Math.sqrt(sum/signal.length)*5.6))
    if(levels.length>560)levels.pop()
    lastSample=time
  }
  pen.clearRect(0,0,w,h)
  for(let i=0;i<n;i++){
    const amp=levels[i]??(.09+(.5+.36*Math.sin(i*.24)+.15*Math.cos(i*.108))*(.25+.5*Math.pow(Math.sin(i*1.31+4),2)))
    const height=Math.max(3,h*amp)
    pen.fillStyle=i<levels.length?'#63c6ae':'#344859'
    pen.beginPath()
    pen.roundRect(i*5,(h-height)/2,2.6,height,1.45)
    pen.fill()
  }
}
function clock(s){
  return [Math.floor(s/60),Math.floor(s%60)].map(v=>String(v).padStart(2,'0')).join(':')
}
function bindPart(id){
  const title=$(id+' strong'),notes=document.querySelectorAll(id+' i')
  return (triad,part)=>{
    if(title.textContent!==triad.label)title.textContent=triad.label
    notes.forEach((el,i)=>{
      const pc=triad.notes[i]
      if(el.textContent!==names[pc])el.textContent=names[pc]
      const recent=score.events.some(e=>e.part===part&&e.pc===pc&&time>=e.t&&time-e.t<(part==='arps'?.44:.64))
      el.classList.toggle('hit',recent)
    })
  }
}
const fillChord=bindPart('#chord'),fillArp=bindPart('#arp')
const arpTitle=$('#arp strong')
function statuses(){
  const h=score.harmony
  fillChord(h.chord,'chords')
  fillArp(h.arp,'arps')
  const latest=score.events.findLast(e=>e.part==='arps' && e.t<=time)
  const extra=latest?.extension && latest.root===h.arp.root && time-latest.t<.58
    ? names[latest.pc]+' · '+latest.extension : ''
  if(arpTitle.dataset.extra!==extra)arpTitle.dataset.extra=extra
  const m=$('#motion strong')
  if(m.textContent!==h.motion){
    m.textContent=h.motion
    $('#motion').title=motions[h.motion]
  }
  const steps=score.walk?.steps??score.lastWalk?.steps
  const direction=score.walk?null:score.move?.direction
  const summary=steps ? steps+(steps===1?' step':' steps')+(direction?' → '+(score.move.path.length-1)+' '+direction:'') : ''
  if($('#translation').textContent!==summary)$('#translation').textContent=summary
  const stamp=clock(time)
  if($('time').textContent!==stamp)$('time').textContent=stamp
}
function render(ms){
  requestAnimationFrame(render)
  const moving=walk || (!mapping.follow && score.move && !score.move.preview && time-score.move.at<.5)
  if(ms-frame<(moving&&playing?15:31))return
  frame=ms
  update()
  const current=state()
  grove.render(current,ms/1000)
  if(!main.classList.contains('solo'))torus.render(torusState(current,score),ms/1000)
  statuses()
  waveform()
}
$('#start').onclick=runDemo
$('#hold').onclick=()=>playing?pause():play()
$('#reset').onclick=restart
const main=$('main')
function zoom(on){
  main.classList.toggle('zoom',on)
  icon('#expand',on?'small':'large')
  $('#expand').title=on?'Restore split view':'Enlarge torus'
  $('#expand').ariaLabel=$('#expand').title
}
$('#expand').onclick=()=>zoom(!main.classList.contains('zoom'))
$('#toggleTorus').onclick=()=>{
  zoom(false)
  main.classList.toggle('solo',!toggle('#toggleTorus','aria-checked'))
}
const mappingButton=$('#mapping')
function mapMenu(open){
  $('#mapMenu').hidden=!open
  mappingButton.setAttribute('aria-expanded',open)
  if(open)mixer(false)
}
function showMapping(){
  $('#mapName').textContent=mapping.label
  $('#steps').closest('label').hidden=!mapping.footsteps
  $('#goldLabel').textContent=mapping.follow?'Player':'Tonnetz note'
  for(const item of $('#mapChoices').children){
    item.setAttribute('aria-pressed',mappings[item.dataset.mode]===mapping)
  }
}
for(const [id,choice] of Object.entries(mappings)){
  const item=document.createElement('button')
  item.dataset.mode=id
  item.innerHTML='<strong></strong><svg aria-hidden="true"><use href="#check"/></svg><span></span>'
  item.querySelector('strong').textContent=choice.label
  item.querySelector('span').textContent=choice.detail
  item.onclick=()=>{
    update()
    mapping=choice
    score.setMapping(mapping,time)
    showMapping()
    mapMenu(false)
    mappingButton.focus({preventScroll:true})
  }
  $('#mapChoices').append(item)
}
showMapping()
mappingButton.onclick=()=>mapMenu($('#mapMenu').hidden)
window.addEventListener('focusin',e=>{
  if(!e.target.closest('.mapper'))mapMenu(false)
})
$('#labels').onclick=()=>grove.labels=toggle('#labels','aria-pressed')
$('#screen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{notice('Full screen is unavailable in this browser.')}
}
if(!document.fullscreenEnabled)$('#screen').hidden=true
document.addEventListener('fullscreenchange',()=>{
  const on=!!document.fullscreenElement
  icon('#screen',on?'inward':'full')
  $('#screen').title=on?'Exit full screen':'Enter full screen'
  $('#screen').ariaLabel=$('#screen').title
})
// Audio controls work before the first gesture as well as during playback.
function setVolume(value){
  if(value>0)lastVolume=value
  sound.level('volume',value/100,playing)
  $('#sound').ariaLabel=value?'Mute':'Unmute'
  $('#sound').title=$('#sound').ariaLabel+' (M)'
  icon('#sound',value?'volume':'muted')
  for(const id of ['#volumeLevel','#mobileLevel']){
    $(id).value=value
    paint($(id))
  }
}
function paint(el){
  el.style.setProperty('--value',((+el.value-el.min)/(el.max-el.min)*100)+'%')
}
function configure(el){
  const value=+el.value
  paint(el)
  const readout=el.closest('#drumMixer')?.querySelector('output')
  if(readout)readout.textContent=value+'%'
  if(el.id==='tempo'){
    $('#tempoValue').textContent=value+' BPM'
    el.setAttribute('aria-valuetext',value+' beats per minute')
    if(score)score.setTempo(value,time)
  }else if(el.id==='pace')pace=value/100
  else if(el.id.endsWith('Level'))setVolume(value)
  else sound.level(el.id,value/100,playing)
}
const delay=$('#delay')
function changeDelay(){
  const seconds=delay.valueAsNumber
  if(score)score.setDelay(seconds)
  paint(delay)
  $('#delayValue').textContent=seconds.toFixed(2)+' s'
  delay.setAttribute('aria-valuetext',seconds.toFixed(2)+' seconds')
  $('#delayDown').disabled=seconds===+delay.min
  $('#delayUp').disabled=seconds===+delay.max
}
delay.oninput=changeDelay
$('#delayDown').onclick=()=>{delay.stepDown();changeDelay()}
$('#delayUp').onclick=()=>{delay.stepUp();changeDelay()}
$('#delayReset').onclick=()=>{delay.value=delay.defaultValue;changeDelay()}
changeDelay()
const controls=[...document.querySelectorAll('input:not(#delay)')]
for(const el of controls){el.oninput=()=>configure(el);configure(el)}
$('#defaults').onclick=()=>{
  for(const el of controls){el.value=el.defaultValue;configure(el)}
}
const mixNames={
  chords:'Chords',arps:'Arpeggios',bass:'Bass',drums:'Drums',
  kick:'Kick',snare:'Snare',ghost:'Ghost snare',hat:'Closed hi-hat',
  open:'Open hi-hat',metal:'Metal hit',steps:'Footsteps'
}
function mixSettings(){
  const lines=['Tonnetz Grove mixer settings','Master volume: '+$('#volumeLevel').value+'%']
  for(const [id,name] of Object.entries(mixNames))lines.push(name+': '+$('#'+id).value+'%')
  lines.push('Tempo: '+$('#tempo').value+' BPM','Demo pace: '+$('#pace').value+'%',
    'Mode: '+mapping.label,'Reaction delay: '+delay.valueAsNumber.toFixed(2)+' s')
  return lines.join('\n')
}
$('#shareMix').onclick=async()=>{
  const message=mixSettings()
  const field=$('#mixText')
  field.value=message
  $('#shareResult').hidden=false
  try{
    await navigator.clipboard.writeText(message)
    $('#shareStatus').textContent='Copied! Paste these settings into the chat.'
  }catch{
    $('#shareStatus').textContent='Select and copy the settings below.'
    field.focus()
    field.select()
  }
  $('#shareResult').scrollIntoView({block:'nearest'})
}
$('#sound').onclick=()=>setVolume(+$('#volumeLevel').value?0:lastVolume)
function mixer(on){
  $('#levels').hidden=!on
  $('#mix').setAttribute('aria-expanded',on)
}
$('#mix').onclick=()=>mixer($('#levels').hidden)
$('#mixClose').onclick=()=>mixer(false)
window.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#mix,#levels'))mixer(false)
  if(!e.target.closest('.mapper'))mapMenu(false)
})
const dialog=$('#dialog')
for(const [name,description] of Object.entries(motions)){
  const row=document.createElement('strong')
  row.textContent=name
  const detail=document.createElement('span')
  detail.textContent=description
  $('#families').append(row,detail)
}
function guide(moves){
  mixer(false)
  $('#how').hidden=moves
  $('#moves').hidden=!moves
  $('#helpTitle').textContent=moves?'Chord movements':'How to play'
  if(moves){
    for(const name of document.querySelectorAll('#families strong')){
      name.toggleAttribute('aria-current',name.textContent===score.harmony.motion)
    }
  }
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
$('#guide').onclick=()=>guide(false)
$('#motion').onclick=$('#toMoves').onclick=()=>guide(true)
$('#closeHelp').onclick=()=>dialog.close()
dialog.addEventListener('click',e=>{
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
})
const scene=$('#scene')
scene.addEventListener('pointermove',e=>{
  if(e.pointerType!=='touch')grove.hover=grove.locate(e)
  scene.style.cursor=grove.hover?'pointer':'default'
  if(e.buttons===1 && e.isPrimary && grove.hover)goTo(grove.hover)
})
scene.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  const p=grove.locate(e)
  if(p){
    scene.setPointerCapture(e.pointerId)
    goTo(p)
  }
})
scene.addEventListener('pointerleave',()=>grove.hover=null)
const directions={q:3,e:0,w:4,s:1,a:2,d:5,arrowup:4,arrowdown:1,arrowleft:2,arrowright:5}
window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase()
  if(dialog.open||e.metaKey||e.ctrlKey||e.altKey)return
  if(key==='escape'){
    if(!$('#mapMenu').hidden){mapMenu(false);mappingButton.focus();return}
    mixer(false);zoom(false);return
  }
  if(e.target.matches('input')&&key.startsWith('arrow'))return
  if(key===' ' && e.target.matches('button:focus-visible')) return
  if(key===' '||key in directions)e.preventDefault()
  if(e.repeat)return
  if(key in directions){
    const dir=directions[key]
    takeOver()
    held.set(key,dir)
    if(grove.dest){buffer=[];grove.dest=null}
    const p=neighbor(buffer.at(-1)||walk?.to||tile,dir)
    if(valid(p)&&buffer.length<3)buffer.push(p)
  }
  if(key===' ')playing?pause():play()
  if(key==='r')restart()
  if(key==='m')$('#sound').click()
  if(key==='n')$('#labels').click()
})
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()))
window.addEventListener('blur',()=>held.clear())
init()
setInterval(update,25)
requestAnimationFrame(render)
