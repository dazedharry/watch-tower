(function(){
"use strict";
const SITE=window.SITE;
const TZ="Europe/London";
const partsFmt=new Intl.DateTimeFormat("en-GB",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function ukParts(d){const o={};partsFmt.formatToParts(d).forEach(p=>{o[p.type]=p.value});return {day:`${o.year}-${o.month}-${o.day}`,hour:+o.hour,min:+o.minute};}
const F=(opts)=>new Intl.DateTimeFormat("en-GB",Object.assign({timeZone:TZ},opts));
const dayLabelFmt=F({weekday:"short",day:"numeric",month:"short"});
const shortFmt=F({day:"numeric",month:"short"});
const longDayFmt=F({weekday:"long"});
const shortDayFmt=F({weekday:"short"});
const timeFmt=F({hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const dateTimeFmt=F({weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const noon=d=>new Date(d+"T12:00:00Z");
const dayLabel=d=>dayLabelFmt.format(noon(d));
const shortLabel=d=>shortFmt.format(noon(d));
const dayName=d=>longDayFmt.format(noon(d));
function shiftDay(d,n){const x=noon(d);x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);}
function wdayMon0(d){return (noon(d).getUTCDay()+6)%7;}
const WD=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function isoWeek(d){const x=noon(d),t=new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate()));const dn=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-dn);const y0=new Date(Date.UTC(t.getUTCFullYear(),0,1));return Math.ceil(((t-y0)/864e5+1)/7);}

const SLUG_OF={};
function hash(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h;}
function colourOf(label){const slug=SLUG_OF[label]||label.toLowerCase();let i=(SITE.order||[]).indexOf(slug);if(i<0)i=hash(slug)%12;return `var(--c${i%12})`;}
function safeHref(u){return /^https?:\/\//i.test(u)?u:"#";}
function h(tag,attrs,...kids){
  const el=document.createElement(tag);
  for(const k in (attrs||{})){if(k==="class")el.className=attrs[k];else if(k==="text")el.textContent=attrs[k];else if(k==="style")el.setAttribute("style",attrs[k]);else el.setAttribute(k,attrs[k]);}
  kids.flat().forEach(c=>{if(c!=null)el.append(c.nodeType?c:document.createTextNode(c));});
  return el;
}
function svg(tag,attrs){const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const k in (attrs||{}))e.setAttribute(k,attrs[k]);return e;}
const $=id=>document.getElementById(id);
function clear(el){while(el.firstChild)el.removeChild(el.firstChild);}
const sum=a=>a.reduce((x,y)=>x+y,0);
const pct=(n,t)=>t?Math.round(n/t*100):0;
const hh=n=>String(n).padStart(2,"0")+":00";
const plural=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
function rich(el,parts){clear(el);parts.forEach(x=>el.append(typeof x==="string"?document.createTextNode(x):h("b",{text:x.b})));}

const STOP=new Set("the a an and or but of to in on at for with from by as is are was were be been it its this that these those he she they his her their him them you your we our i my me not no after before over under into out up down off new says say said will would could can may just more most than then now how why what when who whom which about back first one two three amid against during while also still all any get gets got has have had having do does did doing here there very much many some such only own same so too if ever even again once until because between through above below further both each other few nor story".split(" "));
function tokens(t){return t.toLowerCase().replace(/[’']s\b/g,"").replace(/[^a-z0-9£$%\s-]/g," ").split(/\s+/).filter(Boolean);}
function termsOf(title){
  const raw=tokens(title),set=new Set(raw.filter(t=>!STOP.has(t)&&t.length>2));
  for(let i=0;i<raw.length-1;i++){const a=raw[i],b=raw[i+1];if(!STOP.has(a)&&!STOP.has(b)&&a.length>2&&b.length>2)set.add(a+" "+b);}
  return set;
}

let DATA=null,ALL=[],today="",observed=false;

function enrich(raw){
  return raw.map(s=>{
    const d=new Date(s.published),p=ukParts(d);
    const label=s.category_label||s.category||"Other";
    SLUG_OF[label]=s.category||label.toLowerCase();
    const authorList=(s.authors&&s.authors.length)?s.authors:(s.author?[s.author]:[]);
    return Object.assign({},s,{date:d,day:p.day,hourF:p.hour+p.min/60,hour:p.hour,section:label,authorList});
  });
}

function build(){
  const now=new Date(),pn=ukParts(now);today=pn.day;
  const C={now,today,nowHourF:pn.hour+pn.min/60,byDay:{}};
  ALL.forEach(s=>{(C.byDay[s.day]=C.byDay[s.day]||[]).push(s);});
  C.earliest=ALL.length?ALL[ALL.length-1].day:today;
  C.archiveDays=Math.round((noon(today)-noon(C.earliest))/864e5)+1;
  C.comp=[];for(let d=shiftDay(C.earliest,1);d<today;d=shiftDay(d,1))C.comp.push(d);
  let W=C.comp.slice(-7);C.partial=false;
  if(!W.length){W=[today];C.partial=true;}
  C.W=W;C.wStories=W.flatMap(d=>C.byDay[d]||[]);
  C.total=C.wStories.length;C.perDay=C.total/W.length;
  C.cat={};C.wStories.forEach(s=>{C.cat[s.section]=(C.cat[s.section]||0)+1;});
  C.cats=Object.keys(C.cat).sort((a,b)=>C.cat[b]-C.cat[a]);
  C.allCats=[...new Set(ALL.map(s=>s.section))].sort((a,b)=>(C.cat[b]||0)-(C.cat[a]||0));
  C.dayCounts=W.map(d=>(C.byDay[d]||[]).length);
  const mx=Math.max(...C.dayCounts),mn=Math.min(...C.dayCounts);
  C.busiest=W[C.dayCounts.indexOf(mx)];C.busiestN=mx;
  C.quietest=W[C.dayCounts.indexOf(mn)];C.quietestN=mn;
  C.hours=Array(24).fill(0);C.wStories.forEach(s=>{C.hours[s.hour]++;});
  C.peak=C.hours.indexOf(Math.max(...C.hours));
  C.core=sum(C.hours.slice(8,18));
  C.authors={};C.wStories.forEach(s=>s.authorList.forEach(a=>{C.authors[a]=(C.authors[a]||0)+1;}));
  C.hasAuthors=ALL.some(s=>s.authorList.length);
  C.keywords={};C.wStories.forEach(s=>(s.keywords||[]).forEach(k=>{C.keywords[k]=(C.keywords[k]||0)+1;}));
  return C;
}

function periodWords(C){
  if(C.partial)return "today so far";
  const last=C.W[C.W.length-1];
  return C.W.length===7?`the seven days to ${longDate(last)}`:`the ${plural(C.W.length,"full day")} on record`;
}
function longDate(d){return F({day:"numeric",month:"long"}).format(noon(d));}

function renderStatus(C){
  const gen=new Date(DATA.generated_at),ageH=(C.now-gen)/36e5,st=$("status");
  st.textContent=`Updated ${dateTimeFmt.format(gen)}`+(ageH>8?` · no update for ${Math.floor(ageH)} hours`:"");
  st.className="status"+(ageH>8?" stale":"");
}

function renderCover(C){
  const last=C.W[C.W.length-1],first=C.W[0];
  $("kicker").textContent=C.partial?"Watch Tower · Today so far":`Watch Tower · Week ${isoWeek(last)} · ${shortLabel(first)} to ${shortLabel(last)}`;
  const top=C.cats[0],sec=C.cats[1];
  const parts=[];
  if(!C.total){rich($("standfirst"),["The archive has no full day yet. Check back tomorrow for the first chapter of the week."]);}
  else{
    parts.push("Across ",periodWords(C),", ",SITE.name," published ",{b:plural(C.total,"article")},C.W.length>1?`, about ${Math.round(C.perDay)} a day. `:". ");
    parts.push({b:top}," led with ",pct(C.cat[top],C.total)+"%");
    if(sec)parts.push(", followed by ",{b:sec}," at ",pct(C.cat[sec],C.total)+"%");
    parts.push(". ");
    if(C.W.length>1)parts.push(dayName(C.busiest)," was the loudest day, and the day builds towards ",hh(C.peak),". ");
    else parts.push("The day builds towards ",hh(C.peak),". ");
    const ba=Object.entries(C.authors).sort((a,b)=>b[1]-a[1])[0];
    if(ba&&ba[1]>=3)parts.push({b:ba[0]}," was the most published byline, with ",plural(ba[1],"piece"),".");
    if(C.archiveDays<8)parts.push(" The archive is still young, so this picture sharpens day by day.");
    rich($("standfirst"),parts);
  }
  const cs=$("cover-stats");clear(cs);
  const stats=[[String(C.total),C.partial?"articles so far today":`articles in ${C.W.length===7?"seven days":plural(C.W.length,"day")}`],
    [shortDayFmt.format(noon(C.busiest)),`busiest day · ${plural(C.busiestN,"article")}`],
    [hh(C.peak),"peak hour · UK time"]];
  stats.forEach(([v,l])=>cs.append(h("div",{class:"cstat"},h("b",{text:v}),h("span",{text:l}))));
}

function renderRhythm(C){
  const legend=$("legend");clear(legend);
  C.cats.forEach(c=>legend.append(h("span",{},h("i",{class:"sw",style:`background:${colourOf(c)}`}),c)));
  const box=$("ribbons");clear(box);
  const rows=[today].concat(C.W.slice().reverse().filter(d=>d!==today));
  rows.forEach((d,i)=>{
    const list=C.byDay[d]||[],track=h("div",{class:"ribbon"});
    list.forEach(s=>{
      const a=h("a",{href:safeHref(s.link),target:"_blank",rel:"noopener",style:`left:calc(${(s.hourF/24*100).toFixed(3)}% - 2px);background:${colourOf(s.section)}`,"aria-label":`${timeFmt.format(s.date)} ${s.section}: ${s.title}`});
      const show=()=>{const cap=$("caption");clear(cap);cap.append(h("strong",{text:s.title}),h("br"),h("small",{text:`${timeFmt.format(s.date)} · ${s.section}${s.author?" · "+s.author:""}`}));};
      a.addEventListener("mouseenter",show);a.addEventListener("focus",show);track.append(a);
    });
    if(d===today)track.append(h("div",{class:"now",style:`left:${(C.nowHourF/24*100).toFixed(2)}%`,"aria-hidden":"true"}));
    const isPeak=!C.partial&&C.W.length>1&&d===C.busiest;
    const n=h("div",{class:"n"},String(list.length));if(isPeak)n.append(h("small",{text:"busiest"}));
    box.append(h("div",{class:"ribbon-row"},h("div",{class:"d",text:d===today?"Today":dayLabel(d)}),track,n));
  });
  const axis=$("axis");clear(axis);
  [0,6,12,18,24].forEach(hr=>axis.append(h("span",{style:`left:${hr/24*100}%`,text:String(hr).padStart(2,"0")})));

  // heatmap
  const grid=$("heat"),cap=$("heat-cap");clear(grid);
  const comp=C.comp;
  if(comp.length<3){
    grid.className="";grid.append(h("div",{class:"empty",text:`A typical week needs at least three full days of archive, and there ${comp.length===1?"is":"are"} ${comp.length} so far. This figure fills in as days pass.`}));
    rich(cap,[]);cap.append(h("b",{text:"Fig. 2"}),"The typical week, hour by hour, arrives once the archive grows.");
    return;
  }
  grid.className="heat";
  const occ=Array(7).fill(0),cnt=Array.from({length:7},()=>Array(24).fill(0));
  comp.forEach(d=>{const w=wdayMon0(d);occ[w]++;(C.byDay[d]||[]).forEach(s=>{cnt[w][s.hour]++;});});
  let max=0;const val=cnt.map((r,w)=>r.map(c=>{const v=occ[w]?c/occ[w]:null;if(v!=null&&v>max)max=v;return v;}));
  grid.append(h("div"));
  for(let hr=0;hr<24;hr++)grid.append(h("div",{class:"hl",text:hr%6===0?String(hr).padStart(2,"0"):""}));
  WD.forEach((name,w)=>{
    grid.append(h("div",{class:"rl",text:name}));
    for(let hr=0;hr<24;hr++){
      const v=val[w][hr];
      const cell=h("div",{class:"c"+(v==null?" empty":""),title:v==null?`${name} ${hr}:00, no full day yet`:`${name} ${hh(hr)}, average ${v.toFixed(1)} articles`});
      if(v!=null)cell.setAttribute("style",`--a:${max?(0.05+0.95*v/max).toFixed(2):0}`);
      grid.append(cell);
    }
  });
  clear(cap);cap.append(h("b",{text:"Fig. 2"}),`A typical week, hour by hour, averaged over ${plural(comp.length,"full day")}. Darker squares are busier.`+(comp.length<28?" An early reading that firms up as weeks accumulate.":""));
}

function spark(C,cat){
  const days=[];for(let i=13;i>=0;i--)days.push(shiftDay(today,-i));
  const v=days.map(d=>(C.byDay[d]||[]).filter(s=>s.section===cat).length),m=Math.max(1,...v);
  const el=svg("svg",{class:"spark",width:"84",height:"24",viewBox:"0 0 84 24","aria-hidden":"true"});
  v.forEach((x,i)=>{const hgt=Math.max(x?2:0,x/m*22);el.append(svg("rect",{x:i*6,y:24-hgt,width:4,height:hgt,fill:colourOf(cat),opacity:i===13?.5:1}));});
  return el;
}

function renderMix(C){
  const strip=$("strip");clear(strip);
  C.cats.forEach(c=>strip.append(h("div",{style:`flex:${C.cat[c]} 1 0;background:${colourOf(c)}`,title:`${c}: ${C.cat[c]}`})));
  const rows=$("mix-rows");clear(rows);
  const maxShare=C.cats.length?C.cat[C.cats[0]]/C.total:0;
  C.cats.forEach(c=>{
    const share=C.cat[c]/C.total;
    rows.append(h("div",{class:"mrow"},
      h("div",{class:"pct"},String(Math.round(share*100)),h("small",{text:"%"})),
      h("div",{},
        h("div",{class:"nm"},h("i",{class:"sw",style:`background:${colourOf(c)}`}),c),
        h("div",{class:"bar"},h("i",{style:`width:${(share/maxShare*100).toFixed(1)}%;background:${colourOf(c)}`})),
        h("div",{class:"meta"},h("span",{text:`${plural(C.cat[c],"article")} · ${(C.cat[c]/C.W.length).toFixed(1)} a day`}),spark(C,c)))));
  });
  // daily bars, 14 days
  const list=[];for(let i=13;i>=0;i--)list.push(shiftDay(today,-i));
  const counts=list.map(d=>(C.byDay[d]||[]).length),max=Math.max(1,...counts);
  const bars=$("bars");clear(bars);const bl=$("barlabels");clear(bl);
  list.forEach(d=>{
    const l=C.byDay[d]||[],col=h("div",{class:"dbar",title:`${dayLabel(d)}: ${l.length} articles`});
    const cc={};l.forEach(s=>{cc[s.section]=(cc[s.section]||0)+1;});
    C.allCats.forEach(c=>{if(cc[c])col.append(h("div",{style:`height:${(cc[c]/max*180).toFixed(1)}px;background:${colourOf(c)}`,title:`${c}: ${cc[c]}`}));});
    if(l.length)col.append(h("span",{class:"tot",text:String(l.length)}));
    bars.append(col);
    bl.append(h("span",{style:d===today?"font-weight:800;color:var(--ink)":"",text:String(+d.slice(8))}));
  });
  const cap=$("daily-cap");clear(cap);cap.append(h("b",{text:"Fig. 4"}),`Articles per day, ${shortLabel(list[0])} to today, by category. Today and the first day of the archive are partial.`);
}

function renderVoices(C){
  const list=$("voices-list");clear(list);
  const useAuthors=C.hasAuthors;
  $("h3").textContent=useAuthors?"The voices":"The subjects";
  document.querySelectorAll('[data-ch="voices"]').forEach(a=>a.textContent="III "+(useAuthors?"Voices":"Subjects"));
  document.querySelectorAll('.next[href="#voices"]').forEach(a=>a.textContent="Next: "+(useAuthors?"the voices":"the subjects")+" →");
  $("voices-deck").textContent=useAuthors?"Who made it":"What it is about";
  const entries=Object.entries(useAuthors?C.authors:C.keywords).sort((a,b)=>b[1]-a[1]).slice(0,10);
  const pick=v=>{$("q").value=v;applyFilters();$("contents").scrollIntoView({behavior:"smooth"});};
  const note=$("note3");
  if(!entries.length){list.append(h("div",{class:"empty",text:"Nothing to rank yet. This chapter fills in as articles arrive."}));note.textContent="Nothing to rank yet.";}
  else{
    const mx=entries[0][1];
    entries.forEach(([name,c],i)=>{
      const b=h("button",{type:"button",text:name});b.addEventListener("click",()=>pick(name));
      list.append(h("div",{class:"vrow",style:`--w:${(c/mx*100).toFixed(0)}%`},h("span",{class:"rk",text:String(i+1)}),b,h("span",{class:"ct",text:String(c)})));
    });
    if(useAuthors){
      const all=Object.values(C.authors),tot=sum(all),top3=sum(Object.values(C.authors).sort((a,b)=>b-a).slice(0,3));
      note.textContent=`${plural(all.length,"byline")} wrote for ${SITE.name} in this period. The top three account for ${pct(top3,tot)}% of bylined work.`;
    }else{
      const ks=entries.slice(0,3).map(e=>e[0]);
      note.textContent=`This feed carries no bylines, so its keywords tell the story. ${ks.slice(0,-1).join(", ")}${ks.length>1?" and ":""}${ks[ks.length-1]} come up most.`;
    }
  }
  $("voices-cap").replaceChildren(h("b",{text:"Fig. 5"}),useAuthors?"Bylines ranked by articles in the period. Select a name to see their stories.":"Feed keywords ranked by use. Select one to see the stories.");
}

function renderWords(C){
  const box=$("wordcloud");clear(box);
  const tc={};C.wStories.forEach(s=>termsOf(s.title).forEach(t=>{tc[t]=(tc[t]||0)+1;}));
  let terms=Object.entries(tc).filter(([,c])=>c>=2);
  const pairs=terms.filter(([t])=>t.includes(" "));
  terms=terms.filter(([t,c])=>t.includes(" ")||!pairs.some(([p,pc])=>p.split(" ").includes(t)&&pc===c)).sort((a,b)=>b[1]-a[1]||b[0].length-a[0].length).slice(0,30);
  const note=$("note4");
  if(terms.length<5){box.append(h("div",{class:"empty",text:"Not enough repeated words yet. This chapter fills in as headlines accumulate."}));note.textContent="Not enough repeated words yet.";return;}
  note.textContent=`“${terms[0][0]}” appears in ${plural(terms[0][1],"headline")}, the most of any word or pair in this period.`;
  const mx=terms[0][1],mn=terms[terms.length-1][1];
  const ink=[0,1,2,3,4,6,7,9,10];
  const shuffled=terms.slice().sort((a,b)=>hash(a[0])-hash(b[0]));
  shuffled.forEach(([t,c],i)=>{
    const size=1.2+((c-mn)/((mx-mn)||1))*3.8;
    const b=h("button",{type:"button",class:t.includes(" ")?"pair":"",style:`font-size:${size.toFixed(2)}rem;color:var(--c${ink[hash(t)%ink.length]})`,title:`${c} headlines`,text:t});
    b.addEventListener("click",()=>{$("q").value=t;applyFilters();$("contents").scrollIntoView({behavior:"smooth"});});
    box.append(b);
  });
}

function renderNotes(C){
  if(!C.total){$("note1").textContent="No full day in the archive yet.";$("note2").textContent="The mix appears after the first full day.";}
  else{
    let t;
    if(C.W.length>1){
      t=`${dayName(C.busiest)} carried the most weight with ${plural(C.busiestN,"article")}`;
      if(C.quietest!==C.busiest)t+=`, and ${dayName(C.quietest)} was the quietest with ${C.quietestN}`;
      t+=`. ${pct(C.core,C.total)}% of the output lands between 08:00 and 18:00, and the day builds towards ${hh(C.peak)}.`;
    }else t=`${plural(C.total,"article")} so far, building towards ${hh(C.peak)}. The shape of the week arrives after a few full days.`;
    $("note1").textContent=t;
    const top=C.cats[0],sec=C.cats[1],low=C.cats[C.cats.length-1];
    let m=sec?`${top} and ${sec} together make up ${pct(C.cat[top]+C.cat[sec],C.total)}% of the period. ${low} is the quietest voice at ${pct(C.cat[low],C.total)}%.`:`${top} is the only category so far.`;
    const pw0=shiftDay(C.W[0],-7);
    if(C.W.length===7&&pw0>=shiftDay(C.earliest,1)){
      const pd=[];for(let i=0;i<7;i++)pd.push(shiftDay(pw0,i));
      const ps=pd.flatMap(d=>C.byDay[d]||[]),pt=ps.length,pc=ps.filter(s=>s.section===top).length;
      const diff=Math.round(C.cat[top]/C.total*100)-pct(pc,pt);
      if(pt&&diff!==0)m+=` ${top} is ${diff>0?"up":"down"} ${Math.abs(diff)} point${Math.abs(diff)===1?"":"s"} on the week before.`;
    }
    $("note2").textContent=m;
  }
  $("note5").textContent=`${ALL.length} articles since ${dayLabel(C.earliest)}, newest first. Search by headline, byline or keyword.`;
}

function applyFilters(){
  const q=$("q").value.trim().toLowerCase(),sec=$("sec").value;
  const rows=ALL.filter(s=>(!sec||s.section===sec)&&(!q||(s.title+" "+(s.author||"")+" "+(s.summary||"")+" "+(s.keywords||[]).join(" ")).toLowerCase().includes(q)));
  const box=$("latest");clear(box);
  rows.slice(0,60).forEach(s=>{
    box.append(h("div",{class:"story"},
      h("time",{datetime:s.published,text:s.day===today?timeFmt.format(s.date):shortLabel(s.day)}),
      h("div",{},h("h3",{},h("a",{href:safeHref(s.link),target:"_blank",rel:"noopener",text:s.title})),
        h("p",{},h("i",{class:"sw",style:`background:${colourOf(s.section)};width:9px;height:9px`}),s.section,s.author?h("em",{text:"by "+s.author}):null))));
  });
  if(!rows.length)box.append(h("div",{class:"empty",text:"No stories match."}));
  $("latest-sub").textContent=`Showing ${Math.min(60,rows.length)} of ${rows.length} matching articles.`;
}

function renderFilters(C){
  const sel=$("sec"),keep=sel.value;clear(sel);
  sel.append(h("option",{value:"",text:"All categories"}));C.allCats.forEach(c=>sel.append(h("option",{value:c,text:c})));sel.value=keep;
}

function renderAbout(C){
  const dl=$("about-facts");clear(dl);
  const feeds=(DATA.feeds&&DATA.feeds.length)?DATA.feeds:[];
  const fe=h("dd");feeds.forEach((u,i)=>{if(i)fe.append(", ");fe.append(h("a",{href:safeHref(u),target:"_blank",rel:"noopener",text:u.replace(/^https?:\/\//,"")}));});
  [["Source",fe],["Collected","Automatically, about every hour"],["Archive",`${ALL.length} articles since ${dayLabel(C.earliest)}`],["Last update",dateTimeFmt.format(new Date(DATA.generated_at))+" UK time"],["Times","UK time throughout"]]
   .forEach(([k,v])=>{dl.append(h("dt",{text:k}));dl.append(typeof v==="string"?h("dd",{text:v}):v);});
}

function observe(){
  if(observed||!("IntersectionObserver" in window))return;observed=true;
  const links={};document.querySelectorAll(".chapters a").forEach(a=>{links[a.dataset.ch]=a;});
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){Object.values(links).forEach(a=>a.classList.remove("cur"));const l=links[e.target.id];if(l)l.classList.add("cur");}}),{rootMargin:"-45% 0px -50% 0px"});
  ["rhythm","mix","voices","words","contents"].forEach(id=>{const el=$(id);if(el)io.observe(el);});
}

function render(){
  const C=build();
  renderStatus(C);renderCover(C);renderRhythm(C);renderMix(C);renderVoices(C);renderWords(C);renderNotes(C);renderFilters(C);applyFilters();renderAbout(C);observe();
}

async function load(){
  try{
    const res=await fetch(`data/${SITE.id}.json`,{cache:"no-store"});
    if(!res.ok)throw new Error("HTTP "+res.status);
    DATA=await res.json();ALL=enrich(DATA.stories||[]);
    if(!ALL.length)throw new Error("empty");
    $("err").hidden=true;$("main").hidden=false;render();
  }catch(e){
const err=$("err");err.hidden=false;$("main").hidden=true;$("status").textContent="No data";clear(err);
    err.append(h("p",{text:"The article archive could not be loaded."}),
      h("p",{},"Run ",h("code",{text:"python fetch_feeds.py"})," first. When viewing locally, serve the docs folder with ",h("code",{text:"python -m http.server --directory docs"})," because browsers block file loading from a file address."));
  }
}
$("q").addEventListener("input",applyFilters);$("sec").addEventListener("change",applyFilters);
load();setInterval(load,15*60*1000);
})();
