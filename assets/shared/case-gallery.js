(()=>{
 const dialog=document.querySelector('dialog');
 if(!dialog)return;
 const image=dialog.querySelector('img'),title=dialog.querySelector('h2');
 const close=dialog.querySelector('button');
 const bar=dialog.querySelector('.dialog-bar');
 const nav=document.createElement('div');nav.className='viewer-nav';
 nav.innerHTML='<button type="button" aria-label="Previous design">←</button><span aria-live="polite"></span><button type="button" aria-label="Next design">→</button>';
 bar.insertBefore(nav,close);
 const [prev,next]=nav.querySelectorAll('button');
 const count=nav.querySelector('span');
 const items=[];let current=0,opener;
 document.querySelectorAll('.case-hero img,.content-section img').forEach(img=>{
  if(img.closest('a,button'))return;
  const button=document.createElement('button');button.type='button';button.className='image-open';button.setAttribute('aria-label','Enlarge '+img.alt);
  img.replaceWith(button);button.append(img);
 });
 document.querySelectorAll('.screen,.image-open,.mobile-expand').forEach(button=>{
  const img=button.matches('.mobile-expand')?button.closest('article').querySelector('img'):button.querySelector('img');
  if(!img)return;
  const index=items.length;items.push({img,button});
  button.addEventListener('click',()=>{opener=button;show(index);dialog.showModal();document.body.classList.add('modal-open');});
 });
 function show(index){
  current=(index+items.length)%items.length;
  const {img,button}=items[current];image.src=img.dataset.full||img.currentSrc||img.src;image.alt=img.alt;
  title.textContent=button.dataset.title||img.alt;
  const portrait=button.matches('.mobile-expand')||!!button.closest('.mediary-mobile-grid');
  dialog.classList.toggle('mobile-dialog',portrait);dialog.classList.toggle('portrait',portrait);
  count.textContent=`${current+1} / ${items.length}`;dialog.scrollTop=0;
 }
 prev.addEventListener('click',()=>show(current-1));next.addEventListener('click',()=>show(current+1));
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('keydown',event=>{if(event.key==='ArrowRight'){event.preventDefault();show(current+1);}if(event.key==='ArrowLeft'){event.preventDefault();show(current-1);}});
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
 dialog.addEventListener('close',()=>{document.body.classList.remove('modal-open');opener?.focus();});
})();
