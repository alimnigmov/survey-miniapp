import { validPack, emptyAnswer, choose, toggleOwn, validAnswer, buildPayload } from "./core.js";
import { mountScratch } from "./scratch.js?v=glass-20261231-1";

const pack=window.__readSurveyPack?.();
delete window.__readSurveyPack;
const tg=window.Telegram?.WebApp;
const stage=document.querySelector("#stage");
const shell=document.querySelector(".shell");
const notice=document.querySelector("#notice");
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
const state={view:validPack(pack)?"scratch":"empty",step:0,revealed:false,answers:validPack(pack)?pack.q.map(emptyAnswer):[],busy:false};
let cleanup=[];

function element(tag,className,text) {
  const node=document.createElement(tag);
  if(className) node.className=className;
  if(text!==undefined) node.textContent=text;
  return node;
}
function icon(name) {
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 24 24"); svg.setAttribute("aria-hidden","true");
  const path=document.createElementNS(svg.namespaceURI,"path");
  path.setAttribute("d",{arrow:"M5 12h14m-6-6 6 6-6 6",back:"M19 12H5m6-6-6 6 6 6",check:"m5 12 4 4L19 6",plus:"M12 5v14M5 12h14"}[name]);
  svg.append(path); return svg;
}
function button(text,className,action,arrow) {
  const node=element("button",className); node.type="button";
  node.append(element("span","button-label",text));
  if(arrow) node.append(icon(arrow));
  node.addEventListener("click",action); return node;
}
function haptic(type="selectionChanged") { try { tg?.HapticFeedback?.[type]?.(type==="impactOccurred"?"light":undefined); } catch { /* Optional Telegram feature. */ } }
function showError(text) { notice.textContent=text; notice.hidden=!text; }
function dispose() { for(const fn of cleanup) fn(); cleanup=[]; }
function spring() {
  if(reducedMotion) return;
  const animation=stage.animate([{opacity:0,transform:"translateY(20px) scale(.982)"},{opacity:1,transform:"translateY(-2px) scale(1.003)",offset:.72},{opacity:1,transform:"none"}],{duration:520,easing:"cubic-bezier(.2,.7,.2,1)"});
  cleanup.push(()=>animation.cancel());
}
function back() {
  if(state.busy) return;
  if(state.view==="reaction") state.view="question";
  else if(state.view==="finish") {state.step=pack.q.length-1;state.view="question";}
  else if(state.view==="question" && state.step>0) state.step-=1;
  else if(state.view==="question") state.view="scratch";
  else return;
  haptic();render();
}
function start() { if(!state.revealed)return;state.view="question";state.step=0;try{tg?.enableClosingConfirmation?.();}catch{}haptic("impactOccurred");render(); }

function renderIntro() {
  const screen=element("div","intro-screen");
  const top=element("div","intro-heading");
  top.append(element("p","eyebrow","НЕБОЛЬШОЕ ЗНАКОМСТВО"),element("p","intro-meta",`${pack.q.length} вопросов · в твоём темпе`));
  const card=element("div",`scratch-card${state.revealed?" is-revealed":""}`);
  const reveal=element("div","scratch-reveal");
  reveal.setAttribute("aria-hidden",String(!state.revealed));
  const token=element("div","glass-token"); token.setAttribute("aria-hidden","true");token.append(element("i"),element("i"));
  reveal.append(token,element("p","eyebrow","ПРИВЕТСТВИЕ ВНУТРИ"),element("h1","intro-title reveal-title",pack.welcome || "Готова пройти небольшой опрос?"),element("div","reveal-detail","Никаких правильных ответов. Только твои."));
  card.append(reveal);
  const canvas=element("canvas","scratch-cover");
  canvas.tabIndex=state.revealed?-1:0;canvas.setAttribute("role","application");
  canvas.setAttribute("aria-hidden",String(state.revealed));
  canvas.setAttribute("aria-label","Сотри, чтобы начать. Проведи пальцем или мышью по покрытию. С клавиатуры используй стрелки.");
  card.append(canvas);
  const hint=element("p","scratch-hint",state.revealed?"Теперь можно начинать":"Проведи пальцем. Открой приветствие.");
  const meter=element("div","scratch-meter");meter.setAttribute("aria-hidden","true");
  const fill=element("span");meter.append(fill);
  const actions=element("div","intro-actions");
  const begin=button("Начать опрос","primary start-button",start,"arrow");begin.disabled=!state.revealed;
  actions.append(element("p","consent","Ответы получит автор опроса."),begin);
  screen.append(top,card,meter,hint,actions);stage.append(screen);
  if(!state.revealed) {
    const controller=mountScratch(canvas,{
      onProgress:fraction=>{fill.style.width=`${Math.min(100,fraction/.58*100)}%`;},
      onReveal:()=>{state.revealed=true;card.classList.add("is-revealed");begin.disabled=false;hint.textContent="Теперь можно начинать";canvas.tabIndex=-1;canvas.setAttribute("aria-hidden","true");reveal.setAttribute("aria-hidden","false");haptic("impactOccurred");},
    });
    if(controller)cleanup.push(()=>controller.destroy());
    else {state.revealed=true;card.classList.add("is-revealed");begin.disabled=false;hint.textContent="Приветствие открыто";reveal.setAttribute("aria-hidden","false");}
  } else fill.style.width="100%";
}

function progress() {
  const header=element("div","progress-heading");
  header.append(element("span","eyebrow","ТВОЙ ОПРОС"),element("span","counter",`${String(state.step+1).padStart(2,"0")} / ${String(pack.q.length).padStart(2,"0")}`));
  const track=element("div","progress-track");track.setAttribute("role","progressbar");track.setAttribute("aria-label","Прогресс опроса");
  track.setAttribute("aria-valuemin","0");track.setAttribute("aria-valuemax",String(pack.q.length));track.setAttribute("aria-valuenow",String(state.step+1));
  const fill=element("span","progress-fill");fill.style.width=`${(state.step+1)/pack.q.length*100}%`;track.append(fill);
  const dots=element("div","progress-stops");for(let i=0;i<pack.q.length;i++)dots.append(element("i",i<=state.step?"active":""));
  track.append(dots);const group=element("div","progress-group");group.append(header,track);return group;
}
function questionArt(index) {
  const art=element("div",`question-art art-${index%5}`);art.setAttribute("aria-hidden","true");
  art.append(element("i","art-plane"),element("i","art-plane"),element("i","art-bead"));return art;
}
function nextQuestion() {
  const q=pack.q[state.step];if(!validAnswer(q,state.answers[state.step]) || state.busy)return;
  haptic("impactOccurred");
  if(state.step<2 && q.feedback)state.view="reaction";
  else {state.step+=1;state.view=state.step===pack.q.length?"finish":"question";}
  render();
}
function renderQuestion() {
  const question=pack.q[state.step];
  const screen=element("div",`question-screen scene-${state.step%5}`);
  screen.append(progress(),questionArt(state.step),element("h1","question-title",question.title),element("p","question-hint",question.multiple?"Выбери один или несколько вариантов":"Выбери один вариант"));
  const list=element("div","options");list.setAttribute("role",question.multiple?"group":"radiogroup");list.setAttribute("aria-label",question.title);
  let ownButton,editor,input;
  const next=button(state.step===pack.q.length-1?"К завершению":"Далее","primary next",nextQuestion,"arrow");
  function refresh() {
    const answer=state.answers[state.step];
    for(const node of list.querySelectorAll("[data-option]")) {
      const selected=answer.s.includes(Number(node.dataset.option));node.classList.toggle("selected",selected);node.setAttribute("aria-checked",String(selected));
    }
    if(ownButton) {
      ownButton.classList.toggle("selected",answer.own);ownButton.setAttribute("aria-pressed",String(answer.own));
      editor.classList.toggle("open",answer.own);editor.inert=!answer.own;input.disabled=!answer.own;
    }
    next.disabled=!validAnswer(question,answer);showError("");
  }
  question.options.forEach((option,index)=>{
    const node=button("","option",()=>{state.answers[state.step]=choose(question,state.answers[state.step],index);haptic();refresh();});
    node.dataset.option=String(index);node.setAttribute("role",question.multiple?"checkbox":"radio");
    const mark=element("span",`choice-mark${question.multiple?" square":""}`);mark.append(icon("check"));
    node.append(element("span","option-label",option),mark);list.append(node);
  });
  if(question.custom) {
    ownButton=button("","option custom-option",()=>{
      state.answers[state.step]=toggleOwn(question,state.answers[state.step]);haptic();refresh();
      if(state.answers[state.step].own){
        input.focus({preventScroll:true});
        const timer=setTimeout(()=>{if(input.isConnected && !input.disabled && document.activeElement===input)input.scrollIntoView({block:"center",behavior:reducedMotion?"auto":"smooth"});},reducedMotion?0:430);
        cleanup.push(()=>clearTimeout(timer));
      }
    });
    ownButton.append(element("span","option-label","Добавить свой ответ"),icon("plus"));list.append(ownButton);
    editor=element("div","custom-editor");const inner=element("div","editor-inner");
    input=element("textarea","custom-input");input.rows=3;input.placeholder="Твой ответ…";input.value=state.answers[state.step].t;input.setAttribute("aria-label","Свой ответ");
    input.addEventListener("input",()=>{state.answers[state.step].t=input.value;next.disabled=!validAnswer(question,state.answers[state.step]);});
    inner.append(input);editor.append(inner);list.append(editor);
  }
  const nav=element("div","navigation");const backButton=button("","back-button",back,"back");backButton.setAttribute("aria-label","Назад");nav.append(backButton,next);
  screen.append(list,nav);stage.append(screen);refresh();
}

function renderReaction() {
  const first=state.step===0;
  const screen=element("div",`reaction-screen ${first?"reaction-first":"reaction-second"}`);
  screen.append(element("p","eyebrow reaction-counter",`ОТВЕТ ${String(state.step+1).padStart(2,"0")} ПРИНЯТ`));
  const art=element("div",`reaction-art ${first?"orbit-art":"verdict-art"}`);art.setAttribute("aria-hidden","true");
  if(first)art.append(element("i","orbit-ring"),element("i","orbit-ring"),element("i","orbit-core"),element("i","orbit-satellite"));
  else {for(let i=0;i<3;i++){const pane=element("div","verdict-panel");if(i===2)pane.append(icon("check"));art.append(pane);}}
  screen.append(art,element("h1","reaction-title",pack.q[state.step].feedback));
  const next=button("Далее","primary reaction-next",()=>{state.step+=1;state.view="question";haptic("impactOccurred");render();},"arrow");
  screen.append(element("div","reaction-spacer"),next,button("Изменить ответ","text-button",back));stage.append(screen);
}

function confetti() {
  const container=document.querySelector("#confetti");container.replaceChildren();if(reducedMotion)return;
  for(let i=0;i<36;i++) {
    const piece=element("i",`confetti-piece color-${i%4}`);
    piece.style.setProperty("--x",`${(i*37)%100}vw`);piece.style.setProperty("--delay",`${(i%7)*.07}s`);piece.style.setProperty("--turn",`${(i%2?1:-1)*(180+i*23)}deg`);container.append(piece);
  }
  const timer=setTimeout(()=>container.replaceChildren(),3200);cleanup.push(()=>{clearTimeout(timer);container.replaceChildren();});
}
function giftBox() {
  const scene=element("div","gift-scene");scene.setAttribute("role","img");scene.setAttribute("aria-label","Анимация открывающейся подарочной коробки, не подтверждение получения подарка.");
  scene.append(element("div","gift-glow"));
  const assembly=element("div","gift-assembly");const body=element("div","gift-body");
  for(const face of ["front","right","left","inner"])body.append(element("i",`gift-face gift-${face}`));
  const lid=element("div","gift-lid");for(const face of ["front","right","top"])lid.append(element("i",`lid-face lid-${face}`));
  const rays=element("div","gift-rays");for(let i=0;i<5;i++)rays.append(element("i"));
  assembly.append(rays,body,lid);scene.append(assembly);
  const timer=setTimeout(()=>assembly.classList.add("is-open"),reducedMotion?0:450);cleanup.push(()=>clearTimeout(timer));return scene;
}
function score() {
  const badge=element("div","score");const ring=document.createElementNS("http://www.w3.org/2000/svg","svg");ring.setAttribute("viewBox","0 0 160 160");ring.setAttribute("aria-hidden","true");
  for(const className of ["score-track","score-fill"]){const circle=document.createElementNS(ring.namespaceURI,"circle");circle.setAttribute("cx","80");circle.setAttribute("cy","80");circle.setAttribute("r","72");circle.setAttribute("class",className);ring.append(circle);}
  const value=element("div","score-value");const number=element("span","score-number",reducedMotion?"100":"0");value.append(number,element("span","score-sign","%"));badge.append(ring,value);
  let frame;const start=performance.now();
  function tick(now){const t=reducedMotion?1:Math.max(0,Math.min(1,(now-start)/1050));const ratio=1-(1-t)**3;number.textContent=String(Math.round(ratio*100));badge.style.setProperty("--completion",String(ratio));if(t<1 && badge.isConnected)frame=requestAnimationFrame(tick);}
  frame=requestAnimationFrame(tick);
  // WebViews may suspend animation frames. Completion must still settle at 100.
  const timer=setTimeout(()=>{cancelAnimationFrame(frame);number.textContent="100";badge.style.setProperty("--completion","1");},1100);
  cleanup.push(()=>{cancelAnimationFrame(frame);clearTimeout(timer);});return badge;
}
function renderFinish() {
  const screen=element("div","finish-screen");
  screen.append(element("p","eyebrow","ВСЕ ОТВЕТЫ ВЫБРАНЫ"),element("h1","finish-title","Поздравляю!"),score(),element("p","finish-copy","Ты прошла опрос на 100%.\nСпасибо за участие!"),giftBox());
  screen.append(element("p","gift-note","Если автор подготовил подарок, его отправку подтвердит Telegram."));
  const send=button("Завершить опрос","primary send",()=>{
    if(state.busy)return;
    try {
      const data=buildPayload(pack,state.answers);
      if(!tg || tg.platform==="unknown" || typeof tg.sendData!=="function")throw new Error("Для завершения открой опрос кнопкой в Telegram.");
      state.busy=true;send.disabled=true;send.querySelector(".button-label").textContent="Завершаем…";
      tg.disableClosingConfirmation?.();tg.sendData(data);
    } catch(error){state.busy=false;send.disabled=false;send.querySelector(".button-label").textContent="Завершить опрос";showError(error.message);}
  },"arrow");
  screen.append(send,button("Вернуться к ответам","text-button",back));stage.append(screen);confetti();
}
function renderEmpty() {
  const screen=element("div","empty-screen");const art=element("div","glass-token");art.setAttribute("aria-hidden","true");art.append(element("i"),element("i"));
  screen.append(art,element("p","eyebrow","ЛИЧНЫЙ ОПРОС"),element("h1","empty-title","Твоё приглашение — в Telegram."),element("p","empty-copy","Открой бота, отправь /start и нажми «Начать опрос»."));stage.append(screen);
}
function render() {
  dispose();showError("");stage.replaceChildren();shell.dataset.view=state.view;
  if(state.view==="scratch")renderIntro();else if(state.view==="question")renderQuestion();else if(state.view==="reaction")renderReaction();else if(state.view==="finish")renderFinish();else renderEmpty();
  try {if(state.view==="scratch" || state.view==="empty")tg?.BackButton?.hide();else tg?.BackButton?.show();}catch{}
  spring();window.scrollTo({top:0,behavior:"auto"});
}
try{tg?.ready?.();tg?.expand?.();tg?.setHeaderColor?.("#f6f7fc");tg?.setBackgroundColor?.("#f6f7fc");tg?.BackButton?.onClick?.(back);}catch{}
render();
