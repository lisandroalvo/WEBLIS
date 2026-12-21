document.querySelectorAll('.walkthrough').forEach(root=>{
 const tabs=[...root.querySelectorAll('[role=tab]')];
 if(!tabs.length)return;
 const panels=[...root.querySelectorAll('[role=tabpanel]')];
 const prev=root.querySelector('[data-walk-prev]');
 const next=root.querySelector('[data-walk-next]');
 let current=0;
 function select(index,focus=false){
  current=index;
  tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;panels[i].hidden=i!==index;});
  prev.disabled=index===0;
  next.textContent=index===tabs.length-1?'Start again ↺':'Next stage →';
  root.querySelector('.walk-status').textContent=`Stage ${index+1} of ${tabs.length}`;
  if(focus)tabs[index].focus();
 }
 tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>select(i));
  tab.addEventListener('keydown',e=>{
   let index;
   if(e.key==='ArrowRight')index=(i+1)%tabs.length;
   if(e.key==='ArrowLeft')index=(i+tabs.length-1)%tabs.length;
   if(e.key==='Home')index=0;
   if(e.key==='End')index=tabs.length-1;
   if(index!==undefined){e.preventDefault();select(index,true);}
  });
 });
 prev.addEventListener('click',()=>select(Math.max(0,current-1)));
 next.addEventListener('click',()=>select((current+1)%tabs.length));
});

/* Load the common design workspace on portfolio case studies. */
(()=>{if(document.querySelector("script[data-project-workspace]"))return;const s=document.createElement("script");s.src="assets/shared/project-workspace.js?v=12";s.dataset.projectWorkspace="true";document.head.append(s);})();
