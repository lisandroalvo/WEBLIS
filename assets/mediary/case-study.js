const preview = document.querySelector('#image-preview');
let activeImageButton;
document.querySelectorAll('.case-hero img,.content-section img').forEach(img => {
 if(img.closest('a')) return;
 const button=document.createElement('button');
 button.type='button';button.className='image-open';button.setAttribute('aria-label','Enlarge '+img.alt);
 img.replaceWith(button);button.append(img);
 button.addEventListener('click',()=>{
  activeImageButton=button;
  const large=preview.querySelector('img');large.src=img.currentSrc||img.src;large.alt=img.alt;
  preview.querySelector('h2').textContent=img.alt;
  preview.classList.toggle('portrait',img.naturalHeight>img.naturalWidth);
  preview.showModal();document.body.classList.add('modal-open');
 });
});
preview.querySelector('button').addEventListener('click',()=>preview.close());
preview.addEventListener('close',()=>{document.body.classList.remove('modal-open');activeImageButton?.focus();});
