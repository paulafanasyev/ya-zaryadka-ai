(()=>{
const mq=matchMedia('(prefers-reduced-motion: reduce)');let RM=mq.matches;
const $=s=>document.querySelector(s);
const EMAIL='mir.samozanyatyh@yandex.ru';

/* ---------- шапка и меню ---------- */
const topBar=$('.top'),menu=$('#menu'),burger=$('.burger');
const isOpen=()=>menu.classList.contains('open');
const onScroll=()=>topBar.classList.toggle('solid',scrollY>24||isOpen());
addEventListener('scroll',onScroll,{passive:true});onScroll();
const setMenu=o=>{menu.classList.toggle('open',o);document.body.classList.toggle('menu-open',o);burger.setAttribute('aria-expanded',String(o));burger.setAttribute('aria-label',o?'Закрыть меню':'Открыть меню');burger.querySelector('path').setAttribute('d',o?'M6 6l12 12M18 6 6 18':'M4 7h16M4 12h16M4 17h16');onScroll();if(o)menu.querySelector('a').focus()};
burger.addEventListener('click',()=>setMenu(!isOpen()));
menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{if(isOpen())setMenu(false)}));
addEventListener('keydown',e=>{
  if(!isOpen())return;
  if(e.key==='Escape'){setMenu(false);burger.focus();return}
  if(e.key==='Tab'){const f=[burger,...menu.querySelectorAll('a')];const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}}
});
document.addEventListener('click',e=>{if(isOpen()&&!menu.contains(e.target)&&!burger.contains(e.target))setMenu(false)});
matchMedia('(min-width:1061px)').addEventListener('change',e=>{if(e.matches&&isOpen())setMenu(false)});

/* ---------- активный раздел ---------- */
const hasIO='IntersectionObserver' in window;
const secs=[...menu.querySelectorAll('a[href^="#"]')].map(a=>[a,document.querySelector(a.getAttribute('href'))]).filter(x=>x[1]);
if(hasIO){const so=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)secs.forEach(([a,s])=>{const on=s===e.target;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')})}),{rootMargin:'-45% 0px -50% 0px'});secs.forEach(([,s])=>so.observe(s))}

/* ---------- появление ---------- */
const rv=document.querySelectorAll('.rv');
if(!hasIO||RM){rv.forEach(el=>el.classList.add('in'))}
else{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.1,rootMargin:'0px 0px -40px 0px'});rv.forEach(el=>io.observe(el))}

/* ---------- сцена: повторы и реплики Пико ---------- */
const phrases=['Привет! Готов стать супергероем?','Руки вверх! Раз, два, отлично!','Спина прямая, ты молодец!','Ещё чуть-чуть, и миссия выполнена!','+3 Сердца! Копим на цель?'];
let p=0,n=7,h=18,tI,sI;const say=$('#say'),bub=$('#bubble'),repN=$('#repN'),rep=$('#rep'),bar=$('#bar'),hearts=$('#hearts');
const setBar=()=>bar.style.transform=`scaleX(${n/20})`;
const tick=()=>{n=n>=20?1:n+1;if(n===1){h+=3;hearts.textContent=h}repN.textContent=n;setBar();rep.classList.remove('pop');void rep.offsetWidth;rep.classList.add('pop')};
const talk=()=>{bub.classList.add('out');setTimeout(()=>{p=(p+1)%phrases.length;say.textContent=phrases[p];bub.classList.remove('out')},350)};
setBar();
const sceneOn=()=>{if(RM||tI)return;tI=setInterval(tick,1600);sI=setInterval(talk,3800)};
const sceneOff=()=>{clearInterval(tI);clearInterval(sI);tI=sI=null};

/* ---------- живые искры на фоне ---------- */
const cv=$('#sparks'),cx=cv.getContext('2d');let W,H,parts=[],raf=0;
const glyphs=['♥','⚡','★','●'];
const cols=['oklch(66% .2 27 / .6)','oklch(86% .16 88 / .75)','oklch(97% .03 120 / .7)','oklch(95% .05 125 / .35)'];
const size=()=>{const d=Math.min(devicePixelRatio||1,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0)};
const mk=y=>{const k=Math.random()*4|0;return{x:Math.random()*W,y:y??H+20,s:(k===3?6:12)+Math.random()*12,v:.15+Math.random()*.35,a:Math.random()*6.28,w:.004+Math.random()*.01,k}};
const init=()=>{size();const c=Math.round(Math.min(W<640?12:24,W/40));parts=Array.from({length:c},()=>mk(Math.random()*H))};
const draw=()=>{cx.clearRect(0,0,W,H);for(const q of parts){q.y-=q.v;q.a+=q.w;if(q.y<-30)Object.assign(q,mk());cx.globalAlpha=Math.max(0,Math.min(1,q.y/140+.15));cx.fillStyle=cols[q.k];cx.font=`${q.s}px Montserrat,sans-serif`;cx.fillText(glyphs[q.k],q.x+Math.sin(q.a)*18,q.y)}cx.globalAlpha=1;raf=requestAnimationFrame(draw)};
const sparksOn=()=>{if(RM||raf)return;draw()};
const sparksOff=()=>{cancelAnimationFrame(raf);raf=0;cx.clearRect(0,0,W||0,H||0)};
init();
let rT;addEventListener('resize',()=>{clearTimeout(rT);rT=setTimeout(init,150)});
const allOn=()=>{if(document.hidden)return;sceneOn();sparksOn()},allOff=()=>{sceneOff();sparksOff()};
document.addEventListener('visibilitychange',()=>document.hidden?allOff():allOn());
mq.addEventListener('change',e=>{RM=e.matches;if(RM){allOff();rv.forEach(el=>el.classList.add('in'))}else allOn()});
allOn();

/* ---------- видео: блок появляется, только если файл есть ---------- */
const v=$('#promo'),vs=$('#video');
const showV=()=>{vs.hidden=false};
v.addEventListener('loadedmetadata',showV);
if(v.readyState>=1)showV();
const srcs=v.querySelectorAll('source');srcs[srcs.length-1].addEventListener('error',()=>vs.remove());

/* ---------- запись голоса ---------- */
const recBtn=$('#recBtn'),recTitle=$('#recTitle'),recHint=$('#recHint'),timer=$('#timer'),meter=$('#meter'),player=$('#player'),acts=$('#recActions'),dl=$('#dl'),mailBtn=$('#mailBtn'),again=$('#again'),msg=$('#recMsg'),shareBtn=$('#shareBtn'),icoMic=$('#icoMic'),icoStop=$('#icoStop');
for(let i=0;i<32;i++)meter.appendChild(document.createElement('i'));
const bars=[...meter.children];
const MAX=120,LIMIT=20*1024*1024;
let stream=null,ac=null,mraf=0,url=null,tInt=0,cur=null,busy=false,lastFile=null;
const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const SUBJ='Конкурс голоса Пико';
const RULES='https://paulafanasyev.github.io/ya-zaryadka-ai/voice-contest.html';
const BODY=['Здравствуйте!','','Отправляю запись для конкурса «Стань голосом Пико».','','ФИО участника: ','Возраст участника: ','Город: ','Телефон или Telegram: ','','Если участник младше 18 лет:','ФИО ребёнка: ','ФИО родителя или законного представителя: ','','Согласие:','Я, [ФИО], ознакомлен(а) с правилами конкурса «Стань голосом Пико» ('+RULES+') и даю АНО «Центр поддержки самозанятых „Мир Самозанятых“» (ИНН 9724016805) согласие на обработку моих ФИО, возраста, города, контактных данных и голосовой записи для проведения конкурса, связи со мной и подведения итогов.','Если участник младше 18 лет: я, [ФИО законного представителя], являюсь законным представителем [ФИО ребёнка] и даю согласие на его участие в конкурсе и обработку его данных и голосовой записи на тех же условиях.','','Файл записи во вложении.'].join('\n');
const mailHref=`mailto:${EMAIL}?subject=${encodeURIComponent(SUBJ)}&body=${encodeURIComponent(BODY)}`;
mailBtn.href=mailHref;document.querySelectorAll('[data-mail]').forEach(a=>a.href=mailHref);
const note=(t,err)=>{msg.textContent=t;msg.classList.toggle('err',!!err)};
const icon=rec=>{icoMic.toggleAttribute('hidden',rec);icoStop.toggleAttribute('hidden',!rec)};
const supported=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
if(!supported){recBtn.disabled=true;recTitle.textContent='Запишите на диктофон';recHint.textContent='Этот браузер не умеет записывать звук. Запишите фразы диктофоном телефона и отправьте файл на почту.';acts.hidden=false;dl.hidden=true;again.hidden=true;timer.hidden=true}
const pickType=()=>['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
const stopMeter=()=>{cancelAnimationFrame(mraf);mraf=0;bars.forEach(b=>b.style.transform='scaleY(.08)');if(ac&&ac.state!=='closed')ac.close();ac=null};
const runMeter=async()=>{if(RM)return;try{ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')await ac.resume();const an=ac.createAnalyser();an.fftSize=64;ac.createMediaStreamSource(stream).connect(an);const d=new Uint8Array(an.frequencyBinCount);const loop=()=>{an.getByteFrequencyData(d);bars.forEach((b,i)=>{b.style.transform=`scaleY(${Math.max(.08,d[i%d.length]/255)})`});mraf=requestAnimationFrame(loop)};loop()}catch(e){stopMeter()}};
const release=()=>{clearInterval(tInt);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}stopMeter();recBtn.classList.remove('on');recBtn.setAttribute('aria-pressed','false');recBtn.setAttribute('aria-label','Начать запись');icon(false)};
const stop=()=>{if(cur&&cur.state==='recording'){busy=true;cur.stop()}release()};
const finish=(chunks,mt)=>{
  busy=false;
  const blob=new Blob(chunks,{type:mt});
  if(!blob.size){note('Запись получилась пустой. Проверьте микрофон и попробуйте ещё раз.',true);return}
  if(blob.size>LIMIT){acts.hidden=false;shareBtn.hidden=true;dl.hidden=true;mailBtn.hidden=true;again.disabled=false;recTitle.textContent='Файл слишком большой';recHint.textContent='Больше 20 МБ: почта его не примет.';note('Перезапишите голос покороче, пяти фраз хватит за минуту.',true);return}
  if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);
  const ext=mt.includes('mp4')?'m4a':mt.includes('ogg')?'ogg':'webm';const d=new Date();
  const name=`golos-piko-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.${ext}`;
  player.src=url;player.hidden=false;dl.href=url;dl.download=name;acts.hidden=false;again.disabled=false;
  dl.hidden=false;mailBtn.hidden=false;
  lastFile=null;try{lastFile=new File([blob],name,{type:mt})}catch(e){}
  let canShare=false;try{canShare=!!(lastFile&&navigator.share&&navigator.canShare&&navigator.canShare({files:[lastFile]}))}catch(e){}
  shareBtn.hidden=!canShare;
  recTitle.textContent='Запись готова';
  recHint.textContent='Послушайте. Нравится? Отправьте нам.';
  note(canShare?'Нажмите «Отправить файл» и выберите Почту: файл прикрепится сам. Затем вставьте шаблон письма кнопкой «Открыть письмо» или напишите пару строк о себе.':'Сохраните файл, затем нажмите «Открыть письмо» и прикрепите его. Если файл не сохраняется, откройте эту страницу в другом браузере или запишите голос диктофоном телефона.');
};
const start=async()=>{
  if(busy)return;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}
  catch(e){note(e&&e.name==='NotAllowedError'?'Нет доступа к микрофону. Разрешите микрофон для сайта в настройках браузера или запишите голос диктофоном телефона.':'Не получилось включить микрофон. Попробуйте другой браузер или диктофон телефона.',true);return}
  const type=pickType();const chunks=[];let rec;
  try{rec=new MediaRecorder(stream,type?{mimeType:type}:undefined)}catch(e){try{rec=new MediaRecorder(stream)}catch(e2){release();note('Этот браузер не поддерживает запись. Запишите голос диктофоном телефона.',true);return}}
  rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
  rec.onstop=()=>finish(chunks,rec.mimeType||type||'audio/webm');
  cur=rec;rec.start(250);const t0=Date.now();timer.textContent='0:00';
  tInt=setInterval(()=>{const s=(Date.now()-t0)/1000;timer.textContent=fmt(s);if(s>=MAX){stop();note('Запись остановлена на 2 минутах. Этого достаточно!')}},250);
  recBtn.classList.add('on');recBtn.setAttribute('aria-pressed','true');recBtn.setAttribute('aria-label','Остановить запись');icon(true);
  recTitle.textContent='Идёт запись';recHint.textContent='Читайте фразы по порядку. Нажмите ещё раз, чтобы закончить.';player.hidden=true;acts.hidden=true;note('Запись идёт. Говорите спокойно и с улыбкой.');
  runMeter();
};
recBtn.addEventListener('click',()=>{cur&&cur.state==='recording'?stop():start()});
again.addEventListener('click',()=>{if(busy)return;again.disabled=true;player.hidden=true;acts.hidden=true;timer.textContent='0:00';start().finally(()=>{again.disabled=false})});
shareBtn.addEventListener('click',async()=>{if(!lastFile)return;try{await navigator.share({files:[lastFile],title:SUBJ,text:'Запись для конкурса голоса Пико. Почта: '+EMAIL})}catch(e){if(e&&e.name!=='AbortError')note('Не получилось поделиться файлом. Сохраните его и прикрепите к письму вручную.',true)}});
addEventListener('pagehide',()=>{if(cur&&cur.state==='recording'){try{cur.stop()}catch(e){}}cur=null;busy=false;release();if(url){URL.revokeObjectURL(url);url=null}});
})();

/* Новый Пико: картинки из приложения (те же 5 настроений), с анимацией и сменой настроения под реплики */
(()=>{const box=document.querySelector('.piko');if(!box)return;
const B='https://cdn.jsdelivr.net/gh/paulafanasyev/ya-zaryadka-ai@330460da75608edf3b5dde684543b0f0bf677dbe/web-app/assets/pico/art/green-',M=['idle','talk','think','happy','sad'];
const st=document.createElement('style');st.textContent='.piko.pk-on{width:190px}.piko.pk-on svg{display:none}.piko .pk-img{display:block;width:100%;height:auto;transform-origin:50% 100%;filter:drop-shadow(0 22px 26px oklch(25% .08 145 / .35));animation:pkI 3.2s ease-in-out infinite}.piko[data-m=talk] .pk-img{animation:pkT .55s ease-in-out infinite}.piko[data-m=happy] .pk-img{animation:pkH .9s cubic-bezier(.3,1.5,.5,1) infinite}.piko[data-m=think] .pk-img{animation:pkK 2.4s ease-in-out infinite}@keyframes pkI{50%{transform:translateY(-3%) scale(1.015,.985)}}@keyframes pkT{25%{transform:translateY(-3%) rotate(-2deg)}75%{transform:translateY(-1%) rotate(2deg)}}@keyframes pkH{40%{transform:translateY(-9%) scale(1.03,.97)}}@keyframes pkK{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}@media (max-width:640px){.piko.pk-on{width:120px}}@media (prefers-reduced-motion:reduce){.piko .pk-img{animation:none!important}}';document.head.appendChild(st);
let left=M.length;const done=()=>{const A=window.PicoArt&&window.PicoArt.green;if(!A||!A.idle)return;const img=new Image();img.className='pk-img';img.alt='Пико';img.src=A.idle[1];
box.appendChild(img);box.classList.add('pk-on');const set=m=>{if(A[m]){img.src=A[m][1];box.dataset.m=m}};set('idle');
const say=document.getElementById('say');let k=0,tm;if(say)new MutationObserver(()=>{k++;set(k%4===0?'happy':k%4===2?'think':'talk');clearTimeout(tm);tm=setTimeout(()=>set('idle'),1900)}).observe(say,{childList:true,characterData:true,subtree:true});
box.addEventListener('click',()=>{set('happy');clearTimeout(tm);tm=setTimeout(()=>set('idle'),1500)})};
M.forEach(m=>{const s=document.createElement('script');s.src=B+m+'.js';s.async=false;s.onload=s.onerror=()=>{if(--left===0)done()};document.head.appendChild(s)})})();

;(function(){var v=document.getElementById('championsRoutineVideo');var s=document.getElementById('championsRoutineStatus');if(!v)return;v.addEventListener('loadedmetadata',function(){if(s)s.textContent='Полный комплекс готов к просмотру.';});v.addEventListener('error',function(){if(s)s.textContent='Плеер недоступен на этой версии сайта. Откройте эталонный видеоархив по ссылке ниже.';});})();
