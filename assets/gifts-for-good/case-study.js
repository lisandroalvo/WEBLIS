const dialog = document.querySelector('dialog');
const enlarged = document.querySelector('#enlarged-screen');
let opener;
document.querySelectorAll('.screen').forEach(button => button.addEventListener('click', () => {
  opener = button;
  const image = button.querySelector('img');
  enlarged.src = image.src;
  enlarged.alt = image.alt;
  document.querySelector('#screen-title').textContent = button.dataset.title;
  dialog.classList.remove('mobile-dialog');
  dialog.showModal();
  document.body.classList.add('modal-open');
}));
document.querySelector('#close-screen').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
dialog.addEventListener('close', () => { document.body.classList.remove('modal-open'); opener?.focus(); });

document.querySelectorAll('.mobile-expand').forEach(button => button.addEventListener('click', () => {
  opener = button;
  const image = button.closest('article').querySelector('img');
  enlarged.src = image.src;
  enlarged.alt = image.alt;
  document.querySelector('#screen-title').textContent = button.dataset.title;
  dialog.classList.add('mobile-dialog');
  dialog.showModal();
  document.body.classList.add('modal-open');
}));
