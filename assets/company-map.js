(() => {
 'use strict';
 const {cities,companies}=window.portfolioLocations;
 const selector=document.getElementById('global-company');
 const details=document.getElementById('global-company-detail');
 const markerHost=document.getElementById('global-markers');
 const svg=document.getElementById('global-leaders');
 const mapped=companies.filter(c=>c.city);
 const countries=new Set(mapped.map(c=>cities[c.city][1]));
 const groups=new Map();
 mapped.forEach(c=>{if(!groups.has(c.city))groups.set(c.city,[]);groups.get(c.city).push(c);});
 const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;};
 const stats=document.getElementById('global-stats');
 [[companies.length,'Organizations'],[countries.size,'Countries mapped'],[groups.size,'Locations']].forEach(([n,label])=>{const box=node('div');box.append(node('strong',String(n)),node('span',label));stats.append(box);});
 companies.forEach((c,i)=>{const option=node('option',c.name+(c.city?'':' — location pending'));option.value=i;selector.append(option);});
 // Leaders separate neighboring city controls while retaining exact city anchors.
 const offsets={por:[-20,-28],sf:[-32,0],la:[-6,24],aus:[-22,18],wood:[20,14],va:[32,-4],nc:[30,28],mex:[-6,32]};
 const pins=new Map();
 for(const [key,list] of groups){
   const [city,country,lon,lat]=cities[key];
   const x=(lon+180)/360*1000,y=(90-lat)/180*500;
   const [dx,dy]=offsets[key]||[0,0];
   const line=document.createElementNS('http://www.w3.org/2000/svg','line');
   Object.entries({x1:x,y1:y,x2:x+dx,y2:y+dy,stroke:'#7eafe6','stroke-opacity':'.6','stroke-width':1}).forEach(([k,v])=>line.setAttribute(k,v));svg.append(line);
   const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
   Object.entries({cx:x,cy:y,r:2,fill:'#8dc4ff'}).forEach(([k,v])=>dot.setAttribute(k,v));svg.append(dot);
   const pin=node('button',list.length>1?String(list.length):'',`global-pin${list.length>1?' has-count':''}`);
   pin.type='button';pin.style.left=(x+dx)/10+'%';pin.style.top=(y+dy)/5+'%';
   const label=`${city===country?country:city+', '+country}: ${list.map(c=>c.name).join(', ')}`;
   pin.setAttribute('aria-label',label);pin.setAttribute('aria-pressed','false');pin.title=label;
   pin.addEventListener('click',()=>show(companies.indexOf(list[0])));markerHost.append(pin);pins.set(key,pin);
 }
 function show(index){
   const c=companies[index];selector.value=index;details.replaceChildren();
   const logo=node('img',null,'global-detail-logo');logo.src=c.logo;logo.alt=c.name;
   details.append(logo,node('h3',c.name),node('p',c.industry,'global-industry'));
   pins.forEach((pin,key)=>pin.setAttribute('aria-pressed',String(key===c.city)));
   if(c.city){
     const activePin=pins.get(c.city);
     const mapScroll=document.querySelector('.global-map-scroll');
     mapScroll.scrollTo({left:Math.max(0,activePin.offsetLeft-mapScroll.clientWidth/2),behavior:'auto'});
     const [city,country,,,precision='city']=cities[c.city];details.append(node('p',city===country?country:`${city} · ${country}`,'global-location'),node('p',`${c.basis} · Approximate ${precision} location`,'global-basis'));
     const peers=groups.get(c.city).filter(peer=>peer!==c);
     if(peers.length){details.append(node('p','Also in this city','global-basis'));const row=node('div',null,'global-city-peers');peers.forEach(peer=>{const b=node('button',peer.name,'global-city-company');b.type='button';b.addEventListener('click',()=>show(companies.indexOf(peer)));row.append(b);});details.append(row);}
   } else { details.append(node('p','Location to be confirmed','global-location'),node('p','This organization is part of the portfolio. Its office location has not been confirmed yet.','global-basis')); }
 }
 selector.addEventListener('change',()=>show(Number(selector.value)));show(0);
})();
