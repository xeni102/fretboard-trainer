'use strict';
const APP_VERSION = '1.8.0';
const $ = id => document.getElementById(id);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const mod = n => ((n % 12) + 12) % 12;
const range = n => Array.from({length:n}, (_,i) => i);
const pick = list => list[Math.floor(Math.random()*list.length)];
function shuffled(list) {
  const out = [...list];
  for (let i=out.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}

// String index 0 = low E (6), 5 = high E (1). Pitches are absolute MIDI numbers.
const OPEN = [40,45,50,55,59,64], LAST=21;
const NOTES = 'C Db D Eb E F F# G Ab A Bb B'.split(' ');
const LETTERS = 'CDEFGAB';
const DIATONIC_OFFSET = [0,1,1,2,2,3,4,4,5,5,6,6,7];
const DEG = ['R','b2','2','b3','3','4','b5','5','#5/b6','6','b7','7','8'];
const INTERVALS = ['Прима','Малая секунда','Большая секунда','Малая терция','Большая терция',
  'Кварта','Тритон','Квинта','Малая секста','Большая секста','Малая септима','Большая септима','Октава'];
const TOPICS = {notes:'Ноты на грифе',interval:'Интервалы',basic:'Базовые аккорды',triad:'Трезвучия',caged:'CAGED',shell:'Shell-аккорды',scale:'Гаммы и боксы',tones:'Аккорд внутри бокса',
  drop2:'Септаккорды Drop 2',extension:'Надстройки',spread:'Широкие трезвучия',diatonic:'Диатоника',voice:'Голосоведение'};
const PITCH_NAMES={
  sharp:'C C# D D# E F F# G G# A A# B'.split(' '),
  flat:'C Db D Eb E F Gb G Ab A Bb B'.split(' ')
};
let spelling='sharp';
function noteNames(){
  return PITCH_NAMES[spelling];
}
const INVS = ['Основной вид','1-е обращение','2-е обращение','3-е обращение'];
const TRIADS = {'Мажор':[0,4,7],'Минор':[0,3,7],'Уменьшённое':[0,3,6]};
const SHELLS = {Maj7:[0,4,11],Min7:[0,3,10],Dom7:[0,4,10]};
const SEVENTHS = {Maj7:[0,4,7,11],m7:[0,3,7,10],'7':[0,4,7,10],m7b5:[0,3,6,10]};
const NINTHS = {add9:[0,4,7,14],'m(add9)':[0,3,7,14],maj9:[0,4,11,14],m9:[0,3,10,14]};
const EXTENSIONS = {sus2:[0,2,7],sus4:[0,5,7],...NINTHS};
const ROMAN = ['Imaj7','ii7','iii7','IVmaj7','V7','vi7','viim7b5'];
const MAJOR_QUALITIES = ['Maj7','m7','m7','Maj7','7','m7','m7b5'];
const DROP_GROUPS = ['1–2–3–4','2–3–4–5'], SPREAD_GROUPS = ['5–4–2','4–3–1'];
const SCALES = {
  'Мин. пентатоника':[0,3,5,7,10], 'Маж. пентатоника':[0,2,4,7,9],
  'Натуральный мажор':[0,2,4,5,7,9,11], 'Натуральный минор':[0,2,3,5,7,8,10]
};
// Movable CAGED fingerings, measured from the nut of the open form.
const FORMS = {
  C:[[null,3,2,0,1,0],[null,3,1,0,1,null]],
  A:[[null,0,2,2,2,0],[null,0,2,2,1,0]],
  G:[[3,2,0,0,0,3],[3,1,0,0,3,3]],
  E:[[0,2,2,1,0,0],[0,2,2,0,0,0]],
  D:[[null,null,0,2,3,2],[null,null,0,2,3,1]]
};
const point=(s,f)=>({s,f,m:OPEN[s]+f});
const key=p=>p.s*100+p.f;
const library=Object.fromEntries(Object.keys(TOPICS).map(t=>[t,[]]));
function add(topic,kind,variant,points,root,extra={}) {
  const frets=points.map(p=>p.f), lo=Math.min(...frets), hi=Math.max(...frets);
  if(lo<0 || hi>LAST) return;
  const id=[topic,kind,variant,...points.map(key)].join(':');
  library[topic].push({id,topic,kind,variant,points,root,lo,hi,...extra});
}
function makeIntervals(){
  for(let s=0;s<6;s++) for(let f=0;f<=LAST;f++){
    const a=point(s,f);
    for(let gap=0;gap<=2 && s+gap<6;gap++) for(let d=0;d<=12;d++){
      const b=point(s+gap,a.m+d-OPEN[s+gap]);
      if(Math.abs(f-b.f)>5 || key(a)===key(b)) continue;
      add('interval',INTERVALS[d],['Одна струна','Соседние','Через струну'][gap],[a,b],mod(a.m),{gap,d});
    }
  }
}
function makeTriads(){
  for(const [kind,steps] of Object.entries(TRIADS)) for(let inv=0;inv<3;inv++){
    for(let s=0;s<4;s++) for(let f=0;f<=LAST;f++){
      const base=OPEN[s]+f-steps[inv];
      const points=range(3).map(i=>{
        const n=i+inv, pitch=base+steps[n%3]+12*Math.floor(n/3);
        return point(s+i,pitch-OPEN[s+i]);
      });
      add('triad',kind,INVS[inv],points,mod(base),{inv});
    }
  }
}
function makeCaged(){
  for(const [name,shapes] of Object.entries(FORMS)) shapes.forEach((pattern,minor)=>{
    for(let shift=0;shift<=LAST;shift++){
      const points=pattern.flatMap((f,s)=>f===null?[]:[point(s,f+shift)]);
      add('caged',minor?'Минор':'Мажор','Форма '+name,points,mod(NOTES.indexOf(name)+shift));
    }
  });
}
function makeShells(){
  for(const [kind,[,third,seventh]] of Object.entries(SHELLS)){
    for(const s of [0,1]) for(let f=0;f<=LAST;f++){
      const a=point(s,f);
      // 6th string: R x 7 3. 5th string: R 3 7.
      const upper=s===0?[[2,seventh],[3,third+12]]:[[2,third],[3,seventh]];
      add('shell',kind,'От '+(6-s)+'-й струны',[a,...upper.map(([i,d])=>point(i,a.m+d-OPEN[i]))],mod(a.m));
    }
  }
}
function makeScales(){
  for(const [kind,steps] of Object.entries(SCALES)){
    const pent=steps.length===5, count=pent?2:3;
    for(let pos=0;pos<steps.length;pos++) for(let f=0;f<=LAST;f++){
      const base=OPEN[0]+f-steps[pos];
      const points=range(count*6).map(i=>{
        const n=i+pos,s=Math.floor(i/count);
        return point(s,base+steps[n%steps.length]+12*Math.floor(n/steps.length)-OPEN[s]);
      });
      const variant=pent?`Бокс ${pos+1} · ${'EDCAG'[pos]}`:`Позиция ${pos+1}`;
      add('scale',kind,variant,points,mod(base),{pos});
    }
  }
}
// One digit per string, low E to high E. Muted strings never become playable points.
const OPEN_CHORDS={
  C:'x32010',A:'x02220',G:'320003',E:'022100',D:'xx0232',
  Am:'x02210',Em:'022000',Dm:'xx0231',E7:'020100',A7:'x02020',
  D7:'xx0212',G7:'320001',C7:'x32310',B7:'x21202'
};
const QUALITIES={'':'Мажор',m:'Минор','7':'Доминантсептаккорд',m7:'Минорный септаккорд',maj7:'Большой мажорный септаккорд'};
const BARRE={
  E:{'':'022100',m:'022000','7':'020100',m7:'020000',maj7:'021100'},
  A:{'':'x02220',m:'x02210','7':'x02020',m7:'x02010',maj7:'x02120'}
};
function makeBasicChords(){
  function addChord(pattern,suffix,shape,shift){
    const points=Array.from(pattern).flatMap((digit,s)=>digit==='x'?[]:[point(s,Number(digit)+shift)]);
    const root=mod(points[0].m);
    const variant=shape?`Баррэ · форма ${shape}`:'Открытый';
    add('basic',QUALITIES[suffix],variant,points,root,{shape,name:NOTES[root]+suffix});
  }
  for(const [name,pattern] of Object.entries(OPEN_CHORDS))addChord(pattern,name.slice(1),'',0);
  for(const [shape,types] of Object.entries(BARRE)){
    for(const [suffix,pattern] of Object.entries(types)){
      for(let f=1;f<=LAST;f++)addChord(pattern,suffix,shape,f);
    }
  }
}
function fingering(c){
  const strings=Array(6).fill('×');
  for(const p of c.points)strings[p.s]=p.f;
  return strings.join('–');
}
makeIntervals(); makeBasicChords(); makeTriads(); makeCaged(); makeShells(); makeScales();

// Stack diatonic thirds in the parent key. A pentatonic box can omit chord tones.
function makeOverlays(){
  for(const box of library.scale){
    const minor=box.kind.includes('минор')||box.kind.startsWith('Мин.');
    const steps=SCALES[minor?'Натуральный минор':'Натуральный мажор'];
    const chords=[];
    for(const size of [3,4])for(let i=0;i<7;i++){
      const root=mod(box.root+steps[i]);
      const formula=range(size).map(j=>mod(steps[(i+2*j)%7]-steps[i]));
      const suffix=formula[2]===6?(size===3?'dim':'m7b5')
        :formula[1]===3?(size===3?'m':'m7'):size===3?'':formula[3]===11?'maj7':'7';
      const name=spell(box,steps[i])+suffix;
      const points=box.points.filter(p=>formula.includes(mod(p.m-root)));
      if(!points.length)continue;
      chords.push(name);
      library.tones.push({...box,topic:'tones',id:'tones:'+box.id+':'+name,
        box,scaleRoot:box.root,boxId:box.id,root,name,points,formula,chords});
    }
  }
}
makeOverlays();

function makeHarmony(){
  // Indices in a cyclic stack of thirds, counted from the desired bass.
  // Drop 2 lowers the penultimate voice of the close chord by an octave.
  function inversions(topic,types,groups,order){
    for(const [kind,steps] of Object.entries(types)){
      const n=steps.length;
      for(const stringsLabel of groups){
        const strings=stringsLabel.split('–').map(s=>6-Number(s)).sort((a,b)=>a-b);
        for(let inv=0;inv<n;inv++)for(let f=0;f<=LAST;f++){
          const base=OPEN[strings[0]]+f-steps[inv];
          const points=order.map((offset,i)=>{
            const j=inv+offset,s=strings[i];
            return point(s,base+steps[j%n]+12*Math.floor(j/n)-OPEN[s]);
          });
          const frets=points.map(p=>p.f);
          if(Math.max(...frets)-Math.min(...frets)<=4)
            add(topic,kind,INVS[inv],points,mod(base),{inv,stringsLabel});
        }
      }
    }
  }
  inversions('drop2',SEVENTHS,DROP_GROUPS,[0,2,3,5]);
  inversions('spread',{'Мажор':TRIADS.Мажор,'Минор':TRIADS.Минор},SPREAD_GROUPS,[0,2,4]);
  for(const [kind,steps] of Object.entries(EXTENSIONS)){
    for(let s=0;s<=2;s++)for(let f=0;f<=LAST;f++){
      const base=OPEN[s]+f;
      const points=steps.map((d,i)=>point(s+i,base+d-OPEN[s+i]));
      add('extension',kind,'От '+(6-s)+'-й струны',points,mod(base));
    }
  }
  const major=SCALES['Натуральный мажор'];
  for(const shape of library.drop2)major.forEach((offset,index)=>{
    if(shape.kind!==MAJOR_QUALITIES[index])return;
    const scaleRoot=mod(shape.root-offset);
    const rootName=spell({root:scaleRoot},offset);
    library.diatonic.push({...shape,topic:'diatonic',id:ROMAN[index]+':'+shape.id,
      scaleRoot,rootName,index,name:rootName+shape.kind});
  });
}
const positionAt=center=>{
  const lo=Math.min(LAST-6,Math.max(0,center-3));
  return {lo,hi:lo+6};
};
const around=c=>positionAt(Math.round((c.lo+c.hi)/2));
const inside=(c,z)=>c.lo>=z.lo&&c.hi<=z.hi;
const movement=(a,b)=>a.points.reduce((sum,p,i)=>sum+Math.abs(p.f-b.points[i].f),0);
function closestChord(source,index,zone){
  const options=library.diatonic.filter(c=>c.scaleRoot===source.scaleRoot&&c.index===index&&
    c.stringsLabel===source.stringsLabel&&inside(c,zone));
  const nearest=options.sort((a,b)=>movement(source,a)-movement(source,b))[0];
  if(nearest?.points.every((p,i)=>Math.abs(p.f-source.points[i].f)<=3))return nearest;
}
function transition(source,target,zone){
  return {...target,topic:'voice',id:source.id+'>'+target.id,source,zone,
    change:ROMAN[source.index]+' → '+ROMAN[target.index]};
}
function makeVoiceLeading(){
  for(const source of library.diatonic){
    const zone=around(source);
    for(const index of [[5,3],[4],[5],[4],[0,5],[1],[0]][source.index]){
      const target=closestChord(source,index,zone);
      if(target)library.voice.push(transition(source,target,zone));
    }
  }
}
makeHarmony();
makeVoiceLeading();

function notePool(z,groupByPitch=build()||book()){
  const cells=[];
  for(let s=0;s<6;s++)for(let f=z.lo;f<=z.hi;f++){
    if(!z.strings||z.strings.includes(6-s))cells.push(point(s,f));
  }
  const sets=groupByPitch?range(12).map(n=>cells.filter(p=>mod(p.m)===n)).filter(g=>g.length):cells.map(p=>[p]);
  return sets.map(points=>({
    topic:'notes',id:'notes:'+points.map(key).join(':'),root:mod(points[0].m),points,
    kind:mod(points[0].m),lo:groupByPitch?z.lo:points[0].f,
    hi:groupByPitch?z.hi:points[0].f
  }));
}

function degree(c,p){
  if(c.topic==='interval' && key(p)===key(c.points[1])) return c.d;
  return mod(p.m-c.root);
}
function degreeLabel(c,d){
  if(c.topic==='extension'&&NINTHS[c.kind]&&d===2)return '9';
  return d===8&&c.topic==='scale'?'b6':DEG[d];
}
function color(d){
  if(d===0) return 'red';
  if(d===3||d===4) return 'blue';
  if(d===10||d===11) return 'violet';
  return 'green';
}
function note(c,p) {
  if(c.topic==='notes')return noteNames()[mod(p.m)];
  if(c.topic==='tones')return note(c.box,p);
  return spell(c,degree(c,p));
}
function spell(c,d){
  // Derive the letter from the interval so a minor third above D is F,
  // and a major third above F# is A# even though the pitch class equals Bb.
  const start=LETTERS.indexOf((c.rootName??NOTES[c.root])[0]);
  const letter=LETTERS[(start+DIATONIC_OFFSET[d])%7];
  const delta=mod(c.root+d-NOTES.indexOf(letter)+6)-6;
  return letter+(delta<0?'b':'#').repeat(Math.abs(delta));
}
const frets=c=>c.lo===c.hi?`лад ${c.lo}`:`лады ${c.lo}–${c.hi}`;
const group=c=>c.stringsLabel??c.points.map(p=>6-p.s).reverse().join('–');
function description(c){
  const root=NOTES[c.root];
  switch(c.topic){
    case 'drop2':return root+c.kind+' · Drop 2 · '+c.variant;
    case 'spread':return root+(c.kind==='Минор'?'m':'')+' · '+c.variant;
    case 'extension':return (c.source?c.source.name+' → ':'')+root+c.kind;
    case 'diatonic':return ROMAN[c.index]+' в '+NOTES[c.scaleRoot]+' мажоре';
    case 'voice':return c.source.name+' → '+c.name;
    case 'notes':return noteNames()[c.root];
    case 'tones':return `${c.name} · ${description(c.box)}`;
    case 'interval':return `${c.kind} от ${root}`;
    case 'basic':return `${c.name} · ${c.kind}`;
    case 'triad':return `${root} · ${c.kind} · ${c.variant}`;
    case 'caged':return `${root} · ${c.kind} · ${c.variant}`;
    case 'shell':return `${root}${c.kind} · ${c.variant}`;
    case 'scale':return `${root} · ${c.kind} · ${c.variant}`;
  }
}
function focusZone(c){
  const zone=c.zone??(c.topic==='diatonic'?around(c):null);
  if(!zone||run||book())return zone;
  const z=zoneFor();
  return {lo:Math.max(zone.lo,z.lo),hi:Math.min(zone.hi,z.hi)};
}
function locationText(c){
  const position=frets(focusZone(c)??c);
  switch(c.topic){
    case 'voice':return 'Минимальный сдвиг · струны '+group(c)+' · '+position;
    case 'diatonic':return 'Drop 2 · '+c.variant+' · струны '+group(c)+' · '+position;
    case 'drop2':
    case 'spread':return 'Струны '+group(c)+' · '+position;
    case 'extension':return c.variant+' · '+position+(c.source?' · Замени терцию':'');
    case 'notes':return `${frets(c)} · ${zoneFor().strings?'струны '+zoneFor().strings.join(', '):'все струны'}`;
    case 'tones':return description(c.box);
    case 'interval':return `Найдите звук на ${6-c.points[1].s}-й струне`;
    case 'basic':return `${c.variant} · ${frets(c)}`;
    case 'triad':return 'Струны '+group(c);
    case 'scale':return `${c.points.length/6} ноты на струну · ${frets(c)}`;
    default:return frets(c);
  }
}
function hintText(c){
  if(c.topic==='voice')return 'Оставь общие звуки на месте. Минимальная сумма сдвигов по струнам — '+movement(c.source,c)+'.';
  if(c.topic==='notes')return 'Открытые струны от 6-й до 1-й — E, A, D, G, B, E. Каждый лад повышает ноту на полтона.';
  if(c.topic==='interval')return `Расстояние в полутонах — ${c.d}. Отсчёт от ${NOTES[c.root]}.`;
  const formula=[...new Set(c.points.map(p=>degree(c,p)))].sort((a,b)=>a-b);
  if(c.topic==='extension')return 'Ступени '+EXTENSIONS[c.kind].map(d=>d===14?'9':DEG[d]).join(' · ')+'.';
  return `Ступени ${formula.map(d=>DEG[d]).join(' · ')}. Нижний звук — ${DEG[degree(c,c.points[0])]}. Диапазон — ${frets(c)}.`;
}

const paths={
  route:'<circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M8 18h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h9"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v1"/>',
  star:'<path d="m12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1z"/>',
  trophy:'<path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2q0 5 5 5m11-7h4v2q0 5-5 5M12 15v5m-5 1h10"/>',
  heart:'<path fill="currentColor" d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6z"/>',
  timer:'<circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m0 8 3-4m3-2 2-2"/>',
  heat:'<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18m6-18v18"/>',
  filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  quiz:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.6 2.5c-1 .6-1.6 1-1.6 2.5m0 3h.01"/>',
  hand:'<path d="M8 13V5a2 2 0 0 1 4 0v6-2a1.8 1.8 0 0 1 3.6 0v2a1.7 1.7 0 0 1 3.4 0v1a1.6 1.6 0 0 1 3.2.2V15c0 4-2.8 7-7 7h-2c-3 0-4.8-1.3-6-3L3 13a2 2 0 0 1 3-2z"/>',
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  layers:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  down:'<path d="m7 10 5 5 5-5"/>',
  flame:'<path fill="currentColor" stroke="none" d="M12 1c1 6-8 8-8 14a8 8 0 1 0 16 0c0-3-1-6-3-8 0 3-1 4-2 4C16 7 15 4 12 1Z"/><path stroke="none" fill="#ffcd79" d="M12 13c0 3-3 4-3 6a3 3 0 0 0 6 0c0-2-1-4-3-6Z"/>',
  bolt:'<path fill="currentColor" d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
  sound:'<path d="M11 4 6 9H2v6h4l5 5zM15 9a5 5 0 0 1 0 6M18 5a10 10 0 0 1 0 14"/>',
  mute:'<path d="M11 4 6 9H2v6h4l5 5zM16 9l6 6m0-6-6 6"/>',
  settings:'<path d="m10 2-.7 2.6-2.2 1.3-2.7-.6-2 3.4 2 2V13l-2 2 2 3.6 2.7-.6 2.2 1.3.7 2.7h4l.7-2.7 2.2-1.3 2.7.6 2-3.6-2-2v-2.3l2-2-2-3.4-2.7.6-2.2-1.3L14 2z"/><circle cx="12" cy="12" r="3.5"/>',
  wave:'<path d="M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4"/>',
  bulb:'<path d="M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8ZM10 21h4"/>',
  rotate:'<path d="M3 11V7a4 4 0 0 1 4-4h4M8 1l3 2-3 3m13 7v4a4 4 0 0 1-4 4h-4m3 2-3-2 3-3"/><rect x="7" y="5" width="10" height="14" rx="2" transform="rotate(45 12 12)"/>',
  reset:'<path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/>',
  erase:'<path d="m3 14 11-11 7 7-11 11H8l-5-5zM8 9l7 7m-5 5h11"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>'
};
const icon=name=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
$$('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));

const STORE='fretboard-trainer-v1';
let saved={};
try{ saved=JSON.parse(localStorage.getItem(STORE))||{}; }catch{}
const prefs={sound:true,stringOrder:"tab",vertical:false,label:'note',topic:'interval',family:'all',distance:-1,
  zone:{lo:0,hi:LAST,topics:{}},
  questionType:'degree',highlightRoot:true,accidentals:'mix',...saved.prefs};
const stats={streak:0,total:0,correct:0,best:0,review:{},heat:{},records:{},...saved.stats};
function save(){
  try{localStorage.setItem(STORE,JSON.stringify({prefs,stats}));}catch{}
}
let mode='guess', deck=[], card, answers=[], selected=[], locked, hinted=false, checked=false;
let points=0,history=[],bookPoints=[],bookEdited=false;
const book=()=>mode==='book', build=()=>mode==='build', identify=()=>mode==='identify';
let buildLabel='none',target,questionType,mixStart;
let sprint=null;
const contains=(list,p)=>list.some(q=>key(p)===key(q));
function togglePoint(list,p){
  const i=list.findIndex(q=>key(q)===key(p));
  if(i<0)list.push(p);else list.splice(i,1);
}

// Campaign tasks use their own fixed zones, independent of the free trainer.
const STRING_GROUPS=['1–2–3','2–3–4','3–4–5','4–5–6'];
const CHAPTERS=[
  'Открытая позиция · 0–4 лады','Геометрия интервалов','Весь гриф и баррэ',
  'Трезвучия и обращения','Система CAGED и пентатоника','Shell Chords и импровизация',
  'Полные септаккорды и Drop 2','Конструктор красок · Sus и Add9',
  'Широкие трезвучия для арпеджио','Диатоника и голосоведение'
];
const lesson=(chapter,title,detail,tasks,exam=false)=>({chapter,title,detail,tasks,exam,size:exam?15:10});
const task=(topic,mode,lo,hi,accept=()=>true)=>({topic,mode,lo,hi,accept});
const notesTask=(lo,hi,strings)=>({...task('notes','guess',lo,hi),strings});
const bass=[6,5], treble=[1,2,3,4];
const stringTasks=(lo,hi,strings=[...bass,...treble])=>strings.map(s=>notesTask(lo,hi,[s]));
const openNames=['C','A','G','E','D','Am','Em','Dm'];
const barreTypes=['','m','7','m7'];
const openTask=(mode,name)=>task('basic',mode,0,4,c=>!c.shape&&(name?c.name===name:openNames.includes(c.name)));
const intervalTask=(d,mode,accept)=>task('interval',mode,0,12,c=>c.d===d&&accept(c));
const triadTasks=groups=>groups.flatMap(g=>range(3).map(inv=>
  task('triad','build',0,LAST,c=>group(c)===g&&c.inv===inv)));
const formTask=form=>task('caged','guess',0,LAST,c=>c.variant==='Форма '+form);
const pentTask=(pos,mode='build')=>task('scale',mode,0,LAST,c=>c.kind==='Мин. пентатоника'&&c.pos===pos);
const toneTask=task('tones','build',0,LAST,c=>c.formula.every(d=>c.points.some(p=>degree(c,p)===d)));
const harmonyTask=(topic,accept)=>task(topic,'build',0,LAST,accept);
const qualityTasks=(topic,types,accept=()=>true)=>Object.keys(types).map(kind=>
  harmonyTask(topic,c=>c.kind===kind&&accept(c)));
const spreadTasks=strings=>[0,1,2].flatMap(inv=>['Мажор','Минор'].map(kind=>
  harmonyTask('spread',c=>group(c)===strings&&c.inv===inv&&c.kind===kind)));
const CAMPAIGN_LEVELS=[
  lesson(1,'Басовые струны','Ноты 6-й и 5-й струн · лады 0–5',stringTasks(0,5,bass)),
  lesson(1,'Первые четыре струны','Струны с 1-й по 4-ю · лады 0–4',stringTasks(0,4,treble)),
  lesson(1,'Открытые аккорды',openNames.join(' · '),openNames.map((name,i)=>openTask(i%2?'build':'guess',name))),
  lesson(1,'Открытая позиция','Ноты и аккорды · лады 0–4',[
    notesTask(0,4,bass),openTask('guess'),notesTask(0,4,treble),openTask('build')
  ],true),

  lesson(2,'Квинты и октавы','От 6-й и 5-й струн · лады 0–12',
    bass.flatMap(s=>[7,12].map(d=>intervalTask(d,'build',c=>6-c.points[0].s===s)))),
  lesson(2,'Кварты и тритоны','Переход через 2-ю струну · лады 0–12',
    [5,6].flatMap(d=>[3,4].map(s=>intervalTask(d,'build',c=>c.gap===1&&c.points[0].s===s)))),
  lesson(2,'Большие и малые терции','На одной и соседних струнах · лады 0–12',
    [3,4].flatMap(d=>[0,1].map(gap=>intervalTask(d,'build',c=>c.gap===gap)))),
  lesson(2,'Интервалы в боксе','От примы до октавы · лады 5–9',
    range(13).map(d=>task('interval',d%2?'build':'guess',5,9,c=>c.d===d)),true),

  lesson(3,'Бас до октавы','Ноты 6-й и 5-й струн · лады 0–12',stringTasks(0,12,bass)),
  lesson(3,'Баррэ в формах E и A','Мажор, минор, 7 и m7 · лады 1–12',
    ['E','A'].flatMap(shape=>barreTypes.map(suffix=>
      task('basic','build',1,12,c=>c.shape===shape&&c.kind===QUALITIES[suffix])))),
  lesson(3,'Все шесть струн','Ноты на ладах 0–12',stringTasks(0,12)),
  lesson(3,'Высокий регистр','Все струны · лады 12–21',stringTasks(12,21)),

  lesson(4,'Трезвучия на струнах 1–2–3','Основной вид и оба обращения',triadTasks(STRING_GROUPS.slice(0,1))),
  lesson(4,'Средние струны','Трезвучия на струнах 2–3–4 и 3–4–5',triadTasks(STRING_GROUPS.slice(1,3))),
  lesson(4,'Трезвучия в боксе','Сборка всех обращений · лады 5–9',
    triadTasks(STRING_GROUPS.slice(0,3)).map(t=>({...t,lo:5,hi:9})),true),

  lesson(5,'Формы E и A','CAGED и бокс 1 минорной пентатоники',[formTask('E'),formTask('A'),pentTask(0)]),
  lesson(5,'Формы C, G и D','CAGED и все пять боксов пентатоники',
    [...['C','G','D'].map(formTask),...range(5).map(i=>pentTask(i))]),
  lesson(5,'Ступени пентатоники','R · b3 · 4 · 5 · b7 во всех пяти боксах',
    range(5).map(i=>pentTask(i,'identify'))),

  lesson(6,'Shell Chords','Maj7, Min7 и Dom7 от 6-й и 5-й струн',
    bass.flatMap(s=>Object.keys(SHELLS).map(kind=>task('shell','build',0,LAST,c=>6-c.points[0].s===s&&c.kind===kind)))),
  lesson(6,'Опорные ноты','Найди звуки аккорда внутри бокса гаммы',[toneTask]),
  lesson(6,'Проверка основ','Главы 1–6 · лады 0–21',[
    notesTask(0,11),notesTask(12,21),task('interval','guess',0,LAST),
    task('basic','build',0,12,c=>c.shape?barreTypes.some(s=>QUALITIES[s]===c.kind):openNames.includes(c.name)),
    task('triad','build',0,LAST,c=>group(c)!==STRING_GROUPS[3]),task('caged','guess',0,LAST),task('shell','build',0,LAST),
    task('scale','identify',0,LAST,c=>c.kind==='Мин. пентатоника'),toneTask
  ],true),

  lesson(7,'7.1 · Основной вид','Maj7, m7, 7 и m7b5 на струнах 1–2–3–4',
    qualityTasks('drop2',SEVENTHS,c=>c.inv===0&&group(c)===DROP_GROUPS[0])),
  lesson(7,'7.2 · Обращения Drop 2','Все обращения на двух группах струн',
    DROP_GROUPS.flatMap(g=>range(4).map(inv=>harmonyTask('drop2',c=>group(c)===g&&c.inv===inv)))),
  lesson(7,'7.3 · Drop 2 в позиции','Четыре типа септаккордов в пределах ±3 ладов',
    qualityTasks('drop2',SEVENTHS),true),

  lesson(8,'8.1 · Замена терции','Из мажора и минора в sus2 и sus4',
    ['sus2','sus4'].flatMap(kind=>[3,4].map(third=>({...harmonyTask('extension',c=>c.kind===kind),third})))),
  lesson(8,'8.2 · Нона','add9, m(add9), maj9 и m9 от трёх басовых струн',
    qualityTasks('extension',NINTHS)),
  lesson(8,'8.3 · Краски в позиции','Sus и аккорды с ноной в одной позиции',
    qualityTasks('extension',EXTENSIONS),true),

  lesson(9,'9.1 · От 5-й струны','Мажор и минор на струнах 5–4–2 во всех обращениях',spreadTasks(SPREAD_GROUPS[0])),
  lesson(9,'9.2 · От 4-й струны','Мажор и минор на струнах 4–3–1 во всех обращениях',spreadTasks(SPREAD_GROUPS[1])),
  lesson(9,'9.3 · Смена трезвучий','Обе группы струн в одной позиции',SPREAD_GROUPS.flatMap(spreadTasks),true),

  lesson(10,'10.1 · Аккорды тональности','Септаккорды семи ступеней мажора',
    range(7).map(i=>harmonyTask('diatonic',c=>c.index===i))),
  lesson(10,'10.2 · Голосоведение','Смени аккорд с минимальным сдвигом по струнам',[harmonyTask('voice')]),
  lesson(10,'10.3 · Гранд-финал','По 3–4 аккорда в одной позиции · весь гриф',[harmonyTask('voice')],true)
];
function finaleDeck(){
  const cards=[];
  const progressions=shuffled([[1,4,0],[5,1,4,0],[0,5,1,4],[2,5,1,4]]);
  progressions.forEach((steps,i)=>{
    const zone=positionAt(3+5*i);
    const starts=shuffled(library.diatonic.filter(c=>c.index===steps[0]&&inside(c,zone)));
    for(const first of starts){
      const chain=[first];
      for(const index of steps.slice(1)){
        const next=closestChord(chain.at(-1),index,zone);
        if(!next)break;
        chain.push(next);
      }
      if(chain.length!==steps.length)continue;
      chain.forEach((c,j)=>cards.push({
        ...(j?transition(chain[j-1],c,zone):c),zone,task:task(j?'voice':c.topic,'build',zone.lo,zone.hi),
        sequence:chain.map(q=>q.name),step:j
      }));
      break;
    }
  });
  return cards;
}
function campaignDeck(level){
  if(level.chapter===10&&level.exam)return finaleDeck();
  const zone=level.exam&&level.chapter>=7?positionAt(3+pick(range(LAST-5))):null;
  // Draw once from every task before repeating any task.
  const pools=level.tasks.map(t=>zone?{...t,...zone}:t).map(t=>({t,pool:t.topic==='notes'?notePool(t,false):
    library[t.topic].filter(c=>matchesZone(c,t)&&t.accept(c))}));
  const cards=[];
  while(cards.length<level.size){
    // Compare the four qualities at the same fret before transferring the shape.
    const barreFret=level.chapter===3&&!cards.length?pick(range(8))+2:null;
    const pass=shuffled(pools);
    if(pass.length>1&&pass[0].t===cards.at(-1)?.task)pass.push(pass.shift());
    const degrees=shuffled(SCALES['Мин. пентатоника']);
    for(const {t,pool} of pass){
      const fresh=pool.filter(c=>!cards.some(q=>q.id===c.id));
      const c=barreFret&&t.topic==='basic'?pool.find(q=>q.lo===barreFret):pick(fresh.length?fresh:pool);
      const targetDegree=t.mode==='identify'&&c.kind==='Мин. пентатоника'?degrees.pop():undefined;
      const entry={...c,task:t,targetDegree};
      if(zone)entry.zone=zone;
      if(t.third){
        const [root,,fifth]=c.points;
        const s=root.s+1;
        entry.source={name:NOTES[c.root]+(t.third===3?'m':''),points:[root,point(s,root.m+t.third-OPEN[s]),fifth]};
      }
      cards.push(entry);
      if(cards.length===level.size)break;
    }
  }
  return cards;
}


const LEGACY_CAMPAIGN_KEY=STORE+'-campaign';
const CAMPAIGN_KEY=STORE+'-campaign-speed';
const EXAM_LIVES=3;
const THREE_STARS_MS=2500,TWO_STARS_MS=4500;
// A time just above the limit must not appear to qualify after rounding.
const seconds=ms=>(Math.ceil(ms)/1000).toLocaleString('ru-RU')+' с';
let scene='home',lastTrainer='guess',run=null;
function readStars(){
  let stored,legacy;
  try{
    stored=JSON.parse(localStorage.getItem(CAMPAIGN_KEY));
    if(!stored)legacy=JSON.parse(localStorage.getItem(LEGACY_CAMPAIGN_KEY));
  }catch{}
  // Only the old three-star result proves perfect accuracy. No times were saved.
  const stars=CAMPAIGN_LEVELS.map(()=>0);
  for(let i=0;i<stars.length;i++){
    const score=stored?stored[i]:legacy?.[i]===3?1:0;
    if(![1,2,3].includes(score))break;
    stars[i]=score;
  }
  return stars;
}
let bestStars=readStars();
const unlocked=i=>i===0||bestStars[i-1]>0;
const hasDiagram=c=>!['notes','interval'].includes(c.topic);
const canPreview=level=>!level.exam&&level.tasks.some(hasDiagram);
const starsHTML=n=>`<span class="stars" role="img" aria-label="Звёзд — ${n} из 3">${range(3).map(i=>
  `<i class="${i<n?'earned':''}">${icon('star')}</i>`).join('')}</span>`;
function renderMap(){
  const done=bestStars.filter(Boolean).length,total=bestStars.length;
  const sum=bestStars.reduce((a,b)=>a+b,0);
  $('pathSummary').innerHTML=`
    <div class="path-score"><b>${done===total?'Путь пройден!':'Пройдено'} · ${done} из ${total}</b>
      <span class="earned">${icon('star')} ${sum} / ${total*3}</span></div>
    <div class="path-line"><div style="width:${100*done/total}%"></div></div>
    <p>Разбирай аккорды без таймера даже в закрытых уроках. В проверке будут те же аппликатуры.</p>
    <p>Следующий уровень откроется при 100% верных ответов. Звёзды зависят от среднего времени на карточку.</p>
    <div class="path-rules">${['Любое время','≤ '+seconds(TWO_STARS_MS),'≤ '+seconds(THREE_STARS_MS)].map((text,i)=>`<span>${starsHTML(i+1)} ${text}</span>`).join('')}</div>
    <p>На экзамене тоже нужно 100%. Третья ошибка сразу завершает попытку.</p>
    ${done&&done<total?`<button class="primary" data-start="${done}">Продолжить · Уровень ${done+1} ${icon('next')}</button>`:''}`;
  $('chapters').innerHTML=CHAPTERS.map((name,j)=>{
    const levels=CAMPAIGN_LEVELS.filter(l=>l.chapter===j+1);
    const count=levels.filter(l=>bestStars[CAMPAIGN_LEVELS.indexOf(l)]).length;
    return `<section class="chapter">
      <div class="chapter-title"><span>Глава ${j+1}</span><span>${count} / ${levels.length}</span></div>
      <h2>${name}</h2>
      ${levels.map(l=>{
        const i=CAMPAIGN_LEVELS.indexOf(l),passed=bestStars[i]>0;
        const preview=!unlocked(i)&&canPreview(l);
        return `<button class="level ${passed?'passed':unlocked(i)?'available':preview?'preview-only':''}" data-level="${i}" ${unlocked(i)||preview?'':'disabled'}>
          <span class="milestone">${unlocked(i)?i+1:icon('lock')}</span>
          <span class="level-body">
            <span class="level-top">${l.exam?icon('trophy'):''}${l.exam&&i!==total-1?'Экзамен · ':''}${l.title}</span>
            <span class="level-detail">${l.detail}</span>
            <span class="level-foot">${starsHTML(bestStars[i])} ${preview?'Только разбор':l.size+' карточек'} ${unlocked(i)||preview?icon('next'):''}</span>
          </span>
        </button>`;
      }).join('')}
    </section>`;
  }).join('');
  $('resetCampaign').disabled=!done;
}
function leaveLevel(){
  return !run||!history.length||levelOver()||confirm('Выйти из уровня? Текущая попытка не сохранится.');
}
function scrollTopScreen(){
  $('screen').scrollTop=0;
  window.scrollTo(0,0);
}
function setScene(name,title){
  scene=name;
  setStudyVisible(false);
  const trainer=name==='trainer',practice=trainer||name==='book';
  $('home').hidden=name!=='home';
  $('workspace').hidden=name==='home';
  $('modePicker').hidden=!trainer;
  $('modeTitle').hidden=trainer;
  $('modeTitle').textContent=title||'';
  $('sound').hidden=practice;
  $('zoneButton').hidden=$('toolbar').hidden=!practice;
  $('bookHeat').hidden=name!=='book';
  $('campaignMap').hidden=name!=='map';
  $('levelBar').hidden=name!=='level';
  for(const id of ['progress','exercise','result','empty','filters','speedBar','zoneSummary','legend','labels','questionTypes'])$(id).hidden=true;
  scrollTopScreen();
}
function nextLesson(){
  const next=bestStars.findIndex((stars,i)=>!stars&&unlocked(i));
  if(next!==-1)return next;
  const improve=bestStars.findIndex(stars=>stars<3);
  return improve===-1?bestStars.length-1:improve;
}
function showHome(){
  if(!leaveLevel())return;
  rememberMode();
  if(sprint)stopSprint();
  silence();
  run=card=null;
  setScene('home');
  const i=nextLesson(),level=CAMPAIGN_LEVELS[i],done=bestStars.filter(Boolean).length;
  $('homeStars').textContent=bestStars.reduce((sum,n)=>sum+n,0)+' / '+bestStars.length*3;
  $('homeStreak').textContent=stats.streak;
  $('homeBest').textContent=Math.max(0,...Object.values(stats.records));
  $('homeLevels').textContent='Уровни · '+done+' из '+bestStars.length;
  $('homeBar').style.width=100*done/bestStars.length+'%';
  $('resumeLevel').textContent=(bestStars[i]?'Повторение':'Глава '+level.chapter)+' · Уровень '+(i+1);
  $('resumeTitle').textContent=level.title;
}
function openPractice(nextMode){
  rememberMode();
  mode=nextMode;
  if(!book())lastTrainer=mode;
  setScene(book()?'book':'trainer','Справочник');
  start(sessions[mode]);
}
function showMap(){
  if(!leaveLevel())return;
  const previous=run?.index;
  silence();
  run=card=null;
  setScene('map','Кампания');
  renderMap();
  if(previous!=null)$('chapters').querySelector(`[data-level="${previous}"]`).scrollIntoView({block:'nearest'});
}
$('menu').onclick=showHome;
$('resume').onclick=()=>startLevel(nextLesson());
$('pathTab').onclick=$('backToMap').onclick=showMap;
$('freeTab').onclick=()=>openPractice(lastTrainer);
$('reference').onclick=()=>openPractice('book');
$('quickSprint').onclick=()=>beginSprint(true);
$('resetCampaign').onclick=()=>{
  if(!confirm('Сбросить прогресс кампании? Все звёзды будут удалены, останется открыт только первый уровень.'))return;
  bestStars.fill(0);
  try{
    localStorage.removeItem(LEGACY_CAMPAIGN_KEY);
    localStorage.removeItem(CAMPAIGN_KEY);
  }catch{}
  renderMap();
  scrollTopScreen();
};
$('campaignMap').onclick=e=>{
  const button=e.target.closest('[data-level],[data-start]');
  if(button)startLevel(Number(button.dataset.level??button.dataset.start));
};
function startLevel(index,retryDeck){
  const level=CAMPAIGN_LEVELS[index];
  if(!level||(!unlocked(index)&&!canPreview(level)))return;
  run={index,level,elapsedMs:0};
  setScene('level',(level.exam?'Экзамен':'Уровень')+' '+(index+1));
  deck=retryDeck??campaignDeck(level);
  history=[];
  $('exercise').hidden=$('progress').hidden=false;
  $('levelNumber').textContent=level.title;
  run.examples=studyExamples(level,deck);
  if(run.examples.length)showExample(0);
  else showCard();
  scrollTopScreen();
}
const studying=()=>mode==='study';
function studyExamples(level,cards){
  const examples=cards.filter(hasDiagram);
  if(level.exam)return examples; // Keep progressions in playing order.
  // Start with one example per task, in lesson order. Save transpositions for last.
  const first=level.tasks.map(t=>examples.find(c=>c.task===t)).filter(Boolean);
  const ordered=[...first,...examples.filter(c=>!first.includes(c))];
  return ordered.filter((c,i)=>ordered.findIndex(q=>q.id===c.id&&q.task.third===c.task.third)===i);
}
function setStudyVisible(visible){
  $('workspace').classList.toggle('studying',visible);
  for(const id of ['studyFormula','studyToggle','studyStatus'])$(id).hidden=!visible;
}
function studyText(c){
  const root=NOTES[c.root],bass=c.points[0];
  const low=`В басу ${note(c,bass)} (${degreeLabel(c,degree(c,bass))}).`;
  switch(c.topic){
    case 'basic':{
      if(!c.shape)return `Красным отмечен основной тон ${root} (R). Лад 0 — открытая струна. Струны без точек не играй.`;
      const e=c.shape==='E',third=e?3:2,seventh=e?4:3;
      const minor=c.kind===QUALITIES.m||c.kind===QUALITIES.m7;
      const seven=c.kind===QUALITIES[7]||c.kind===QUALITIES.m7;
      const base=`Форма ${c.shape} · баррэ на ${c.lo}-м ладу от ${e?6:5}-й струны. `;
      if(seven)return base+`Добавь к ${root}${minor?'m':''} малую септиму (♭7). Для этого опусти ноту на ${seventh}-й струне на два лада (${c.lo+2} → ${c.lo}).`;
      if(minor)return base+`В ${root} опусти терцию на один лад на ${third}-й струне (${c.lo+(e?1:2)} → ${c.lo+(e?0:1)}). Ступень 3 станет ♭3.`;
      return base+`Сдвинь открытый ${c.shape} на ${c.lo} ладов. Указательный палец заменяет порожек. ${e?'Звучат все струны.':'Шестую не играй.'}`;
    }
    case 'triad':
      return `${c.kind==='Уменьшённое'?'В уменьшённом трезвучии понижены терция и квинта.':'В обращениях меняется нижняя нота, состав сохраняется.'} ${low} Струны ${group(c)}.`;
    case 'caged':
      return `Найди контур открытого аккорда ${c.variant.slice(-1)}. Буква формы описывает расположение пальцев. Красные точки показывают основной тон ${root}.`;
    case 'scale':
      return 'Начни с красной точки (R). Пройди пять ступеней минорной пентатоники по порядку. Через октаву они повторяются.';
    case 'shell':
      return `Оставь основной тон, терцию и септиму. Квинту пропусти. ${bass.s===0?'От 6-й струны пропусти 5-ю, затем сыграй септиму и терцию.':'От 5-й струны сыграй три соседние струны подряд.'}`;
    case 'tones':
      return `Серые точки — ${description(c.box)}. Найди все повторы каждой ноты аккорда ${c.name} в этом боксе.`;
    case 'drop2':
      return `В Drop 2 второй сверху голос опускают на октаву. ${low} От баса к верхней струне — ${c.points.map(p=>DEG[degree(c,p)]).join(' → ')}.`;
    case 'extension':
      if(c.kind.startsWith('sus'))return `Вместо терции сыграй ${c.kind==='sus2'?'секунду (2)':'кварту (4)'}. Основной тон и квинта остаются на месте.`;
      return `Нона (9) — секунда через октаву. ${c.kind.includes('add')?'Добавь её к трезвучию без септимы.':'Сохрани терцию и септиму, пропусти квинту и добавь нону.'}`;
    case 'spread':
      return `Перенеси среднюю ноту трезвучия на октаву вверх. ${low} Играй только струны ${group(c)}.`;
    case 'diatonic':
      return `${ROMAN[c.index]} — аккорд ${c.index+1}-й ступени в ${NOTES[c.scaleRoot]} мажоре. От ${c.rootName} бери звуки гаммы через один. ${c.variant}. ${low}`;
    case 'voice':
      return `Пунктиром показан ${c.source.name}. Сдвиги по струнам от баса к верхнему голосу — ${c.points.map((p,i)=>{const d=p.f-c.source.points[i].f;return d>0?'+'+d:d;}).join(' · ')}. Ноль означает, что нота остаётся на месте.`;
  }
}
function showExample(index){
  silence();
  mode='study';
  run.exampleIndex=index;
  card=run.examples[index];
  checked=false;
  selected=[];
  run.fromMemory=false;
  buildLabel='degree';
  setStudyVisible(true);
  $('labels').hidden=$('clear').hidden=false;
  $('hint').hidden=$('peek').hidden=$('tip').hidden=true;
  $('play').disabled=false;
  $('lives').replaceChildren();
  $('lives').removeAttribute('aria-label');
  $('levelTask').textContent='Разбор без таймера и оценок';
  const n=run.examples.length,last=index===n-1;
  $('counter').innerHTML=`<b>${index+1}</b> / ${n}`;
  $('steps').innerHTML=range(n).map(i=>`<span class="${i<index?'seen':i===index?'current':''}"></span>`).join('');
  $('title').textContent=card.topic==='tones'||card.topic==='diatonic'?card.name:description(card);
  const degrees=[...new Set(card.points.map(p=>degree(card,p)))].sort((a,b)=>a-b);
  if(card.topic==='extension'&&NINTHS[card.kind])degrees.push(...degrees.splice(degrees.indexOf(2),1));
  $('studyFormula').innerHTML=degrees.map(d=>{
    const p=card.points.find(q=>degree(card,q)===d);
    return `<span><b style="--tone:var(--${color(d)})">${degreeLabel(card,d)}</b>${note(card,p)}</span>`;
  }).join('');
  $('detail').textContent=studyText(card);
  $('response').replaceChildren();
  const preview=!unlocked(run.index);
  const begin=preview?'К карте':run.level.exam?'Начать экзамен':'Начать проверку';
  $('answers').innerHTML=`<button id="prevStudy" class="secondary" ${index?'':'disabled'}>Назад</button>
    <button id="nextStudy" class="primary">${last?begin:'Дальше '+icon('next')}</button>
    ${preview?`<p class="small">Проверка откроется после уровня ${run.index}.</p>`:
      last?'':`<button id="skipStudy">Сразу к ${run.level.exam?'экзамену':'проверке'}</button>`}`;
  $('prevStudy').onclick=()=>showExample(index-1);
  $('nextStudy').onclick=last?(preview?showMap:beginTest):()=>showExample(index+1);
  if(!last&&!preview)$('skipStudy').onclick=beginTest;
  updateStudy();
  draw();
  scrollTopScreen();
}
function beginTest(){
  if(!unlocked(run.index))return;
  setStudyVisible(false);
  $('labels').hidden=true;
  showCard();
  scrollTopScreen();
}
function updateStudy(miss=false){
  $('studyToggle').textContent=run.fromMemory?'Показать схему':'По памяти';
  const next=card.points.find(p=>!contains(selected,p));
  $('studyStatus').textContent=!next?'Собрано верно! Можно повторить или идти дальше.':
    miss?(run.fromMemory?'Здесь нет нужной точки. Попробуй ещё раз.':`Попробуй на ${6-next.s}-й струне, лад ${next.f}.`):
    `${run.fromMemory?'Собери по памяти':'Нажимай на отмеченные точки'} · ${selected.length} из ${card.points.length}`;
}
$('studyToggle').onclick=()=>{
  run.fromMemory=!run.fromMemory;
  if(run.fromMemory)selected=[];
  updateStudy();
  paint();
};
function prepareTask(c){
  mode=c.task.mode;
  $('answers').classList.toggle('identify',identify());
  const action={guess:'Угадай',build:'Собери',identify:'Ступень'}[mode];
  $('levelTask').textContent=action;
}
const mistakes=()=>history.filter(ok=>!ok).length;
const livesLeft=()=>EXAM_LIVES-mistakes();
const outOfLives=()=>run.level.exam&&livesLeft()<=0;
const levelOver=()=>history.length===deck.length||outOfLives();
const averageMs=()=>run.elapsedMs/history.length;
function levelStars(){
  if(history.length!==deck.length||mistakes())return 0;
  const avg=averageMs();
  return avg<=THREE_STARS_MS?3:avg<=TWO_STARS_MS?2:1;
}
function recordLevel(ok){
  run.elapsedMs+=performance.now()-run.cardStartedAt;
  history.push(ok);
  if(!levelOver())return;
  const i=run.index;
  bestStars[i]=Math.max(bestStars[i],levelStars());
  try{localStorage.setItem(CAMPAIGN_KEY,JSON.stringify(bestStars));}catch{}
}
function finishLevel(){
  const {index}=run,stars=levelStars(),errors=mistakes(),hits=history.length-errors;
  const last=index===CAMPAIGN_LEVELS.length-1;
  const title=stars?(last?'Путь пройден!':'Уровень пройден!'):
    outOfLives()?'Экзамен не пройден':'Уровень не пройден (нужно 100%)';
  const detail=stars?(last?'Все десять глав завершены.':'Доступен уровень '+(index+2)+' · '+CAMPAIGN_LEVELS[index+1].title):
    outOfLives()?'Жизни закончились. Для зачёта нужно 100% верных ответов.':'Пройди все карточки без ошибок.';
  $('levelTask').textContent='';
  $('exercise').hidden=true;
  $('result').hidden=false;
  $('result').innerHTML=`<h2>${title}</h2>
    ${starsHTML(stars)}
    <div class="level-metrics">
      <span>Точность<b>${Math.round(100*hits/history.length)}%</b></span>
      <span>В среднем за ответ<b>${seconds(averageMs())}</b></span>
    </div>
    <p>Верно ${hits} из ${history.length} · <b class="${errors?'bad-text':'good'}">Ошибок — ${errors}</b></p>
    <p class="small">${detail}</p>
    ${stars&&!last?`<button class="primary" id="nextLevel">Следующий уровень ${icon('next')}</button>`:''}
    <button class="${stars&&!last?'secondary':'primary'}" id="retryLevel">${stars?'Пройти ещё раз':'Попробовать снова'}</button>
    <button id="resultMap">К карте уровней</button>`;
  $('retryLevel').onclick=()=>startLevel(index,!stars&&run.examples.length?deck:null);
  if($('nextLevel'))$('nextLevel').onclick=()=>startLevel(index+1);
  $('resultMap').onclick=showMap;
  scrollTopScreen();
}


// A short decaying harmonic spectrum, with a faster decay for the upper partials.
let audio, voiceBus, playingTimer;
function silence(){
  if(voiceBus){voiceBus.gain.setTargetAtTime(0,audio.currentTime,.012);voiceBus=null;}
  clearTimeout(playingTimer);
  $('play').classList.remove('playing');
}
function pluck(list,manual=false,interval){
  if(!prefs.sound||!list.length)return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  audio??=new Audio();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  silence();
  voiceBus=audio.createGain();
  voiceBus.connect(audio.destination);
  const delay=interval??(card.topic==='scale'?.17:card.topic==='interval'?.46:.13);
  list.forEach((p,i)=>{
    const start=audio.currentTime+.01+i*delay;
    [1,.42,.21,.09,.04].forEach((level,k)=>{
      const osc=audio.createOscillator(),env=audio.createGain();
      osc.frequency.value=440*2**((p.m-69)/12)*(k+1);
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(.16*level,start+.009);
      env.gain.exponentialRampToValueAtTime(.0001,start+1.35/(1+k*.55));
      osc.connect(env).connect(voiceBus);
      osc.start(start);osc.stop(start+1.4);
    });
  });
  if(manual){
    $('play').classList.add('playing');
    playingTimer=setTimeout(()=>$('play').classList.remove('playing'),(list.length-1)*delay*1000+800);
  }
}
function playTarget(manual=false){
  const roots=card.points.filter(p=>mod(p.m)===card.root);
  const root=roots.sort((a,b)=>Math.abs(a.m-target.m)-Math.abs(b.m-target.m))[0];
  pluck([root,target],manual,.44);
}
function soundUI(){
  $('sound').innerHTML=icon(prefs.sound?'sound':'mute');
  $('sound').setAttribute('aria-pressed',prefs.sound);
  $('sound').title=prefs.sound?'Выключить звук':'Включить звук';
  $('sound').setAttribute('aria-label',$('sound').title);
}

// SVG coordinates run along the neck. Rotate the geometry, keeping letters upright.
const rail=24;
let geom;
function wood(){
  let seed=241;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  return range(170).map(()=>{
    const y=rand()*260,x=rand()*520-220;
    return `<path d="M${x} ${y} q90 ${rand()*6-3} 170 0 t170 0" fill="none" stroke="${rand()<.45?'#c18b61':'#090609'}" opacity="${.04+rand()*.14}" stroke-width="${rand()*1.6}"/>`;
  }).join('');
}
const material=`<defs>
  <linearGradient id="walnut" x2="0" y2="1">
    <stop stop-color="#332326"/><stop offset=".11" stop-color="#563b32"/><stop offset=".42" stop-color="#493029"/>
    <stop offset=".75" stop-color="#513629"/><stop offset="1" stop-color="#2e2020"/>
  </linearGradient>
  <pattern id="grain" width="320" height="260" patternUnits="userSpaceOnUse">${wood()}</pattern>
  <linearGradient id="wire" x2="1" y2="0">
    <stop stop-color="#675e5b"/><stop offset=".37" stop-color="#e6dcd4"/><stop offset="1" stop-color="#78716e"/>
  </linearGradient>
  <linearGradient id="steel" x2="0" y2="1">
    <stop stop-color="#8c8480"/><stop offset=".35" stop-color="#f4ebe0"/><stop offset=".66" stop-color="#c0b7ac"/><stop offset="1" stop-color="#665e55"/>
  </linearGradient>
</defs>`;
function svgText(x,y,val,size,fill){
  return `<text x="${x}" y="${y}" dy=".34em" fill="${fill}" font-size="${size}" transform="rotate(${prefs.vertical?-90:0} ${x} ${y})">${val}</text>`;
}
function draw(center=true){
  const v=prefs.vertical,board=$('board'),track=$('track'),neck=$('neck');
  board.classList.toggle('vertical',v);
  const inZone=card.topic==='notes'&&(build()||book());
  const zone=focusZone(card);
  const count=zone?zone.hi-zone.lo+1:inZone?card.hi-card.lo+1:card.topic==='notes'?5:card.hi-card.lo+1+Number(card.lo>0)+Number(card.hi<LAST);
  const across=v?board.clientWidth-rail:Math.max(240,Math.min(264,board.clientWidth*.67));
  const length=v?(sprint?300:Math.min(440,Math.max(250,count*60))):board.clientWidth-rail;
  const minStep=44;
  const step=length/Math.min(count,Math.floor(length/minStep)),total=22*step,spacing=across/6;
  $('panHint').hidden=count*step<=length+1;
  const reversed=prefs.stringOrder==='view';
  const x=f=>(f+.5)*step, y=s=>(reversed?s+.5:5.5-s)*spacing;
  geom={x,y,step,spacing};
  track.style.flex='none';
  track.style.width=(v?across+rail:length)+'px';
  track.style.height=(v?length:across+rail)+'px';
  neck.setAttribute('width',v?across+rail:total);
  neck.setAttribute('height',v?total:across+rail);
  let svg=material+`<g transform="${v?`translate(${across+rail} 0) rotate(90)`:`translate(0 ${rail})`}">`;
  svg+=`<rect width="${total}" height="${across}" fill="url(#walnut)"/><rect width="${total}" height="${across}" fill="url(#grain)"/>
    <rect width="${step}" height="${across}" fill="#191b25" opacity=".85"/>`;
  for(let f=0;f<=LAST;f++){
    const fx=x(f),wire=(f+1)*step;
    svg+=svgText(fx,v?across+10:-14,f,13,'#b6b6c9');
    svg+=`<rect x="${wire-2}" width="6" height="${across}" fill="#130c0b" opacity=".48"/>
      <rect x="${wire-(f?1.6:4)}" width="${f?3.2:8}" height="${across}" fill="${f?'url(#wire)':'#e7daba'}"/>`;
    const markers=f===12?[1.5,3.5]:[3,5,7,9,15,17,19,21].includes(f)?[2.5]:[];
    for(const s of markers)svg+=`<circle cx="${fx}" cy="${y(s)}" r="${Math.min(6,spacing*.16)}" fill="#e9d8be" opacity=".74"/>`;
  }
  for(let s=0;s<6;s++){
    const h=[4.5,3.8,3.1,2.2,1.7,1.35][s];
    svg+=`<rect y="${y(s)-h/2+2}" width="${total}" height="${h+1}" fill="#130b0b" opacity=".62"/>
      <rect y="${y(s)-h/2}" width="${total}" height="${h}" fill="url(#steel)"/>`;
    if(s<3)svg+=`<path d="M0 ${y(s)}h${total}" stroke="#39291d" stroke-width="${h}" stroke-dasharray=".45 1.65" opacity=".42"/>`;
  }
  if(build()&&!checked&&card.topic==='interval'){
    svg+=`<path class="target-string" d="M0 ${y(card.points[1].s)}h${total}" stroke="var(--accent)" stroke-width="2.5" opacity=".88" pointer-events="none"/>`;
  }
  svg+='<g id="dots" pointer-events="none"></g>';
  if((build()&&!checked)||book()||inZone||studying()){
    for(let f=0;f<=LAST;f++)for(let s=0;s<6;s++){
      if(card.topic==='tones'&&!contains(card.box.points,point(s,f)))continue;
      if(((build()||studying())&&zone&&(f<zone.lo||f>zone.hi))||
        ((build()||studying())&&card.stringsLabel&&!card.points.some(p=>p.s===s))||
        (run&&(f<card.task.lo||f>card.task.hi||card.topic==='triad'&&!card.points.some(p=>p.s===s)))||
        (inZone&&(f<card.lo||f>card.hi||zoneFor().strings&&!zoneFor().strings.includes(6-s)))){
        svg+=`<rect x="${f*step}" y="${y(s)-spacing/2}" width="${step}" height="${spacing}" fill="#09091099"/>`;
        continue;
      }
      if(!checked)svg+=`<rect class="cell" data-s="${s}" data-f="${f}" x="${f*step}" y="${y(s)-spacing/2}" width="${step}" height="${spacing}" role="button" aria-label="${6-s}-я струна, лад ${f}"/>`;
    }
  }
  neck.innerHTML=svg+'</g>';
  $('strings').innerHTML=(v!==reversed?OPEN:[...OPEN].reverse()).map(n=>`<span>${NOTES[mod(n)]}</span>`).join('');
  paint();
  if(center){
    const offset=Math.max(0,(zone?.lo??(card.lo-(inZone?0:card.topic==='notes'?2:1)))*step);
    track.scrollLeft=v?0:offset;track.scrollTop=v?offset:0;
  }
  $('rotate').title=v?'Горизонтальный гриф':'Вертикальный гриф';
  $('rotate').setAttribute('aria-label',$('rotate').title);
}
function paint(){
  const {x,y,spacing,step}=geom;
  const dots=book()?bookPoints:(build()&&!checked||studying()&&run.fromMemory)?selected:card.points;
  const labelMode=studying()?buildLabel:card.topic==='notes'?(book()||checked?'note':'none')
    :sprint||run&&!checked?'none':identify()?(checked?questionType:'none'):build()?buildLabel:prefs.label;
  const radius=Math.min(20,spacing*.46,step*.46);
  let svg='';
  if(card.source&&!(book()&&bookEdited)){
    for(const p of card.source.points){
      if(contains(dots,p)){
        svg+=`<circle class="shared-note" cx="${x(p.f)}" cy="${y(p.s)}" r="${radius+3}" fill="none" stroke="#f4efff" stroke-dasharray="4 3" stroke-width="2"/>`;
        continue;
      }
      svg+=`<circle class="source-note" cx="${x(p.f)}" cy="${y(p.s)}" r="${radius*.88}" fill="#d7ceff" fill-opacity=".42" stroke="#f4efff" stroke-dasharray="4 3" stroke-width="2"/>`;
    }
  }
  if(card.topic==='tones'){
    for(const p of card.box.points){
      svg+=`<circle class="backdrop-note" cx="${x(p.f)}" cy="${y(p.s)}" r="${radius*.88}" fill="#b5bac8" fill-opacity=".49" stroke="#dddfea99"/>`;
    }
  }
  for(const p of dots){
    const d=degree(card,p),cx=x(p.f),cy=y(p.s);
    const marked=identify()&&card.topic!=='notes'&&key(p)===key(target);
    const label=marked&&!checked?'?':labelMode==='note'?note(card,p):labelMode==='degree'?degreeLabel(card,d):'';
    const masked=(identify()||run&&!build()&&!studying())&&!checked;
    const missing=checked&&build()&&!contains(selected,p);
    const fill=card.topic==='notes'?(build()&&checked?(missing?'#ffd052':'var(--green)'):'#bcb3ff')
      :card.topic==='tones'&&build()&&!checked?'#c2a4ff'
      :marked?'#ffd052':masked?(d===0&&prefs.highlightRoot&&!run?'var(--red)':'#bcb3e9'):`var(--${color(d)})`;
    if(studying()&&contains(selected,p))svg+=`<circle cx="${cx}" cy="${cy}" r="${radius+1}" fill="none" stroke="white" stroke-width="3"/>`;
    svg+=`<circle cx="${cx}" cy="${cy+1.5}" r="${radius+1.5}" fill="#140e13" opacity=".64"/>
      <circle class="${marked?(checked?'target':'target pulse'):''}" cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${missing?'white':'#ffffff55'}" stroke-width="${missing?2:1}" stroke-dasharray="${missing?'4 3':'none'}"/>`;
    if(label.length>3&&label.includes('/')){
      label.split('/').forEach((part,i)=>svg+=svgText(cx,cy+(i?7:-7),part,13,'#11121a'));
    }else if(label)svg+=svgText(cx,cy,label,label.length===3?14:label.length===2?16:18,'#11121a');
  }
  if(build()&&checked)for(const p of selected.filter(p=>!contains(card.points,p))){
    svg+=`<circle cx="${x(p.f)}" cy="${y(p.s)}" r="${radius*.85}" fill="#4a1b23" stroke="#ff8678"/>`+svgText(x(p.f),y(p.s),'×',radius*1.4,'#ffb3a9');
  }
  $('dots').innerHTML=svg;
  $$('[data-label]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.label===labelMode));
}

// The fret span is shared. Each topic keeps only the controls that apply to it.
function zoneFor(topic=prefs.topic){
  const {lo,hi,topics}=prefs.zone;
  return {lo,hi,...topics[topic]};
}
function matchesZone(c,z){
  if(!inside(c,z)||c.source&&!inside(c.source,z))return false;
  if(z.quality&&c.kind!==z.quality)return false;
  if(z.inversion&&c.variant!==z.inversion)return false;
  if(z.keyName&&NOTES[c.scaleRoot]!==z.keyName)return false;
  // Intervals, CAGED, basic and shell shapes start on their bass root.
  if(z.anchor&&6-c.points[0].s!==Number(z.anchor))return false;
  if(z.groups&&!z.groups.includes(group(c)))return false;
  if(z.chord&&z.chord!==(c.shape?'barre':'open'))return false;
  if(z.form&&c.variant!==z.form)return false;
  if(z.scale&&c.kind!==z.scale)return false;
  if(z.position&&c.variant.split(' · ')[0]!==z.position)return false;
  return true;
}
function trainingPool(z=zoneFor()){
  if(prefs.topic==='notes')return notePool(z);
  const family=prefs.family==='basic'?[5,6,7,12]:prefs.family==='melodic'?[3,4,8,9,10,11]:range(13);
  return library[prefs.topic].filter(c=>matchesZone(c,z)&&
    (c.topic!=='tones'||book()||build()||c.formula.every(d=>c.points.some(p=>degree(c,p)===d)))&&
    (book()||c.topic!=='interval'||
    ((!identify()||mod(c.d)!==0)&&family.includes(c.d)&&(prefs.distance===-1||c.gap===prefs.distance))));
}
function zoneSignature(z=zoneFor()){
  return JSON.stringify(z);
}
function updateZoneBadge(){
  const z=zoneFor(),labels=[];
  if(z.lo!==0||z.hi!==LAST)labels.push(`Лады ${z.lo}–${z.hi}`);
  if(z.chord)labels.push(z.chord==='open'?'Открытые':'Баррэ');
  if(z.anchor)labels.push(z.anchor+'-я струна');
  if(z.strings)labels.push(z.strings.length?'Струны '+z.strings.join(', '):'Нет струн');
  if(z.groups)labels.push(z.groups.join(', ')||'Нет групп струн');
  if(z.form)labels.push(z.form);
  if(z.scale)labels.push(z.scale);
  if(z.position)labels.push(z.position);
  if(z.quality)labels.push(z.quality);
  if(z.inversion)labels.push(z.inversion);
  if(z.keyName)labels.push(z.keyName+' мажор');
  $('zoneSummary').hidden=!labels.length;
  $('zoneSummary').textContent=labels.join(' · ');
  $('zoneButton').classList.toggle('active',!!labels.length);
}
const groupsFor=topic=>topic==='triad'?STRING_GROUPS:topic==='spread'?SPREAD_GROUPS:
  ['drop2','diatonic','voice'].includes(topic)?DROP_GROUPS:null;
function zoneDraft(){
  const z={lo:+$('zoneLo').value,hi:+$('zoneHi').value};
  for(const el of $$('#zoneFields select'))if(el.value)z[el.name]=el.value;
  if(prefs.topic==='notes'){
    const strings=$$('#zoneFields input:checked').map(el=>Number(el.value));
    if(strings.length!==6)z.strings=strings;
  }
  if(groupsFor(prefs.topic)){
    const groups=$$('#zoneFields input:checked').map(el=>el.value);
    if(groups.length!==groupsFor(prefs.topic).length)z.groups=groups;
  }
  return z;
}
function previewZone(){
  const z=zoneDraft();
  $$('[data-range]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.range===[z.lo,z.hi].join(',')));
  const n=trainingPool(z).length;
  $('zoneCount').classList.toggle('none',!n);
  $('zoneCount').textContent=n?`Подходящих карточек — ${n}`+(!book()&&n<10?' · Будут повторы':'')
    :'Нет подходящих карточек. Расширьте зону или сбросьте фильтр.';
  const rangeChanged=z.lo!==prefs.zone.lo||z.hi!==prefs.zone.hi;
  $('zoneNotice').hidden=zoneSignature(z)===zoneSignature();
  $('zoneNotice').textContent=rangeChanged
    ?'Новый диапазон начнёт новые сессии во всех режимах.'
    :'Изменение фильтра начнёт новые сессии в этой категории.';
}
function openZone(){
  const z=zoneFor(),topic=prefs.topic;
  $('zoneTopic').textContent=TOPICS[topic];
  $('zoneLo').value=z.lo;
  $('zoneHi').value=z.hi;
  const fields=$('zoneFields');
  fields.replaceChildren();
  function select(name,label,items){
    const field=document.createElement('label');
    field.className='field';
    field.textContent=label;
    const input=document.createElement('select');
    input.name=name;
    input.add(new Option('Все',''));
    for(const item of items){
      const [value,text]=Array.isArray(item)?item:[item,item];
      input.add(new Option(text,value));
    }
    input.value=z[name]||'';
    field.append(input);
    fields.append(field);
  }
  if(topic==='basic')select('chord','Аппликатура',[['open','Открытые аккорды'],['barre','С баррэ']]);
  if(topic==='notes'){
    fields.innerHTML='<div class="zone-caption">Струны для тренировки</div><div class="groups">'+OPEN.map((n,s)=>
      `<label><input type="checkbox" value="${6-s}" ${!z.strings||z.strings.includes(6-s)?'checked':''}>${6-s}-я · ${NOTES[mod(n)]}</label>`).join('')+'</div>';
  }
  if(['interval','basic','shell','caged','extension'].includes(topic)){
    select('anchor','Опорная струна тоники',[6,5,4].map(n=>[n,n+'-я струна']));
  }
  if(groupsFor(topic)){
    fields.innerHTML='<div class="zone-caption">Группы струн</div><div class="groups">'+groupsFor(topic).map(g=>
      `<label><input type="checkbox" value="${g}" ${!z.groups||z.groups.includes(g)?'checked':''}>${g}</label>`).join('')+'</div>';
  }
  if(['drop2','extension','spread'].includes(topic))select('quality','Тип аккорда',[...new Set(library[topic].map(c=>c.kind))]);
  if(['diatonic','voice'].includes(topic))select('keyName','Мажорная тональность',NOTES);
  if(['drop2','spread','diatonic'].includes(topic))select('inversion','Обращение',INVS.slice(0,topic==='spread'?3:4));
  if(topic==='caged')select('form','Форма CAGED',Object.keys(FORMS).map(k=>'Форма '+k));
  if(topic==='scale'||topic==='tones'){
    select('scale','Гамма',Object.keys(SCALES));
    select('position','Бокс или позиция',[
      ...range(5).map(i=>[`Бокс ${i+1}`,`Бокс ${i+1} · Пентатоника`]),
      ...range(7).map(i=>[`Позиция ${i+1}`,`Позиция ${i+1} · 3 ноты на струну`])
    ]);
  }
  previewZone();
  $('zone').showModal();
}
function applyZone(z){
  const {lo,hi,...topicFields}=z;
  const changed=zoneSignature()!==zoneSignature(z);
  if($('zone').open)$('zone').close();
  if(!changed)return;
  prefs.zone.lo=lo;
  prefs.zone.hi=hi;
  prefs.zone.topics[prefs.topic]=topicFields;
  save();
  start();
}
$('zoneLo').innerHTML=$('zoneHi').innerHTML=range(LAST+1).map(n=>`<option>${n}</option>`).join('');
$('zoneButton').onclick=$('zoneSummary').onclick=openZone;
$('zoneClose').onclick=()=>$('zone').close();
$('zoneApply').onclick=()=>applyZone(zoneDraft());
$('zoneReset').onclick=$('emptyReset').onclick=()=>applyZone({lo:0,hi:LAST});
$$('[data-range]').forEach(btn=>btn.onclick=()=>{
  [$('zoneLo').value,$('zoneHi').value]=btn.dataset.range.split(',');
  previewZone();
});
$('zone').onchange=e=>{
  if(+$('zoneLo').value>+$('zoneHi').value){
    if(e.target===$('zoneLo'))$('zoneHi').value=$('zoneLo').value;
    else $('zoneLo').value=$('zoneHi').value;
  }
  previewZone();
};

// Session scheduling. A missed card returns next session, then after 1, 3 and 7 days.
function makeDeck(pool=trainingPool()){
  if(!pool.length)return [];
  const now=Date.now();
  const due=pool.filter(c=>stats.review[c.id]?.due<=now)
    .sort((a,b)=>stats.review[a.id].due-stats.review[b.id].due).slice(0,4);
  const first=pool.find(c=>!stats.total&&c.d===7&&c.gap===1&&key(c.points[0])===105);
  if(first)due.push(first);
  const fresh=shuffled(pool.filter(c=>!stats.review[c.id]&&!due.includes(c)));
  // Avoid several consecutive cards with the same answer.
  while(due.length<10&&fresh.length){
    const i=fresh.findIndex(c=>!due.slice(-2).some(q=>c.kind===q.kind&&
      (c.topic==='interval'||c.variant===q.variant)));
    due.push(fresh.splice(Math.max(0,i),1)[0]);
  }
  if(due.length<10)due.push(...shuffled(pool.filter(c=>!due.includes(c))).slice(0,10-due.length));
  // For small zones, complete another shuffled pass without leaving the zone.
  while(due.length<10){
    const pass=shuffled(pool);
    if(pass.length>1&&pass[0]===due.at(-1))pass.push(pass.shift());
    due.push(...pass.slice(0,10-due.length));
  }
  return due;
}
// Position accuracy uses only the part of a task that was actually tested.
function recordPositions(ok){
  function log(p,hit){
    const entry=stats.heat[key(p)]??={right:0,total:0};
    entry.total++;
    if(hit)entry.right++;
  }
  if(build()){
    for(const p of card.points){
      if(!locked||key(p)!==key(locked))log(p,contains(selected,p));
    }
    for(const p of selected)if(!contains(card.points,p))log(p,false);
  }else if(identify()&&card.topic!=='notes')log(target,ok);
  else if(card.topic==='interval')log(card.points[1],ok);
  else card.points.forEach(p=>log(p,ok));
}
function heatDetail(s,f){
  const p=point(s,f),entry=stats.heat[key(p)];
  const names=PITCH_NAMES[prefs.accidentals]||NOTES;
  const label=`${6-s}-я струна · лад ${f} · ${names[mod(p.m)]}`;
  return label+' · '+(entry?`${Math.round(100*entry.right/entry.total)}% (${entry.right} из ${entry.total})`:'нет данных');
}
function renderHeat(){
  const grid=$('heatGrid');
  grid.innerHTML='<span class="string-tag"></span>'+range(22).map(f=>`<span>${f}</span>`).join('');
  for(const s of prefs.stringOrder==='view'?range(6):range(6).reverse()){
    const tag=document.createElement('span');
    tag.className='string-tag';
    tag.textContent=`${6-s} ${NOTES[mod(OPEN[s])]}`;
    grid.append(tag);
    for(let f=0;f<=LAST;f++){
      const el=document.createElement('button'),entry=stats.heat[key(point(s,f))];
      el.setAttribute('aria-label',heatDetail(s,f));
      el.title=heatDetail(s,f);
      if(entry){
        const ratio=entry.right/entry.total;
        const hue=ratio<=.5?ratio*104:52+(ratio-.5)*180;
        el.style.backgroundColor=`hsl(${hue} 78% 64%)`;
        el.textContent=Math.round(100*ratio)+'%';
      }
      el.onclick=()=>{
        grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed',false);
        el.setAttribute('aria-pressed',true);
        $('heatInfo').textContent=heatDetail(s,f);
      };
      grid.append(el);
    }
  }
  $('heatInfo').textContent=Object.keys(stats.heat).length?'Прокрутите карту по горизонтали для просмотра всех ладов.':'Пока нет данных. Ответьте на несколько карточек.';
  $('heatReset').disabled=!Object.keys(stats.heat).length;
  confirmHeat(false);
}
function confirmHeat(open){
  $('heatReset').hidden=open;
  $('heatConfirm').hidden=!open;
}
$('bookHeat').onclick=$('showHeat').onclick=()=>{renderHeat();$('heat').showModal();};
$('heatClose').onclick=()=>$('heat').close();
$('heatReset').onclick=()=>confirmHeat(true);
$('heatCancel').onclick=()=>confirmHeat(false);
$('heatErase').onclick=()=>{stats.heat={};save();renderHeat();};

// Sprint has a separate shuffled pool. Never replace the ordinary ten-card session.
function beginSprint(quick=false){
  rememberMode();
  silence();
  mode='guess';
  const topic=quick?'notes':prefs.topic;
  const pool=quick?notePool({lo:0,hi:LAST}):trainingPool();
  sprint={quick,topic,pool,queue:[],hits:0,attempts:0,end:performance.now()+60000};
  setScene('sprint','Спринт 60 сек');
  document.body.classList.add('racing');
  $('answers').classList.remove('identify');
  $('speedBar').hidden=false;
  $('sprintStart').hidden=$('personalBest').hidden=true;
  $('speedLive').hidden=$('exercise').hidden=false;
  $('tip').hidden=true;
  $('response').replaceChildren();
  $('hits').textContent='Верно · 0';
  sprintCard();
  sprint.timer=setInterval(tickSprint,100);
  tickSprint();
  scrollTopScreen();
}
function sprintCard(){
  if(!sprint.queue.length){
    sprint.queue=shuffled(sprint.pool);
    if(sprint.queue.length>1&&sprint.queue.at(-1)===card)sprint.queue.unshift(sprint.queue.pop());
  }
  card=sprint.queue.pop();
  checked=false;
  spelling=prefs.accidentals==='mix'?pick(['sharp','flat']):prefs.accidentals;
  $('detail').textContent='';
  correctAnswer=chooseQuestion(card);
  draw();
}
function tickSprint(){
  if(!sprint||sprint.done)return;
  const time=Math.max(0,Math.ceil((sprint.end-performance.now())/1000));
  $('clock').textContent=time===60?'1:00':'0:'+String(time).padStart(2,'0');
  $('clock').classList.toggle('urgent',time<=10);
  if(time>0)return;
  clearInterval(sprint.timer);
  sprint.done=true;
  const old=stats.records[sprint.topic]||0;
  const best=stats.records[sprint.topic]=Math.max(old,sprint.hits);
  save();
  $('speedLive').hidden=$('exercise').hidden=true;
  $('result').hidden=false;
  $('result').innerHTML=`<h2>Спринт завершён</h2><strong>${sprint.hits}</strong>
    <p>Верных ответов за 60 секунд</p><p class="small">Ошибок — ${sprint.attempts-sprint.hits} · ${sprint.hits>old?'Новый рекорд':'Личный рекорд'} — ${best}</p>
    <button id="retrySprint" class="primary">Ещё один спринт</button>
    <button id="returnSession" class="secondary">${sprint.quick?'В главное меню':'Вернуться к тренировке'}</button>`;
  scrollTopScreen();
}
function sprintAnswer(choice){
  if(sprint.done)return;
  if(performance.now()>=sprint.end)return tickSprint();
  const button=$('answers').querySelector(`[data-index="${answers.indexOf(choice)}"]`);
  if(!button||button.disabled)return;
  const ok=choice===correctAnswer;
  sprint.attempts++;
  recordAttempt(ok);
  save();
  if(!ok){
    button.disabled=true;
    button.classList.add('wrong');
    return;
  }
  $('hits').textContent='Верно · '+(++sprint.hits);
  sprintCard();
}
function stopSprint(){
  clearInterval(sprint.timer);
  sprint=null;
  document.body.classList.remove('racing');
  $('sprintStart').hidden=$('personalBest').hidden=false;
  $('speedLive').hidden=true;
}
function leaveSprint(){
  if(sprint.quick)return showHome();
  stopSprint();
  openPractice('guess');
}
$('sprintStart').onclick=()=>beginSprint();
$('sprintStop').onclick=leaveSprint;

function recordAttempt(ok){
  recordPositions(ok);
  stats.total++;
  if(ok)stats.correct++;
  stats.streak=ok?stats.streak+1:0;
  stats.best=Math.max(stats.best,stats.streak);
}

function record(ok){
  const gain=ok?(hinted?5:10):0;
  points+=gain;
  history.push(ok);
  const last=stats.review[card.id];
  if(!ok||hinted)stats.review[card.id]={stage:0,due:Date.now()};
  else if(last){
    if(last.stage>=3)delete stats.review[card.id];
    else stats.review[card.id]={stage:last.stage+1,due:Date.now()+[1,3,7][last.stage]*86400000};
  }
  if(identify()&&card.topic!=='notes'&&stats.review[card.id])stats.review[card.id].target=key(target);
  save();
  return gain;
}
function progress(){
  $('streak').textContent=stats.streak;
  $('points').textContent=points;
  if(run){
    $('lives').innerHTML=run.level.exam?range(EXAM_LIVES).map(i=>`<i class="${i<livesLeft()?'live':''}">${icon('heart')}</i>`).join(''):'';
    $('lives').setAttribute('aria-label',run.level.exam?'Осталось жизней — '+livesLeft():'');
  }
  const n=Math.min(deck.length,history.length+Number(!checked));
  $('counter').innerHTML=`<b>${n}</b> / ${deck.length}`;
  $('steps').innerHTML=range(deck.length).map(i=>{
    const cls=i<history.length?(history[i]?'ok':'bad'):i===history.length&&!checked?'current':'';
    return `<span class="${cls}"></span>`;
  }).join('');
}
function chooseQuestion(c,previous){
  let title,options,correct=c.kind;
  switch(c.topic){
    case 'diatonic':
      title='Какая ступень в '+NOTES[c.scaleRoot]+' мажоре?';
      correct=ROMAN[c.index];
      options=ROMAN;
      break;
    case 'voice':
      title='Куда переходит '+c.source.name+'?';
      $('detail').textContent=NOTES[c.scaleRoot]+' мажор · пунктиром показан исходный аккорд';
      correct=ROMAN[c.index];
      options=ROMAN.filter((_,i)=>i!==c.source.index);
      break;
    case 'extension':
    case 'drop2':
      title='Какой это аккорд?';
      options=Object.keys(c.topic==='drop2'?SEVENTHS:EXTENSIONS);
      break;
    case 'spread':
      title='Какое это трезвучие?';
      correct=c.kind+' · '+c.variant;
      options=['Мажор','Минор'].flatMap(kind=>INVS.slice(0,3).map(inv=>kind+' · '+inv));
      break;
    case 'notes':
      title='Какая это нота?';
      correct=noteNames()[c.root];
      options=noteNames();
      break;
    case 'tones':
      title='Какой аккорд выделен?';
      $('detail').textContent=description(c.box);
      correct=c.name;
      options=c.chords;
      break;
    case 'basic':
      title='Какой это аккорд?';
      $('detail').textContent=`${c.variant} · ${fingering(c)}`;
      correct=c.name;
      options=Object.keys(QUALITIES).map(suffix=>NOTES[c.root]+suffix);
      if(run&&!c.shape)options=openNames;
      break;
    case 'interval':
      title='Какой это интервал?';
      options=[5,6,7,12].includes(c.d)?[5,6,7,12].map(d=>INTERVALS[d]):INTERVALS;
      break;
    case 'triad':
      title='Какое это трезвучие?';
      options=[...Object.keys(TRIADS),'Увеличенное'];
      break;
    case 'caged':
      title='Какая это форма CAGED?';
      correct=c.variant;
      options=Object.keys(FORMS).map(s=>'Форма '+s);
      break;
    case 'shell':
      title='Какой это аккорд?';
      options=[...Object.keys(SHELLS),'MinMaj7'];
      break;
    case 'scale':
      title='Какая это гамма?';
      options=Object.keys(SCALES);
      break;
  }
  return showChoices(title,options,correct,previous);
}
function showChoices(title,options,correct,previous){
  $('title').textContent=title;
  answers=previous?.length===4&&new Set(previous).size===4&&previous.includes(correct)&&previous.every(a=>options.includes(a))
    ?previous:shuffled([correct,...shuffled(options.filter(s=>s!==correct)).slice(0,3)]);
  $('answers').innerHTML=answers.map((a,i)=>`<button class="choice ${a.length>12?'long':''}" data-index="${i}" aria-keyshortcuts="${i+1}">${identify()?'':`<span>${i+1}</span>`}${a}</button>`).join('');
  return correct;
}
function identifyQuestion(state){
  const candidates=run?card.points:card.points.filter(p=>mod(p.m)!==card.root);
  const preferred=state?.target??stats.review[card.id]?.target;
  const requested=card.targetDegree;
  target=run?pick(requested==null?candidates:candidates.filter(p=>degree(card,p)===requested))
    :candidates.find(p=>key(p)===preferred)??pick(candidates);
  questionType=run?'degree':state?.questionType??(prefs.questionType==='mix'
    ?['degree','note'][(mixStart+history.length)%2]:prefs.questionType);
  const isNote=questionType==='note';
  const label=d=>isNote?spell(card,d):degreeLabel(card,d);
  // Each option represents a distinct pitch class. Prefer notes from the shape.
  const answer=degree(card,target);
  const others=[...new Set(candidates.map(p=>degree(card,p)))].filter(d=>d!==answer);
  const extra=range(12).filter(d=>d!==0&&d!==answer&&!others.includes(d));
  const allowed=range(12).slice(1).map(label);
  if(card.topic==='tones'&&isNote){
    // Use the spelling of the parent key even for altered degrees.
    $('detail').textContent=description(card);
    const names=[...new Set(card.box.points.map(p=>note(card,p)))];
    return showChoices('Какая нота выделена?',names,note(card,target),state?.answers);
  }
  // Validate saved choices against all legal pitches, not a new random sample.
  const options=state?.answers?allowed:[answer,...shuffled(others),...shuffled(extra)].slice(0,4).map(label);
  const strings=['Одна струна','Соседние струны','Через струну'];
  $('detail').textContent=card.topic==='interval'?`Тоника ${NOTES[card.root]} · ${strings[card.gap]}`:description(card);
  if(card.topic==='basic')$('detail').textContent+=' · '+card.variant;
  const title=isNote?'Какая нота выделена?':'Какая ступень выделена?';
  return showChoices(title,options,label(answer),state?.answers);
}
let correctAnswer,feedback;
function showCard(state){
  silence();
  closePeek();
  if(run)prepareTask(deck[history.length]);
  if((run?deck[history.length].topic:prefs.topic)==='notes'){
    spelling=state?.feedback&&state.spelling?state.spelling:
      prefs.accidentals==='mix'?(state?.spelling??pick(['sharp','flat'])):prefs.accidentals;
  }
  feedback=state?.feedback;
  checked=Boolean(feedback);
  hinted=state?.hinted??false;
  $('response').innerHTML=$('answers').innerHTML=$('detail').textContent='';
  $('tip').hidden=!state?.tip;
  $('tip').textContent=state?.tip||'';
  $('hint').hidden=book()||!!run?.level.exam;
  $('hint').setAttribute('aria-pressed',!$('tip').hidden);
  $('clear').hidden=!book()&&!build();
  $('play').disabled=false;
  if(book()){
    bookPoints=state?.bookPoints??[...card.points];
    bookEdited=state?.bookEdited??false;
    updateBook();
  }else{
    // A checked card is already in the history until the user presses Next.
    card=deck[history.length-Number(checked)];
    if(build()){
      buildLabel='none';
      locked=['notes','tones','diatonic','voice'].includes(card.topic)?null:card.topic==='scale'?card.points[0]:card.points.find(p=>degree(card,p)===0);
      selected=state?.selected??(locked?[locked]:[]);
      $('title').textContent=card.topic==='notes'?`Отметь все ноты ${description(card)} в выбранной зоне грифа`
        :card.topic==='tones'?`Выдели внутри этого бокса ноты аккорда ${card.name}`:description(card);
      $('detail').textContent=locationText(card);
      if(card.sequence){
        $('title').innerHTML=card.sequence.map((name,i)=>i===card.step?`<mark>${name}</mark>`:name).join(' → ');
        $('detail').textContent='Аккорд '+(card.step+1)+' из '+card.sequence.length+' · '+locationText(card);
      }
      $('answers').innerHTML='<button class="secondary" id="reveal">Показать ответ</button><button class="primary" id="check"></button>';
      updateCount();
    }else if(identify()&&card.topic!=='notes')correctAnswer=identifyQuestion(state);
    else correctAnswer=chooseQuestion(card,state?.answers);
    progress();
    if(checked)renderFeedback();
  }
  $('peek').hidden=card.topic!=='interval'||book()||checked;
  draw();
  if(state?.offset!=null){
    $('track')[prefs.vertical?'scrollTop':'scrollLeft']=state.offset*geom.step;
  }
  if(run)run.cardStartedAt=performance.now();
}
function updateCount(){
  const given=locked?1:0;
  $('check').textContent=`Проверить · ${selected.length-given}/${card.points.length-given}`;
  $('check').disabled=selected.length===given;
}
function check(choice,reveal=false){
  if(sprint)return sprintAnswer(choice);
  if(checked||book()||studying())return;
  checked=true;
  const ok=!reveal&&(build()?selected.length===card.points.length&&card.points.every(p=>contains(selected,p)):choice===correctAnswer);
  if(run)recordLevel(ok);
  recordAttempt(ok);
  const gain=run?0:record(ok);
  if(run)save();
  feedback={choice,reveal,ok,gain};
  progress();
  if(run&&outOfLives()){
    silence();
    finishLevel();
    return;
  }
  renderFeedback();
  if(build())draw();
  if(card.topic==='notes'&&!build()){
    paint();
    if(ok)pluck(card.points);
  }else if(identify()){
    paint();
    playTarget();
  }else if(ok)pluck(card.points);
  $('next').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function renderFeedback(){
  const {choice,reveal,ok,gain}=feedback;
  closePeek();
  $('peek').hidden=true;
  $('hint').hidden=$('clear').hidden=$('tip').hidden=true;
  if(build()){
    $('answers').innerHTML='';
  }else $$('[data-index]').forEach((el,i)=>{
    el.disabled=true;
    if(answers[i]===correctAnswer)el.classList.add('correct');
    else if(answers[i]===choice)el.classList.add('wrong');
  });
  const title=ok?(run?'Верно!':`Верно! +${gain}`):reveal?'Ответ':'Пока неверно';
  const details=card.topic==='notes'?(build()?'Зелёные — найдены, жёлтые — пропущены, × — лишние':`${6-card.points[0].s}-я струна · лад ${card.lo}`)
    :identify()?`Нота ${note(card,target)} · Ступень ${degreeLabel(card,degree(card,target))}`
    :card.topic==='tones'?[...new Set(card.points.map(p=>note(card,p)))].join(' · ')
    :card.topic==='diatonic'?card.name+' · '+fingering(card)
    :card.topic==='voice'?'Сумма сдвигов — '+movement(card.source,card)+' · '+fingering(card)
    :card.topic==='basic'?fingering(card)
    :card.topic==='interval'?`${DEG[card.d]} · полутонов: ${card.d}`:card.points.map(p=>note(card,p)).join(' · ');
  $('response').innerHTML=`<span class="${ok?'good':'bad-text'}">${title}</span><p>${identify()&&card.topic!=='notes'?'':description(card)+' · '}${details}</p>`;
  const caption=run?(levelOver()?'Итоги уровня':'Дальше'):history.length===deck.length?'Итоги сессии':'Дальше';
  $('answers').insertAdjacentHTML('beforeend',`<button id="next" class="primary">${caption} ${icon('next')}</button>`);
}
function finish(){
  silence();
  $('exercise').hidden=true;
  $('result').hidden=false;
  $('result').innerHTML=`<h2>Сессия завершена</h2><strong>${history.filter(Boolean).length} из 10</strong>
    <p>${points} очков · Верных ответов за всё время: ${stats.correct}</p>
    <button class="primary" id="again">Ещё 10 карточек ${icon('next')}</button>`;
  scrollTopScreen();
}
// Keep modes independent. Store deck IDs, not duplicate copies of the library.
const sessions={};
const SESSION_KEY=STORE+'-tab';
function rememberMode(){
  if(scene!=='trainer'&&scene!=='book')return;
  if(!$('empty').hidden){
    sessions[mode]={topic:prefs.topic,empty:true};
    return;
  }
  const offset=(prefs.vertical?$('track').scrollTop:$('track').scrollLeft)/geom.step;
  const topic=prefs.topic;
  sessions[mode]=book()?{topic,offset,bookPoints,bookEdited,filters:{...bookState}}:{
    topic,offset,ids:deck.map(c=>c.id),history,points,feedback,hinted,
    tip:$('tip').hidden?'':$('tip').textContent,finished:!$('result').hidden,
    ...(build()?{selected}:{answers}),
    ...(identify()&&topic!=='notes'?{target:key(target),questionType,mixStart}:{})
  };
  if(topic==='notes')sessions[mode].spelling=spelling;
  sessions[mode].zone=zoneSignature();
}
function saveTab(){
  rememberMode();
  try{sessionStorage.setItem(SESSION_KEY,JSON.stringify({version:APP_VERSION,mode:lastTrainer,sessions}));}catch{}
}
function start(state){
  if(state) prefs.topic=state.topic;
  if(state?.empty||(state&&state.zone!==zoneSignature()))state=null;
  updateZoneBadge();
  const pool=trainingPool();
  const notes=prefs.topic==='notes';
  $('speedBar').hidden=mode!=='guess'||!['notes','interval'].includes(prefs.topic)||!pool.length;
  $('personalBest').textContent='Рекорд · '+(stats.records[prefs.topic]||0);
  $('topic').value=prefs.topic;
  history=state?.history??[];
  points=state?.points??0;
  $('exercise').hidden=!pool.length;
  $('empty').hidden=!!pool.length;
  $('result').hidden=true;
  $('stats').hidden=$('progress').hidden=book();
  $('restore').hidden=$('filters').hidden=$('legend').hidden=!book();
  $('labels').hidden=identify()||notes;
  $('questionTypes').hidden=!identify()||notes;
  $('answers').classList.toggle('identify',identify());
  if(identify()){
    mixStart=state?.mixStart??pick([0,1]);
    updateTypes();
  }
  $('modes').value=lastTrainer;
  if(!pool.length){
    silence();
    deck=[];
    card=null;
    checked=false;
    $('stats').hidden=$('progress').hidden=$('filters').hidden=$('restore').hidden=true;
    scrollTopScreen();
    return;
  }
  if(book()){
    if(state)Object.assign(bookState,state.filters);
    loadBook(state);
  }else{
    if(state){
      const byId=new Map((notes?pool:library[prefs.topic]).map(c=>[c.id,c]));
      deck=state.ids.map(id=>byId.get(id));
    }else deck=makeDeck(pool);
    showCard(state);
    if(state?.finished)finish();
  }
  scrollTopScreen();
}
function next(){
  if(run&&levelOver()){silence();finishLevel();}
  else if(history.length===deck.length)finish();
  else{
    showCard();
    scrollTopScreen();
  }
}

// Reference filters always offer playable shapes for the previous selections.
const bookState={root:0};
function loadBook(state){
  let pool=trainingPool();
  $('filters').innerHTML='';
  function filter(field,label,items,format){
    if(!items.includes(bookState[field]))bookState[field]=items[0];
    $('filters').insertAdjacentHTML('beforeend',`<label class="field">${label}<select data-field="${field}">${items.map((item,i)=>
      `<option value="${i}" ${item===bookState[field]?'selected':''}>${format(item)}</option>`).join('')}</select></label>`);
    $('filters').lastElementChild.querySelector('select').onchange=e=>{
      bookState[field]=items[Number(e.target.value)];
      loadBook();
    };
    pool=pool.filter(c=>c[field]===bookState[field]);
  }
  const values=field=>[...new Set(pool.map(c=>c[field]))];
  if(prefs.topic==='notes'){
    filter('root','Нота',values('root').sort((a,b)=>a-b),i=>prefs.accidentals==='mix'&&PITCH_NAMES.sharp[i]!==PITCH_NAMES.flat[i]
      ?PITCH_NAMES.sharp[i]+' / '+PITCH_NAMES.flat[i]:PITCH_NAMES[prefs.accidentals==='flat'?'flat':'sharp'][i]);
    card=pool[0];
    showCard(state);
    return;
  }
  const overlay=prefs.topic==='tones';
  const harmonic=['diatonic','voice'].includes(prefs.topic);
  const tonic=overlay||harmonic?'scaleRoot':'root';
  filter(tonic,harmonic?'Мажор':'Тоника',values(tonic).sort((a,b)=>a-b),i=>NOTES[i]);
  const kinds=values('kind');
  if(prefs.topic==='interval')kinds.sort((a,b)=>INTERVALS.indexOf(a)-INTERVALS.indexOf(b));
  if(prefs.topic==='diatonic')filter('index','Ступень',values('index').sort(),i=>ROMAN[i]);
  else if(prefs.topic==='voice')filter('change','Переход',values('change'),s=>s);
  else filter('kind','Тип',kinds,s=>s);
  const variants=values('variant');
  if(prefs.topic==='interval')variants.sort((a,b)=>a.localeCompare(b,'ru'));
  if(pool[0].stringsLabel){
    filter('stringsLabel','Струны',values('stringsLabel'),s=>s);
    filter('variant',prefs.topic==='voice'?'Обращение цели':'Обращение',values('variant').sort((a,b)=>INVS.indexOf(a)-INVS.indexOf(b)),s=>s);
  }else filter('variant',prefs.topic==='triad'?'Обращение':prefs.topic==='scale'||overlay?'Позиция':'Форма',variants,s=>s);
  pool.sort((a,b)=>a.lo-b.lo);
  const position=overlay?'boxId':'id';
  filter(position,'На грифе',values(position),id=>{
    const c=pool.find(t=>t[position]===id);
    const strings=c.topic==='triad'||c.topic==='interval'?`${group(c)} стр. · `:'';
    return strings+frets(c);
  });
  if(overlay)filter('name','Аккорд',values('name'),name=>name);
  card=pool[0];
  showCard(state);
}
function updateBook(){
  $('title').textContent=bookEdited?'Песочница':description(card);
  $('detail').textContent=bookPoints.length?bookPoints.map(p=>note(card,p)).join(' · '):'Нажимайте на струны, чтобы добавить ноты';
  if(card.topic==='basic'&&!bookEdited)$('detail').textContent=`${card.variant} · ${fingering(card)}`;
  if(card.topic==='notes'&&!bookEdited)$('detail').textContent=locationText(card);
  if(!bookEdited&&card.topic==='diatonic')$('detail').textContent=card.name+' · '+$('detail').textContent;
  if(!bookEdited&&card.topic==='voice')$('detail').textContent=card.change+' · сумма сдвигов — '+movement(card.source,card)+' · пунктиром показан исходный аккорд';
  if(card.topic==='tones'&&!bookEdited){
    $('title').textContent=card.name+' в боксе';
    $('detail').textContent=description(card.box)+' · '+[...new Set(card.points.map(p=>note(card,p)))].join(' ');
  }
  $('play').disabled=!bookPoints.length;
  $('restore').disabled=!bookEdited;
}
$('legend').innerHTML=['Тоника','Терция','Септима','Остальные'].map((s,i)=>`<span style="--dot:var(--${['red','blue','violet','green'][i]})">${s}</span>`).join('');
// Native touch scrolling on phones, click and drag for a mouse.
let drag=null, dragged=false;

const shortIntervals=['Прима','М. секунда','Б. секунда','М. терция','Б. терция','Кварта','Тритон','Квинта','М. секста','Б. секста','М. септима','Б. септима','Октава'];
function intervalDiagram(d){
  const [base]=card.points;
  // The tuning difference already includes the G to B correction.
  const offsets=range(Math.min(3,6-base.s)).map(gap=>({
    gap,delta:d-(OPEN[base.s+gap]-OPEN[base.s])
  }));
  const preferred=offsets[card.gap];
  const {gap,delta}=Math.abs(preferred.delta)<=5?preferred:
    offsets.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta))[0];
  const rows=offsets.length,cols=Math.max(5,Math.abs(delta)+1);
  const step=100/cols,x=54-delta*step/2;
  const y=i=>28+(prefs.stringOrder==='view'?1:-1)*(i-(rows-1)/2)*18;
  const shift=delta===0?'тот же лад':(delta>0?'+':'−')+Math.abs(delta)+' л.';
  return `<div class="diagram" aria-label="${INTERVALS[d]}, ${d} пт">
    <b>${shortIntervals[d]}</b>
    <svg viewBox="0 0 108 56" aria-hidden="true">
      ${range(cols+1).map(i=>`<path d="M${4+i*step} 3v50" stroke="#464658"/>`).join('')}
      ${range(rows).map(i=>`<path d="M4 ${y(i)}h100" stroke="#a6a8bc"/>`).join('')}
      <circle cx="${x}" cy="${y(0)}" r="6" fill="var(--red)"/>
      <circle cx="${x+delta*step}" cy="${y(gap)}" r="6" fill="var(--accent)"/>
    </svg>
    <span>${6-base.s-gap}-я · ${shift}</span>
  </div>`;
}
function openPeek(){
  if($('peek').hidden||!card||card.topic!=='interval')return;
  $('peekHeading').textContent='Интервалы от '+(6-card.points[0].s)+'-й струны';
  $('peekGuide').innerHTML='<b>● Опора</b> · <b>● Цель</b> · сдвиг от исходного лада';
  $('peekGrid').innerHTML=range(12).map(i=>intervalDiagram(i+1)).join('');
  $('peekOverlay').hidden=false;
  $('peek').setAttribute('aria-expanded','true');
}
function closePeek(){
  $('peekOverlay').hidden=true;
  $('peek').setAttribute('aria-expanded','false');
}
const peek=$('peek');
peek.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  e.preventDefault();
  if(peek.hasPointerCapture(e.pointerId))peek.releasePointerCapture(e.pointerId);
  openPeek();
};
peek.oncontextmenu=e=>e.preventDefault();
peek.onkeydown=e=>{
  if(e.key===' '||e.key==='Enter'){e.preventDefault();openPeek();}
};
peek.onkeyup=peek.onblur=peek.onpointerleave=closePeek;
for(const event of ['pointerup','pointercancel','blur','pagehide'])window.addEventListener(event,closePeek);
document.addEventListener('visibilitychange',closePeek);
$('track').onpointerdown=e=>{
  dragged=false;
  if(e.pointerType!=='mouse'||e.button!==0)return;
  const axis=prefs.vertical?'clientY':'clientX';
  const scroll=prefs.vertical?'scrollTop':'scrollLeft';
  drag={axis,scroll,from:e[axis],offset:$('track')[scroll]};
};
$('track').onpointermove=e=>{
  if(!drag||!e.buttons)return;
  const delta=e[drag.axis]-drag.from;
  if(!dragged&&Math.abs(delta)<5)return;
  dragged=true;
  $('track').setPointerCapture(e.pointerId);
  $('track')[drag.scroll]=drag.offset-delta;
};
window.addEventListener('pointerup',()=>{drag=null;});
window.addEventListener('pointercancel',()=>{drag=null;});
$('neck').onclick=e=>{
  if(dragged||!e.target.matches('.cell')||checked)return;
  const p=point(+e.target.dataset.s,+e.target.dataset.f);
  if(studying()){
    const hit=contains(card.points,p);
    if(hit)togglePoint(selected,p);
    updateStudy(!hit);
  }else if(book()){
    togglePoint(bookPoints,p);bookEdited=true;
    bookPoints.sort((a,b)=>a.m-b.m);
    updateBook();
  }else if(build()){
    if(!locked||key(p)!==key(locked))togglePoint(selected,p);
    updateCount();
  }
  paint();pluck([p]);
};
$('clear').onclick=()=>{
  if(studying()){selected=[];updateStudy();}
  else if(book()){bookPoints=[];bookEdited=true;updateBook();}
  else{selected=locked?[locked]:[];updateCount();}
  paint();
};
$('restore').onclick=()=>showCard();
$('answers').onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn||btn.disabled)return;
  if(btn.id==='next')next();
  else if(btn.id==='check'||btn.id==='reveal')check(null,btn.id==='reveal');
  else if(btn.dataset.index!==undefined)check(answers[+btn.dataset.index]);
};
$('result').onclick=e=>{
  if(e.target.closest('#again'))start();
  if(e.target.closest('#retrySprint'))beginSprint(sprint.quick);
  if(e.target.closest('#returnSession'))leaveSprint();
};
$('hint').onclick=()=>{
  hinted=true;
  const missing=build()&&card.points.find(p=>!contains(selected,p));
  $('tip').textContent=hintText(card)+(missing?` Добавьте: ${6-missing.s}-я струна, лад ${missing.f}.`:'');
  $('tip').hidden=!$('tip').hidden;
  $('hint').setAttribute('aria-pressed',!$('tip').hidden);
};
$('play').onclick=()=>{
  if(!prefs.sound){prefs.sound=true;soundUI();save();}
  if($('play').classList.contains('playing'))silence();
  else if(identify()&&card.topic!=='notes')playTarget(true);
  else pluck(book()?bookPoints:card.points,true);
};
$('sound').onclick=()=>{prefs.sound=!prefs.sound;silence();soundUI();save();};
$('rotate').onclick=()=>{prefs.vertical=!prefs.vertical;save();draw();};
$$('[data-label]').forEach(el=>el.onclick=()=>{
  if(build()||studying())buildLabel=el.dataset.label;
  else{prefs.label=el.dataset.label;save();}
  paint();
});
function updateTypes(){
  $$('[data-type]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.type===prefs.questionType));
}
$$('[data-type]').forEach(el=>el.onclick=()=>{
  if(prefs.questionType===el.dataset.type)return;
  prefs.questionType=el.dataset.type;
  save();
  updateTypes();
  if(!checked){
    correctAnswer=identifyQuestion({target:key(target)});
    paint();
  }
});
$('modes').onchange=e=>openPractice(e.target.value);
$('topic').innerHTML=Object.entries(TOPICS).map(([id,t])=>`<option value="${id}">${t}</option>`).join('');
$('topic').value=prefs.topic;
$('topic').onchange=e=>{prefs.topic=e.target.value;save();start();};
$('settings').onclick=()=>{
  $('soundOption').checked=prefs.sound;
  $('stringOrder').value=prefs.stringOrder;
  $('restart').textContent='Заново · '+$('modes').querySelector('[value="'+lastTrainer+'"]').textContent;
  $('accidentals').value=prefs.accidentals;
  $('highlightRoot').checked=prefs.highlightRoot;
  $('intervalFamily').value=prefs.family;
  $('distance').value=prefs.distance;
  $('history').innerHTML=Object.entries({
    'Карточек':stats.total,'Верных ответов':stats.correct,'Лучшая серия':stats.best,
    'Спринт · Ноты':stats.records.notes||0,'Спринт · Интервалы':stats.records.interval||0,
    'На повторении':Object.keys(stats.review).length
  }).map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('');
  $('panel').showModal();
};
$('close').onclick=()=>$('panel').close();
$('restart').onclick=()=>$('panel').close('restart');
$('panel').onclose=()=>{
  prefs.sound=$('soundOption').checked;
  prefs.stringOrder=$('stringOrder').value;
  soundUI();
  prefs.accidentals=$('accidentals').value;
  const changed=prefs.family!==$('intervalFamily').value||prefs.distance!==+$('distance').value;
  prefs.family=$('intervalFamily').value;prefs.distance=+$('distance').value;
  prefs.highlightRoot=$('highlightRoot').checked;
  if(changed)for(const name of ['guess','build','identify']){
    if(sessions[name]?.topic==='interval')delete sessions[name];
  }
  save();
  if($('panel').returnValue==='restart'){
    prefs.topic=sessions[lastTrainer]?.topic??prefs.topic;
    delete sessions[lastTrainer];
    openPractice(lastTrainer);
  }
  $('panel').returnValue='';
};
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||!card||$('exercise').hidden||e.target.tagName==='SELECT'||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  if((mode==='guess'||identify())&&!checked&&/^[1-4]$/.test(e.key))check(answers[+e.key-1]);
  if(e.key==='Enter'&&checked&&e.target.tagName!=='BUTTON'){e.preventDefault();next();}
});
$('preview').onclick=()=>{
  const enabled=document.body.classList.toggle('preview');
  $('preview').setAttribute('aria-pressed',enabled);
  scrollTopScreen();
};
let screenWidth;
new ResizeObserver(([entry])=>{
  const width=entry.contentRect.width;
  if(width!==screenWidth&&!$('exercise').hidden)draw();
  screenWidth=width;
}).observe($('screen'));
$('version').textContent='v'+APP_VERSION;
soundUI();
try{
  const tab=JSON.parse(sessionStorage.getItem(SESSION_KEY));
  if([APP_VERSION,'1.7.1','1.7.0','1.6.2','1.6.1','1.6.0','1.5.1','1.5.0','1.4.0','1.3.1','1.3.0','1.2.1','1.2.0','1.1.2','1.1.1','1.1.0','1.0.2'].includes(tab?.version)){
    for(const state of Object.values(tab.sessions))state.zone??=zoneSignature({lo:0,hi:LAST});
    if(['guess','build','identify'].includes(tab.mode))lastTrainer=tab.mode;
    Object.assign(sessions,tab.sessions);
  }
}catch{}
showHome();
window.addEventListener('pagehide',saveTab);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveTab();});
