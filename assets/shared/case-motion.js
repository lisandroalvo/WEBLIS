(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const toggle=document.querySelector('.motion-toggle');
 function pause(value){document.body.classList.toggle('motion-paused',value);toggle.setAttribute('aria-pressed',String(value));toggle.textContent=value?'Enable motion':'Pause motion';document.documentElement.style.scrollBehavior=value?'auto':'';document.dispatchEvent(new Event('motionchange'));}
 pause(reduced.matches);
 toggle.addEventListener('click',()=>pause(!document.body.classList.contains('motion-paused')));
 reduced.addEventListener('change',e=>pause(e.matches));
 if('IntersectionObserver' in window){
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');reveal.unobserve(entry.target);}}),{threshold:.08});
  document.querySelectorAll('.chapter-heading,.chapter>figure,.closing,.content-section>h2,.content-section>.image-open,.mediary-mobile-grid article').forEach(el=>{el.classList.add('reveal-ready');reveal.observe(el);});
 }
 const links=[...document.querySelectorAll('.dock-steps a')];
 const chapters=links.map(a=>document.querySelector(a.getAttribute('href')));
 let ticking=false;
 function update(){
  const distance=document.documentElement.scrollHeight-innerHeight;
  document.documentElement.style.setProperty('--read-progress',distance>0?Math.min(1,scrollY/distance):0);
  let active=-1;
  chapters.forEach((el,i)=>{if(el.getBoundingClientRect().top<innerHeight*.5)active=i;});
  links.forEach((a,i)=>{if(i===active)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');});
  ticking=false;
 }
 addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(update);}},{passive:true});
 addEventListener('resize',update);update();
})();
