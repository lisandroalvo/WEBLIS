(() => {
const root=document.querySelector('.skills-explorer'); if(!root)return;
const data=[["Figma", "design", "Map user journeys, design interfaces, and connect screens into interactive prototypes.", "User flows \u00b7 UI design \u00b7 Design systems"], ["Adobe XD", "design", "Explore interface concepts and maintain existing XD prototypes.", "Wireframes \u00b7 Interactive prototypes"], ["Illustrator", "visual", "Create vector artwork that stays sharp across screens and brand touchpoints.", "Icons \u00b7 Brand assets \u00b7 Vector illustrations"], ["Photoshop", "visual", "Prepare and refine imagery for websites, products, and campaigns.", "Image editing \u00b7 Composites \u00b7 Digital assets"], ["After Effects", "visual", "Use motion to explain an idea and give digital experiences more personality.", "Motion graphics \u00b7 Product demos"], ["Procreate", "visual", "Explore visual directions through sketches and custom illustrations.", "Concept sketches \u00b7 Illustration"], ["HTML", "web", "Build the structure of a website with clear, semantic content.", "Page structure \u00b7 Accessible markup"], ["CSS", "web", "Turn designs into responsive layouts that adapt to different screens.", "Responsive layouts \u00b7 Interaction styling"], ["JavaScript", "web", "Connect interface interactions and data to make a product work.", "Interactive features \u00b7 API integration"], ["VS Code", "web", "Develop, debug, and refine the code behind a working experience.", "Development \u00b7 Debugging"], ["Claude", "ai", "Explore product ideas and support development with AI, reviewing outputs against the needs of the project.", "Reasoning \u00b7 Coding assistance"], ["Windsurf", "ai web", "Use an AI-assisted development workflow to move from an idea to working code.", "Coding assistance \u00b7 Iteration"], ["Lovable", "ai web", "Build and explore app concepts quickly, then refine the experience around real requirements.", "App prototypes \u00b7 MVP exploration"], ["Midjourney", "visual ai", "Explore visual concepts and art directions for a project.", "Concept imagery \u00b7 Art direction"], ["Sora", "visual ai", "Explore video concepts to communicate product stories and creative ideas.", "Video concepts \u00b7 Storytelling"], ["ChatGPT", "ai", "Shape custom assistant and agent workflows around the tasks your team needs help with.", "AI agents \u00b7 Workflow design \u00b7 Prototyping"], ["Gemini", "ai", "Explore ideas and multimodal inputs as part of an AI-assisted workflow.", "Research support \u00b7 Multimodal exploration"], ["GitHub", "web", "Organize code changes and collaborate throughout development.", "Version control \u00b7 Code review"], ["Notion", "design web ai", "Keep project knowledge, requirements, and decisions connected.", "Documentation \u00b7 Project planning"], ["Jira", "design web", "Break down work into clear priorities and track delivery with the team.", "Backlogs \u00b7 Delivery planning"], ["Nomad", "visual", "Explore three-dimensional forms and visual concepts.", "3D sculpting \u00b7 Form exploration"]];
const choices=[...root.querySelectorAll('[data-skill]')];
const filters=[...root.querySelectorAll('[data-skill-filter]')];
const toolkit=root.querySelector('.skills-toolkit');
const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
svg.setAttribute('class','skill-network');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');toolkit.prepend(svg);
const chart=document.createElement('div');chart.className='skill-knowledge';
chart.innerHTML='<h4>Knowledge connections</h4><p>Tools across each area of practice. Number of tools used in each area. Tools can connect to more than one area.</p>';
[['design','UX & design'],['web','Development'],['ai','AI workflows'],['visual','Visual craft']].forEach(([group,label])=>{
 const count=data.filter(item=>item[1].split(' ').includes(group)).length;
 const row=document.createElement('div');row.className='knowledge-row';
 const name=document.createElement('span');name.textContent=label;
 const track=document.createElement('span');track.className='knowledge-track';track.setAttribute('aria-hidden','true');
 const fill=document.createElement('span');fill.className='knowledge-fill';fill.style.setProperty('--breadth',(count/10*100)+'%');track.append(fill);
 const number=document.createElement('strong');number.textContent=count;number.setAttribute('aria-label',count+' tools');
 row.append(name,track,number);chart.append(row);
});root.querySelector('#skill-detail').append(chart);
function layout(){
 const visible=choices.filter(c=>!c.hidden),cols=matchMedia('(max-width:650px)').matches?3:4,rows=Math.ceil(visible.length/cols);
 const points=visible.map((c,i)=>{
 const row=Math.floor(i/cols),col=i%cols,n=Math.min(cols,visible.length-row*cols);
 const x=n===1?50:12+col*76/(n-1)+(row%2?2:-2),y=rows===1?50:rows===2?28+row*44:10+row*80/(rows-1);
 c.style.setProperty('--node-x',x+'%');c.style.setProperty('--node-y',y+'%');c.style.setProperty('--drift-delay',(-i*.63)+'s');
 return {x,y,c};
 });
 toolkit.style.height=(visible.length<10?'380':'610')+'px';
 svg.replaceChildren();
 points.forEach((a,i)=>points.slice(i+1).forEach(b=>{
 if(Math.hypot(a.x-b.x,a.y-b.y)>58)return;
 const line=document.createElementNS('http://www.w3.org/2000/svg','line');
 for(const [key,value] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(key,value);
 if(a.c.getAttribute('aria-pressed')==='true'||b.c.getAttribute('aria-pressed')==='true')line.setAttribute('class','skill-link-active');
 svg.append(line);
 }));
}
window.addEventListener('resize',layout);
const contexts={all:'A connected toolkit for design, development, AI, and creative work.',design:'Make complex products easier to use, from the first user flow to a consistent design system.',web:'Connect interface design and development to bring websites and SaaS ideas to life.',ai:'Explore custom agents, useful automations, and faster ways to prototype your next idea.',visual:'Give your product a visual identity through illustration, imagery, motion, and 3D.'};
function select(button){
 choices.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 const item=data[Number(button.dataset.skill)];
 root.querySelector('#skill-name').textContent=item[0];
 root.querySelector('#skill-description').textContent=item[2];
 root.querySelector('#skill-output').textContent=item[3];
 layout();
}
choices.forEach(b=>b.addEventListener('click',()=>{select(b);if(matchMedia('(max-width:650px)').matches)root.querySelector('#skill-detail').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});}));
filters.forEach(b=>b.addEventListener('click',()=>{
 const group=b.dataset.skillFilter;
 filters.forEach(f=>f.setAttribute('aria-pressed',String(f===b)));
 choices.forEach(c=>{c.hidden=group!=='all'&&!c.dataset.groups.split(' ').includes(group);});
 const visible=choices.filter(c=>!c.hidden);
 root.querySelector('#skills-count').textContent=visible.length+' tools';
 root.querySelector('#skills-context').textContent=contexts[group];
 select(visible[0]);
}));
layout();
})();