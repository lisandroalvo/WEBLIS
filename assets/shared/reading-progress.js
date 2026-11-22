(()=>{
 let pending=false;
 function update(){const height=document.documentElement.scrollHeight-innerHeight;document.documentElement.style.setProperty('--read-progress',height>0?Math.max(0,Math.min(1,scrollY/height)):0);pending=false;}
 function schedule(){if(!pending){pending=true;requestAnimationFrame(update);}}
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);addEventListener('load',schedule);
 if('ResizeObserver' in window)new ResizeObserver(schedule).observe(document.body);
 update();
})();
