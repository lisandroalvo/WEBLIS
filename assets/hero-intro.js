(() => {
 const options={
   product:{description:'Bring a new idea to market or improve the tools your team relies on. I connect product strategy, UX, and development to build software that works for your business and your users.',cta:'Let’s talk about your product',subject:'Let’s build my product'},
   website:{description:'A website that feels like your brand and works beautifully on every screen. Design and development, from first sketch to launch.',cta:'Let’s build your website',subject:'Let’s build my website'},
   ai:{description:'Give your team more time for the work that matters. I build custom AI agents, assistants, and automations that help your team find answers and get work done. Designed around your workflows, with people in control.',cta:'Let’s build your AI agent',subject:'Let’s build my AI agent'}
 };
 const buttons=document.querySelectorAll('.hero-intro-option');
 const description=document.getElementById('hero-intro-description');
 const link=document.getElementById('hero-intro-next');
 buttons.forEach(button=>button.addEventListener('click',()=>{
   const choice=options[button.dataset.intent];
   buttons.forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
   description.textContent=choice.description;link.textContent=choice.cta+' ↗';
   link.href='mailto:lisandroalvo2@gmail.com?subject='+encodeURIComponent(choice.subject);
 }));
})();
