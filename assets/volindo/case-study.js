const dialog=document.querySelector('dialog');
const enlarged=document.querySelector('#enlarged-screen');
const screens=[...document.querySelectorAll('.chapter .screen')];
let opener,current=0;
function showScreen(index){
 current=(index+screens.length)%screens.length;
 const button=screens[current],img=button.querySelector('img');
 enlarged.src=img.dataset.full||img.src;enlarged.alt=img.alt;
 document.querySelector('#screen-title').textContent=button.dataset.title;
 document.querySelector('#viewer-count').textContent=`${current+1} / ${screens.length}`;
 dialog.scrollTop=0;
}
document.querySelectorAll('.screen').forEach(button=>button.addEventListener('click',()=>{
 opener=button;showScreen(Math.max(0,screens.indexOf(button)));dialog.showModal();document.body.classList.add('modal-open');
}));
document.querySelector('#prev-screen').addEventListener('click',()=>showScreen(current-1));
document.querySelector('#next-screen').addEventListener('click',()=>showScreen(current+1));
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();showScreen(current+1);}if(e.key==='ArrowLeft'){e.preventDefault();showScreen(current-1);}});
document.querySelector('#close-screen').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
dialog.addEventListener('close',()=>{document.body.classList.remove('modal-open');opener?.focus();});
