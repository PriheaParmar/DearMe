window.mountTodayQuick = function mountTodayQuick(api) {
  const dialog = document.createElement("dialog");
  dialog.id = "todayQuick";
  dialog.className = "home-dialog home-quick-dialog home-shell";
  dialog.setAttribute("aria-labelledby","todayQuickTitle");
  dialog.innerHTML = '<header class="home-tile-head"><h2 id="todayQuickTitle"></h2><button type="button" class="home-small" data-quick-close>Close</button></header><div id="todayQuickFields"></div><p id="todayQuickStatus" role="status"></p>';
  document.body.append(dialog);
  const panel = dialog.querySelector("#todayQuickFields");
  const label = dialog.querySelector("#todayQuickTitle");
  const status = (value) => { dialog.querySelector("#todayQuickStatus").textContent=value; };
  const button = (text, action, value="") => `<button type="button" class="home-small" data-quick-action="${action}" value="${value}">${text}</button>`;
  const form = (fields,text) => `<form class="home-quick-form">${fields}<button class="btn btn-primary btn-small" type="submit">${text}</button></form>`;
  const titles={water:"Log water",nutrition:"Log a meal",sleep:"Log sleep",movement:"Log movement",mood:"Check in",focus:"Focus timer"};
  const portals=[];
  let active="", lastWater=null, focusTicker=0;
  function restore() {
    while(portals.length){const [node,marker]=portals.pop();marker.replaceWith(node);}
    clearInterval(focusTicker);
  }
  function move(id,target=panel) {
    const node=document.getElementById(id);
    if(!node) return;
    const marker=document.createComment(id);
    node.before(marker);
    portals.push([node,marker]);
    target.append(node);
  }
  function close(){ if(dialog.open) dialog.close(); restore(); active=""; }
  dialog.addEventListener("close",()=>{if(!dialog.open){restore();active="";}});
  dialog.addEventListener("cancel",()=>{restore();active="";});
  function focusState() {
    const candidate=api.state().plannerFocus;
    return candidate && (!candidate.who || candidate.who===api.state().view) ? candidate : null;
  }
  function paintFocus() {
    const f=focusState();
    const current=panel.querySelector("[data-focus-clock]");
    if(!current) return;
    const duration=Math.floor((f ? (Number(f.accumulated)||0)+(f.running&&f.startedAt ? Math.max(0,Date.now()-f.startedAt):0) : 0)/1000);
    current.textContent=[Math.floor(duration/3600),Math.floor(duration/60)%60,duration%60].map(n=>String(n).padStart(2,"0")).join(":");
    panel.querySelector('[data-quick-action="focus-start"]').textContent=f&&!f.running?"Resume":"Start";
    const other=api.state().plannerFocus?.who && api.state().plannerFocus.who!==api.state().view;
    panel.querySelector('[data-quick-action="focus-start"]').disabled=!!other || !!f?.running || (!f && !panel.querySelector("select").value);
    panel.querySelector('[data-quick-action="focus-pause"]').disabled=!f?.running;
    panel.querySelector('[data-quick-action="focus-stop"]').disabled=!f;
    panel.querySelector("select").disabled=!!f;
  }
  function waterReadout() {
    const output=panel.querySelector("[data-quick-water-total]");
    if(output) output.textContent=(api.well().water||0)+" ml today";
  }
  function open(type, trigger) {
    if (!Object.hasOwn(titles,type)) return;
    restore();
    active=type;
    label.textContent=titles[type];
    status("");
    const w=api.well();
    if(type==="water") panel.innerHTML=`<output class="home-quick-water-readout" data-quick-water-total aria-label="Water logged today"></output><div class="home-line">${[...new Set([100,w.config.glass,w.config.bottle])].map(n=>button("+"+n+" ml","water",n)).join("")}${button("Undo last","undo-water")}</div>`+form('<label>Custom amount (ml)<input class="home-input" name="amount" type="number" min="1" max="3000" required></label>',"Log water");
    if(type==="nutrition") panel.innerHTML=`<div class="home-line">${button("+20 g","protein",20)}${button("+30 g","protein",30)}</div>`+form('<label>Protein (g)<input class="home-input" name="amount" type="number" min="1" max="300" required></label><label>Meal name (optional)<input class="home-input" name="meal" maxlength="100" placeholder="e.g. Lunch"></label>',"Save meal");
    if(type==="sleep") panel.innerHTML=form(`<div class="home-line"><label>Bedtime<input class="home-input" name="bed" type="time" value="${clock(w.sleepSheet.bed)}" required></label><label>Wake time<input class="home-input" name="wake" type="time" value="${clock(w.sleepSheet.wake)}" required></label></div><label><input type="checkbox" name="nap"> This was a nap</label><output id="todaySleepDuration"></output>`,"Save sleep");
    if(type==="mood") panel.innerHTML=`<div class="home-quick-faces">${["Rough","A bit off","Okay","Good","Happy"].map((name,i)=>`<button type="button" data-quick-action="mood" value="${i+1}"><img alt="" src="public/art/${api.state().view}-mood-${i+1}.webp"><span>${name}</span></button>`).join("")}</div>`;
    if(type==="movement") {
      panel.replaceChildren();
      ["movementPresets","movementLogForm","movementStatus","movementUndo","movementElapsed"].forEach(id=>move(id));
      const timer=document.getElementById("movementTimer")?.parentElement;
      if(timer && timer.querySelector("#movementUseTimer")) {
        const marker=document.createComment("timer controls");timer.before(marker);portals.push([timer,marker]);panel.append(timer);
      }
    }
    if(type==="focus") {
      const profile=api.state().view;
      const plans=api.plans().filter(p=>p.date===api.today()&&!api.done(p.id)&&[profile,"us","split"].includes(p.owner));
      const current=focusState();
      if(current&&!plans.some(p=>p.id===current.planId)){
        const plan=api.plans().find(p=>p.id===current.planId);
        if(plan) plans.push(plan);
      }
      panel.innerHTML=`<label>Plan<select class="home-input">${plans.map(p=>`<option value="${api.esc(p.id)}" ${current?.planId===p.id?"selected":""}>${api.esc(p.title)}</option>`).join("")||'<option value="">Add a plan to start focus</option>'}</select></label><output data-focus-clock class="today-focus-clock" aria-label="Elapsed time"></output><div class="home-line">${button("Start","focus-start")}${button("Pause","focus-pause")}${button("Stop","focus-stop")}</div>`;
      paintFocus();
      if(api.state().plannerFocus?.who && api.state().plannerFocus.who!==profile) status("A different profile has an active focus timer.");
      focusTicker=setInterval(paintFocus,1000);
    }
    if(!dialog.open) dialog.showModal();
    if(type==="movement") api.movementPanel();
    if(type==="sleep") previewSleep();
    if(type==="water") waterReadout();
    if(trigger&&!api.reduced()) {
      if(window.gsap) window.gsap.fromTo(dialog,{opacity:.75,y:5},{opacity:1,y:0,duration:.2,clearProps:"transform,opacity"});
      else dialog.animate?.([{opacity:.75,transform:"translateY(5px)"},{opacity:1,transform:"none"}],{duration:200});
    }
  }
  const clock=(minutes)=>String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
  function sleepValues() {
    const fields=panel.querySelector("form")?.elements;
    if(!fields?.bed?.value||!fields.wake.value) return null;
    const bed=api.mins(fields.bed.value),wake=api.mins(fields.wake.value);
    return {bed,wake,nap:fields.nap.checked,minutes:(wake-bed+1440)%1440};
  }
  function previewSleep(){
    const value=sleepValues(),output=panel.querySelector("#todaySleepDuration");
    if(output) output.textContent=value?.minutes ? Math.floor(value.minutes/60)+"h "+value.minutes%60+"m" : "Choose different times.";
  }
  function addWater(value){
    const before=api.well().logs.water.at(-1)?.id;
    api.water(value);
    const item=api.well().logs.water.at(-1);
    if(item&&before!==item.id) lastWater={id:item.id,who:api.state().view};
    status(api.saveIssue() || (before!==item?.id?"Water logged.":"No new water logged."));
    waterReadout();
  }
  dialog.addEventListener("input",()=>{if(active==="sleep") previewSleep();});
  dialog.addEventListener("click",(event)=>{
    const btn=event.target.closest("button");
    if(!btn) return;
    if(btn.matches("[data-quick-close]")){close();return;}
    const action=btn.dataset.quickAction;
    if(!action) return;
    if(action==="water") addWater(Number(btn.value));
    if(action==="protein"){api.protein(Number(btn.value));status(api.saveIssue()||"Protein logged.");}
    if(action==="undo-water"){
      if(lastWater?.who!==api.state().view || !api.well().logs.water.some(e=>e.id===lastWater.id)){status("No recent dashboard water log to undo.");return;}
      api.undoWater(lastWater.id);lastWater=null;waterReadout();status(api.saveIssue()||"Water log removed.");
    }
    if(action==="mood"){api.mood(Number(btn.value),btn);status(api.saveIssue()||"Mood saved.");close();}
    if(action.startsWith("focus-")){
      const id=focusState()?.planId||panel.querySelector("select").value;
      api.focus(action.slice(6),id);
      paintFocus();
      status(api.saveIssue()||(focusState()?.running?"Timer running.":focusState()?"Timer paused.":"Timer stopped."));
    }
  });
  dialog.addEventListener("submit",(event)=>{
    if(!event.target.matches(".home-quick-form")) return;
    event.preventDefault();
    const values=new FormData(event.target);
    if(active==="water"){addWater(Number(values.get("amount")));event.target.reset();}
    if(active==="nutrition"){api.protein(Number(values.get("amount")),String(values.get("meal")||""));status(api.saveIssue()||"Meal logged.");event.target.reset();}
    if(active==="sleep"){
      const data=sleepValues();
      if(data) status(api.sleep(data.bed,data.wake,data.nap));
    }
  });
  return {open,close};
};
