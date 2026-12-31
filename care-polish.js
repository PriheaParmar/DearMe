(() => {
  const q=(selector,scope=document)=>scope.querySelector(selector);
  const care=q("#wellness");
  if (!care) return;
  const byId=(id)=>document.getElementById(id);
  function disclosure(label, nodes, parent) {
    const items=nodes.filter(Boolean);
    if (!items.length) return;
    const details=document.createElement("details");
    details.className="care-detail";
    const summary=document.createElement("summary");
    summary.textContent=label;
    details.append(summary);
    if (parent) parent.append(details); else items[0].before(details);
    details.append(...items);
    return details;
  }
  function controlPanel(card, label, selectors) {
    const root=q(card,care);
    return disclosure(label,selectors.map((selector)=>q(selector,root)));
  }
  controlPanel(".well-water","Custom amount",["#waterForm","#waterError"]);
  controlPanel(".well-protein","Custom amount",["#proteinForm","#proteinError"]);
  q(".mood-details").append(q(".mood-quick-meta > label"));
  q(".mood-details summary").textContent="Tags, notes and energy";
  controlPanel(".well-weight","Quick weight entry",["#bpQuickForm","#bpQuickStatus"]);
  const checkin=q(".checkin-stage",care);
  const checkDisclosure=disclosure("Check in", [checkin]);
  const nutrition=byId("proteinBody");
  const platePhoto=document.createElement("div");
  platePhoto.className="care-plate-photo";
  platePhoto.setAttribute("aria-hidden","true");
  platePhoto.innerHTML=`<svg viewBox="0 0 160 160" aria-hidden="true" focusable="false">
    <defs>
      <filter id="plateBlurLg" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.6"/></filter>
      <filter id="plateBlurSm" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.1"/></filter>
      <filter id="plateBlurXs" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation=".55"/></filter>
      <radialGradient id="plateGlassBody" cx=".42" cy=".36" r=".74">
        <stop offset="0" stop-color="#fff" stop-opacity=".84"/>
        <stop offset=".46" stop-color="#eef5fc" stop-opacity=".5"/>
        <stop offset=".8" stop-color="#cfdded" stop-opacity=".52"/>
        <stop offset="1" stop-color="#b3c6dc" stop-opacity=".66"/>
      </radialGradient>
      <linearGradient id="plateGlassRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#8fa1b6" stop-opacity=".9"/>
        <stop offset=".18" stop-color="#ffffff" stop-opacity=".96"/>
        <stop offset=".38" stop-color="#b9c7d8" stop-opacity=".82"/>
        <stop offset=".56" stop-color="#f6fbff" stop-opacity=".96"/>
        <stop offset=".78" stop-color="#9fb0c4" stop-opacity=".86"/>
        <stop offset="1" stop-color="#6f8299" stop-opacity=".92"/>
      </linearGradient>
      <linearGradient id="plateWellTint" x1="0" y1="0" x2=".3" y2="1">
        <stop offset="0" stop-color="#94aac4" stop-opacity=".36"/>
        <stop offset=".36" stop-color="#fff" stop-opacity=".05"/>
        <stop offset="1" stop-color="#fff" stop-opacity=".44"/>
      </linearGradient>
      <linearGradient id="plateSheen" x1=".1" y1="0" x2=".9" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".78"/>
        <stop offset=".26" stop-color="#fff" stop-opacity=".1"/>
        <stop offset=".54" stop-color="#fff" stop-opacity="0"/>
        <stop offset=".82" stop-color="#fff" stop-opacity=".14"/>
        <stop offset="1" stop-color="#fff" stop-opacity=".5"/>
      </linearGradient>
      <radialGradient id="plateSalmon" cx=".4" cy=".28" r=".88">
        <stop offset="0" stop-color="#ffd4b2"/>
        <stop offset=".34" stop-color="#f7a579"/>
        <stop offset=".72" stop-color="#e07d5b"/>
        <stop offset="1" stop-color="#b65843"/>
      </radialGradient>
      <linearGradient id="plateSalmonSide" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffe0c7" stop-opacity=".68"/>
        <stop offset=".48" stop-color="#e58866" stop-opacity="0"/>
        <stop offset="1" stop-color="#7f3a2f" stop-opacity=".58"/>
      </linearGradient>
      <radialGradient id="plateBroccoli" cx=".38" cy=".3" r=".78">
        <stop offset="0" stop-color="#c6e696"/>
        <stop offset=".46" stop-color="#7fb96a"/>
        <stop offset="1" stop-color="#376d42"/>
      </radialGradient>
      <linearGradient id="plateStem" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#a9d391"/>
        <stop offset=".55" stop-color="#7fb26a"/>
        <stop offset="1" stop-color="#568a52"/>
      </linearGradient>
      <radialGradient id="plateBean" cx=".36" cy=".3" r=".82">
        <stop offset="0" stop-color="#fff8e6"/>
        <stop offset=".55" stop-color="#efd7a8"/>
        <stop offset="1" stop-color="#c09659"/>
      </radialGradient>
    </defs>
    <ellipse cx="80" cy="132" rx="58" ry="9" fill="#2c4258" opacity=".32" filter="url(#plateBlurLg)"/>
    <ellipse cx="80" cy="130" rx="38" ry="5" fill="#22384e" opacity=".4" filter="url(#plateBlurSm)"/>
    <ellipse cx="80" cy="77" rx="67" ry="51" fill="url(#plateGlassBody)"/>
    <ellipse cx="80" cy="79" rx="55" ry="40" fill="url(#plateWellTint)"/>
    <defs>
      <radialGradient id="plateRice" cx=".42" cy=".3" r=".82">
        <stop offset="0" stop-color="#fffdf4"/><stop offset=".6" stop-color="#f4ecd8"/><stop offset="1" stop-color="#d6c7ab"/>
      </radialGradient>
      <linearGradient id="platePaneer" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffd9a8"/><stop offset=".5" stop-color="#f6a95f"/><stop offset="1" stop-color="#d9772f"/>
      </linearGradient>
      <radialGradient id="plateRoti" cx=".4" cy=".35" r=".82">
        <stop offset="0" stop-color="#f7dfb2"/><stop offset=".65" stop-color="#e8c189"/><stop offset="1" stop-color="#c7985c"/>
      </radialGradient>
      <radialGradient id="plateGravy" cx=".4" cy=".35" r=".82">
        <stop offset="0" stop-color="#ffb65f"/><stop offset=".6" stop-color="#e8682e"/><stop offset="1" stop-color="#b6431c"/>
      </radialGradient>
      <linearGradient id="plateBowl" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f6f8fb"/><stop offset=".55" stop-color="#dfe5ee"/><stop offset="1" stop-color="#a9b8ca"/>
      </linearGradient>
      <radialGradient id="plateJamun" cx=".35" cy=".3" r=".82">
        <stop offset="0" stop-color="#b5703a"/><stop offset=".5" stop-color="#7a3f1c"/><stop offset="1" stop-color="#3f1d0c"/>
      </radialGradient>
    </defs>
    <g data-plate="protein" class="plate-food">
      <ellipse cx="62" cy="107" rx="27" ry="5" fill="#1f3a4d" opacity=".3" filter="url(#plateBlurSm)"/>
      <g class="plate-piece" data-piece="0"><g transform="rotate(-8 49 92)"><rect x="43" y="87" width="12" height="10" rx="2.4" fill="url(#platePaneer)" stroke="#b45f26" stroke-width=".6" stroke-opacity=".7"/><path d="M46 89.5h5" fill="none" stroke="#8a4318" stroke-width="1.4" stroke-linecap="round" opacity=".55"/><circle cx="52" cy="94" r=".7" fill="#4f8a45"/><circle cx="46" cy="94" r=".6" fill="#4f8a45"/></g></g>
      <g class="plate-piece" data-piece="1"><g transform="rotate(5 63 93)"><rect x="57" y="88" width="12" height="10" rx="2.4" fill="url(#platePaneer)" stroke="#b45f26" stroke-width=".6" stroke-opacity=".7"/><path d="M60 90.5h5" fill="none" stroke="#8a4318" stroke-width="1.4" stroke-linecap="round" opacity=".55"/><circle cx="66" cy="95" r=".7" fill="#4f8a45"/><circle cx="60" cy="95" r=".6" fill="#4f8a45"/></g></g>
      <g class="plate-piece" data-piece="2"><g transform="rotate(9 75 90)"><rect x="69" y="85" width="12" height="10" rx="2.4" fill="url(#platePaneer)" stroke="#b45f26" stroke-width=".6" stroke-opacity=".7"/><path d="M72 87.5h5" fill="none" stroke="#8a4318" stroke-width="1.4" stroke-linecap="round" opacity=".55"/><circle cx="78" cy="92" r=".7" fill="#4f8a45"/><circle cx="72" cy="92" r=".6" fill="#4f8a45"/></g></g>
      <g class="plate-piece" data-piece="3"><g transform="rotate(-4 54 103)"><rect x="48" y="98" width="12" height="10" rx="2.4" fill="url(#platePaneer)" stroke="#b45f26" stroke-width=".6" stroke-opacity=".7"/><path d="M51 100.5h5" fill="none" stroke="#8a4318" stroke-width="1.4" stroke-linecap="round" opacity=".55"/><circle cx="57" cy="105" r="7" fill="none"/><circle cx="57" cy="105" r=".7" fill="#4f8a45"/><circle cx="51" cy="105" r=".6" fill="#4f8a45"/></g></g>
      <g class="plate-piece" data-piece="4"><g transform="rotate(3 68 104)"><rect x="62" y="99" width="12" height="10" rx="2.4" fill="url(#platePaneer)" stroke="#b45f26" stroke-width=".6" stroke-opacity=".7"/><path d="M65 101.5h5" fill="none" stroke="#8a4318" stroke-width="1.4" stroke-linecap="round" opacity=".55"/><circle cx="71" cy="106" r=".7" fill="#4f8a45"/><circle cx="65" cy="106" r=".6" fill="#4f8a45"/></g></g>
    </g>
    <g data-plate="calories" class="plate-food">
      <g class="plate-piece" data-piece="0">
        <ellipse cx="57" cy="75" rx="23" ry="5" fill="#1f3a4d" opacity=".28" filter="url(#plateBlurSm)"/>
        <path d="M36 73Q37 56 57 54Q77 56 78 73Q57 81 36 73Z" fill="url(#plateRice)"/>
        <g fill="none" stroke="#b9a88a" stroke-width=".7" stroke-linecap="round" opacity=".8">
          <path d="M42 68q2-2 4 0M48 63q2-2 4 0M55 60q2-2 4 0M62 62q2-2 4 0M68 66q2-2 4 0M50 70q2-2 4 0M59 68q2-2 4 0M66 71q2-2 4 0M72 70q2-2 4 0M44 73q2-2 4 0M54 74q2-2 4 0M63 75q2-2 4 0"/>
        </g>
        <g fill="#7a5a2a" opacity=".8">
          <circle cx="47" cy="66" r=".8"/><circle cx="58" cy="62" r=".8"/><circle cx="66" cy="68" r=".8"/><circle cx="53" cy="71" r=".8"/><circle cx="70" cy="64" r=".7"/>
        </g>
      </g>
      <g class="plate-piece" data-piece="1"><g transform="rotate(-10 103 63)"><circle cx="103" cy="63" r="14.5" fill="url(#plateRoti)" stroke="#b98a55" stroke-width=".7"/><g fill="#a9743f" opacity=".55"><circle cx="98" cy="58" r="1.6"/><circle cx="107" cy="61" r="1.9"/><circle cx="100" cy="68" r="1.8"/><circle cx="108" cy="69" r="1.2"/></g><ellipse cx="99" cy="57" rx="6" ry="3" fill="#fff" opacity=".32" transform="rotate(-24 99 57)"/></g></g>
      <g class="plate-piece" data-piece="2"><g transform="rotate(8 115 73)"><circle cx="115" cy="73" r="14" fill="url(#plateRoti)" stroke="#b98a55" stroke-width=".7"/><g fill="#a9743f" opacity=".55"><circle cx="110" cy="68" r="1.6"/><circle cx="119" cy="71" r="1.8"/><circle cx="112" cy="78" r="1.7"/><circle cx="120" cy="79" r="1.2"/></g><ellipse cx="111" cy="67" rx="5.6" ry="2.8" fill="#fff" opacity=".3" transform="rotate(-20 111 67)"/></g></g>
      <g class="plate-piece" data-piece="3"><g transform="rotate(-3 102 78)"><circle cx="102" cy="78" r="13.5" fill="url(#plateRoti)" stroke="#b98a55" stroke-width=".7"/><g fill="#a9743f" opacity=".55"><circle cx="97" cy="73" r="1.5"/><circle cx="106" cy="76" r="1.8"/><circle cx="99" cy="83" r="1.7"/><circle cx="107" cy="84" r="1.1"/></g><ellipse cx="98" cy="72" rx="5.4" ry="2.7" fill="#fff" opacity=".3" transform="rotate(-20 98 72)"/></g></g>
      <g class="plate-piece" data-piece="4">
        <ellipse cx="110" cy="109" rx="20" ry="4.5" fill="#1f3a4d" opacity=".32" filter="url(#plateBlurSm)"/>
        <path d="M91 99Q92 108 110 111Q128 108 129 99Q110 104 91 99Z" fill="url(#plateBowl)" stroke="#8fa1b6" stroke-width=".7" stroke-opacity=".7"/>
        <ellipse cx="110" cy="99" rx="19" ry="6.2" fill="#f0f4f9" stroke="#9fb0c4" stroke-width=".7"/>
        <ellipse cx="110" cy="100" rx="16.5" ry="5" fill="url(#plateGravy)"/>
        <g>
          <circle cx="104" cy="99" r="2.1" fill="#7fb96a"/><circle cx="112" cy="101" r="2.2" fill="#ffd98a"/><circle cx="118" cy="98.5" r="2" fill="#7fb96a"/><circle cx="108" cy="97.5" r="1.7" fill="#fff1d6"/><circle cx="115" cy="97" r="1.5" fill="#e8572f"/><circle cx="102" cy="101.5" r="1.4" fill="#fff1d6"/>
        </g>
        <ellipse cx="103" cy="98" rx="5" ry="1.5" fill="#fff" opacity=".35"/>
      </g>
      <g class="plate-piece" data-piece="5"><g><ellipse cx="84" cy="108" rx="6.5" ry="1.8" fill="#1f3a4d" opacity=".3"/><circle cx="84" cy="103" r="5.6" fill="url(#plateJamun)"/><ellipse cx="82.2" cy="101.2" rx="1.8" ry="1" fill="#fff" opacity=".5" transform="rotate(-24 82.2 101.2)"/></g></g>
      <g class="plate-piece" data-piece="6"><g><ellipse cx="93" cy="110" rx="6" ry="1.7" fill="#1f3a4d" opacity=".3"/><circle cx="93" cy="105" r="5.2" fill="url(#plateJamun)"/><ellipse cx="91.4" cy="103.4" rx="1.6" ry=".9" fill="#fff" opacity=".5" transform="rotate(-24 91.4 103.4)"/></g></g>
    </g>
    <ellipse cx="80" cy="77" rx="67" ry="51" fill="url(#plateSheen)" opacity=".52"/>
    <ellipse cx="80" cy="79" rx="55" ry="40" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="1.4"/>
    <ellipse cx="80" cy="80.6" rx="55" ry="40" fill="none" stroke="url(#plateGlassRim)" stroke-opacity=".4" stroke-width="1.6"/>
    <ellipse cx="80" cy="77" rx="67" ry="51" fill="none" stroke="url(#plateGlassRim)" stroke-width="4.2"/>
    <ellipse cx="80" cy="77" rx="63.8" ry="47.8" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/>
    <path d="M16 66A67 51 0 0 1 60 27.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".95" filter="url(#plateBlurXs)"/>
    <path d="M146 86A67 51 0 0 1 118 117" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".62" filter="url(#plateBlurXs)"/>
    <path d="M27 94A52 38 0 0 0 70 118" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".5" filter="url(#plateBlurXs)"/>
    <path d="M30 64L62 34Q68 29 76 27.6L46 68Z" fill="#fff" opacity=".2" filter="url(#plateBlurXs)"/>
    <ellipse cx="80" cy="127" rx="30" ry="3" fill="#fff" opacity=".34" filter="url(#plateBlurSm)"/>
    <circle cx="132" cy="46" r="1.8" fill="#fff" opacity=".9"/>
    <circle cx="24" cy="88" r="1.2" fill="#fff" opacity=".72"/>
  </svg>`;
  nutrition.before(platePhoto);
  const plate=document.createElementNS("http://www.w3.org/2000/svg","svg");
  plate.setAttribute("viewBox","0 0 160 137");
  plate.setAttribute("class","care-plate");
  plate.setAttribute("role","img");
  plate.innerHTML=`<defs>
    <radialGradient id="careCeramic" cx="36%" cy="32%"><stop stop-color="#fffaf0"/><stop offset=".69" stop-color="#f2e3d0"/><stop offset=".92" stop-color="#d7c3ae"/><stop offset="1" stop-color="#f0dfca"/></radialGradient>
    <linearGradient id="careProtein" x2=".8" y2="1"><stop stop-color="#dba182"/><stop offset=".55" stop-color="#b56d5e"/><stop offset="1" stop-color="#804c50"/></linearGradient>
    <radialGradient id="careGreen"><stop stop-color="#a5b97f"/><stop offset="1" stop-color="#496c56"/></radialGradient>
    <linearGradient id="careGrain" x2="0" y2="1"><stop stop-color="#eed9aa"/><stop offset="1" stop-color="#b89263"/></linearGradient>
  </defs>
  <ellipse cx="81" cy="112" rx="59" ry="17" fill="#4e3934" opacity=".10"/>
  <ellipse cx="80" cy="71" rx="64" ry="56" fill="#b9a18a"/>
  <ellipse cx="80" cy="65" rx="64" ry="55" fill="url(#careCeramic)" stroke="#e4d3bb"/>
  <ellipse cx="80" cy="68" rx="47" ry="38" fill="#fff6e7" stroke="#d9c5ab"/>
  <g data-plate="protein"><path d="M80 48q17-18 40-4l5 13-10 24-25-4-13-12z" fill="url(#careProtein)" stroke="#975d57"/><path d="m87 48 26 8m-27 0 29 9m-27 0 23 8" fill="none" stroke="#f2b997" opacity=".67" stroke-width="2"/></g>
  <g data-plate="fibre" fill="url(#careGreen)"><circle cx="51" cy="47" r="12"/><circle cx="63" cy="51" r="12"/><circle cx="48" cy="61" r="10"/><circle cx="64" cy="64" r="10"/><path d="m53 57 9 18 6 1-4-22z" fill="#6a8b53"/></g>
  <g data-plate="calcium" fill="url(#careGrain)"><circle cx="59" cy="83" r="11"/><circle cx="72" cy="88" r="9"/><circle cx="82" cy="88" r="10"/><circle cx="93" cy="86" r="10"/><circle cx="53" cy="86" r="5"/></g>
  <path d="M21 76q9 26 27 32m46 9q24-4 36-18" fill="none" stroke="#fff9ee" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
  `;
  nutrition.before(plate);
  const map=document.createElement("div");
  map.className="care-map";
  map.innerHTML=`<div class="care-map-body" role="group" aria-label="Select a body area">
      <img class="care-map-figure" alt="" draggable="false">
      <button class="care-map-spot" type="button" data-spot="head" data-map-tag="Headache" aria-label="Head" aria-pressed="false"></button>
      <button class="care-map-spot" type="button" data-spot="belly" data-map-tag="Cramps" aria-label="Belly" aria-pressed="false"></button>
      <button class="care-map-spot" type="button" data-spot="muscles" data-map-tag="Muscle soreness" aria-label="Muscles" aria-pressed="false"></button>
    </div>
    <div class="care-map-actions"><button type="button" data-map-tag="Headache">Head</button><button type="button" data-map-tag="Cramps">Abdomen</button><button type="button" data-map-tag="Muscle soreness">Muscles</button></div>`;
  const mapFigure=q(".care-map-figure",map);
  checkDisclosure.before(map);
  map.addEventListener("click",(event)=>{
    const button=event.target.closest("[data-map-tag]");
    if (!button) return;
    const tag=q(`[data-checkin-tag="${button.dataset.mapTag}"]`,checkin);
    tag?.click();
  });
  const tags=q("#checkinTags");
  function syncBodyAreas() {
    map.querySelectorAll("[data-map-tag]").forEach((item) => {
      const selected=q(`[data-checkin-tag="${item.dataset.mapTag}"]`,tags);
      item.setAttribute("aria-pressed",selected?.getAttribute("aria-pressed")||"false");
    });
  }
  new MutationObserver(syncBodyAreas).observe(tags,{subtree:true,attributes:true,attributeFilter:["aria-pressed"]});
  const period=byId("periodCard");
  const week=byId("periodWeek");
  const cycle=document.createElement("article");
  cycle.id=period.id;
  cycle.className=period.className;
  cycle.hidden=period.hidden;
  cycle.setAttribute("aria-labelledby","careCycleTitle");
  const heading=q(".period-heading",period);
  const header=document.createElement("header");
  header.className=heading.className;
  header.innerHTML=heading.innerHTML;
  header.querySelector(".period-title").id="careCycleTitle";
  heading.remove();
  period.replaceWith(cycle);
  cycle.append(header,week,...period.children);
  const cycleDetails=disclosure("Log or edit cycle day",[byId("periodForm"),q(".period-history",cycle)]);
  const observer=new MutationObserver(()=>{if(cycle.hidden) cycleDetails.open=false;});
  observer.observe(cycle,{attributes:true,attributeFilter:["hidden"]});
  function render(w){
    const figure=document.documentElement.dataset.theme==="tany" ? "tany-stretch.webp" : "poppy-wave.webp";
    const figurePath=`public/art/${figure}`;
    if (mapFigure.getAttribute("src")!==figurePath) mapFigure.src=figurePath;
    const settings=w.config.targets;
    const facts={protein:Number(w.protein)||0,calories:Number(w.nutrients.calories)||0,fibre:Number(w.nutrients.fibre)||0,calcium:Number(w.nutrients.calcium)||0};
    const clamp01=(v)=>Math.min(1,Math.max(0,Number(v)||0));
    // Each dish piece appears in turn as its nutrient is logged; nothing logged = empty plate.
    const setGroup=(name,has,progress,delayBase)=>{
      const group=q(`[data-plate="${name}"]`,platePhoto);
      if(!group) return;
      const pieces=Array.from(group.querySelectorAll(".plate-piece"));
      group.style.opacity="1";
      const count=has ? Math.max(1,Math.round(progress*(pieces.length||1))) : 0;
      pieces.forEach((piece,index)=>{
        const shown=index<count;
        const growth=clamp01(progress*pieces.length-index);
        piece.style.opacity=shown?"1":"0";
        piece.style.transform="scale("+(shown?(.74+.26*growth):.4).toFixed(3)+")";
        piece.style.transitionDelay=shown?((delayBase+index)*30)+"ms":"0ms";
      });
    };
    const hasProtein=facts.protein>0;
    const proteinP=clamp01(settings.protein>0 ? facts.protein/settings.protein : 0);
    setGroup("protein",hasProtein,proteinP,0);
    const hasCalories=facts.calories>0;
    const calorieTarget=settings.calories>0 ? settings.calories : 2000;
    const calorieP=clamp01(facts.calories/calorieTarget);
    setGroup("calories",hasCalories,calorieP,hasProtein ? 3 : 0);
    const metric=nutrition.closest(".well-card").dataset.metric;
    const logged=facts[metric]||0;
    const target=settings[metric]||0;
    platePhoto.style.setProperty("--plate-progress",String(target>0 ? clamp01(logged/target) : 0));
    platePhoto.dataset.metric=metric;
    platePhoto.classList.toggle("is-empty",!(hasProtein||hasCalories));
    const parts=[];
    if(hasProtein) parts.push(facts.protein+" grams protein");
    if(hasCalories) parts.push(facts.calories+" kilocalories");
    if(facts.fibre>0) parts.push(facts.fibre+" grams fibre");
    if(facts.calcium>0) parts.push(facts.calcium+" milligrams calcium");
    platePhoto.setAttribute("aria-label",parts.length ? "Nutrition logged today: "+parts.join(", ")+"." : "Nutrition plate is empty — nothing logged today.");
    syncBodyAreas();
  }
  window.carePolish={render};
  care.addEventListener("focusin",(event)=>{
    const control=event.target;
    const details=control.closest(".care-detail");
    if(details&&control.tagName!=="SUMMARY"&&!details.open) details.open=true;
  });
  const avatar=byId("moodAvatar");
  const moodObserver=new MutationObserver(()=>{
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !document.documentElement.classList.contains("gentle-motion")) {
      if (window.gsap) window.gsap.fromTo(avatar,{y:3,opacity:.7},{y:0,opacity:1,duration:.26,clearProps:"transform,opacity"});
      else avatar.animate([{transform:"translateY(3px)",opacity:.72},{transform:"none",opacity:1}],{duration:260,easing:"ease-out"});
    }
  });
  moodObserver.observe(avatar,{attributes:true,attributeFilter:["src"]});
})();
