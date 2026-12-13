(() => {
  const root = document.documentElement;
  const zh = root.lang === "zh-CN";
  const theme = document.getElementById("theme");
  const menu = document.getElementById("menu");
  const nav = document.getElementById("navigation");
  theme.setAttribute("aria-pressed", root.dataset.theme === "dark");
  theme.addEventListener("click", () => window.relight(theme, () => {
    const dark = root.dataset.theme !== "dark";
    root.dataset.theme = dark ? "dark" : "light";
    theme.setAttribute("aria-pressed", dark);
    try { localStorage.setItem("zp-theme", root.dataset.theme); } catch (e) {}
    document.dispatchEvent(new Event("palettechange"));
  }));

  function toggleNav(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
    if (open) nav.querySelector("a").focus();
  }
  menu.addEventListener("click", () => toggleNav(!nav.classList.contains("open")));
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) toggleNav(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      toggleNav(false);
      menu.focus();
    }
  });
  document.addEventListener("focusin", event => {
    if (!event.target.closest(".masthead")) toggleNav(false);
  });

  for (const a of document.links) {
    if (a.protocol === "https:" && a.origin !== location.origin) {
      a.target = "_blank";
      a.rel = "noopener";
    }
  }
  const print = document.querySelector(".print");
  if (print) print.addEventListener("click", () => window.print());

  const figures = document.querySelectorAll(".paper-box-image img, .music-group-photo img");
  if (!figures.length || !window.HTMLDialogElement) return;
  const dialog = document.createElement("dialog");
  dialog.className="gallery";
  const controls=document.createElement("div");
  controls.className="gallery-controls";
  const label=document.createElement("div");
  label.setAttribute("aria-live","polite");
  const counter=document.createElement("span");
  const image = new Image();
  let index=0,group=[],start=null;
  const button=(name,icon,fn)=>{
    const b=document.createElement("button");
    b.textContent=icon;
    b.setAttribute("aria-label",name);
    b.addEventListener("click",fn);
    return b;
  };
  const dismiss=()=>window.collapseInto(dialog,group[index]?.trigger);
  const close=button(zh?"关闭":"Close","×",dismiss);
  close.className="dismiss";
  const prev=button(zh?"上一张":"Previous figure","←",()=>browse(-1));
  const next=button(zh?"下一张":"Next figure","→",()=>browse(1));
  controls.append(label,prev,counter,next);
  dialog.append(close,image,controls);
  document.body.append(dialog);
  dialog.addEventListener("cancel",e=>{e.preventDefault(); dismiss()});
  dialog.addEventListener("click",e=>{if(e.target===dialog)dismiss()});
  dialog.addEventListener("keydown",e=>{
    if(e.key==="ArrowRight")browse(1);
    if(e.key==="ArrowLeft")browse(-1);
  });
  image.addEventListener("touchstart",e=>{
    start=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  image.addEventListener("touchend",e=>{
    if(!start)return;
    const dx=e.changedTouches[0].clientX-start.clientX, dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>Math.max(52,Math.abs(dy)*1.4))browse(dx<0?1:-1);
    start=null;
  });
  function browse(step){
    if(step && group.length<2)return;
    index=(index+step+group.length)%group.length;
    const {img,title}=group[index];
    image.src=img.currentSrc||img.src;
    image.alt=title;
    label.textContent=title;
    dialog.setAttribute("aria-label",title);
    counter.textContent=(index+1)+" / "+group.length;
    prev.hidden=next.hidden=counter.hidden=group.length<2;
    if(step && !root.classList.contains("still")){
      image.animate([{opacity:.2,transform:"translateX("+step*52+"px) scale(.95)"},{opacity:1,transform:"none"}],{duration:355,easing:"cubic-bezier(.2,.7,.2,1)"});
    }
  }
  const cards=[...figures].map(img=>{
    const trigger=document.createElement("button");
    const title=img.closest(".paper-box")?.querySelector(".paper-box-text a")?.textContent || img.alt;
    trigger.className="zoom";
    trigger.setAttribute("aria-label",(zh?"放大图片 ":"Enlarge figure for ")+title);
    img.before(trigger);
    trigger.appendChild(img);
    trigger.addEventListener("click",()=>{
      group=cards.filter(item=>item.trigger.getClientRects().length);
      index=group.findIndex(item=>item.img===img);
      browse(0);
      dialog.showModal();
      window.expandFrom(dialog,trigger);
    });
    return {trigger,img,title};
  });
})();
