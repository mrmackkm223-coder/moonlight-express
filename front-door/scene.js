(() => {
  "use strict";
  const $ = name => document.getElementById(name);
  const capture = new URLSearchParams(location.search).get("capture") === "1";
  const reduced = !capture && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = $("phone");
  const frames = {
    ask: 2720, ready: 5320, send: 6300, first: 9820, second: 13160,
    decision: 13700, deny: 17500, denied: 18160, end: 22000
  };
  const letterTimes = [3340, 3490, 3660, 3890, 4010, 4140, 4250, 4480, 4640, 4790, 4920, 5190];
  const line = $("outgoing").textContent;
  const controls = ["ask","send","deny","reset"];
  const clamp = n => Math.min(1,Math.max(0,n));
  const ease = x => 1 - (1 - x) ** 3;
  const part = (t,start,duration) => clamp((t - start)/duration);
  const ramp = (t,start,duration) => ease(part(t,start,duration));
  const dec = v => (+v).toFixed(4);
  const write = (id, content) => { if ($(id).textContent !== content) $(id).textContent=content; };
  const blend = (el, opacity, y = 0, scale = 1, x = 0) => {
    el.style.visibility = opacity > 0 ? "visible" : "hidden";
    el.style.opacity = dec(opacity);
    el.style.transform = reduced || (x===0 && y===0 && scale===1) ? "none" :
      "translate("+dec(x)+"rem,"+dec(y)+"rem) scale("+dec(scale)+")";
  };
  const icon = id => '<svg class="icon"><use href="#'+id+'"></use></svg>';
  const keycap = (name,kind="",html="") => {
    const b=document.createElement("span");
    b.className="key "+kind;
    if(html) b.innerHTML=html;
    else b.textContent=name;
    b.dataset.print=name;
    return b;
  };
  const letters = ["qwertyuiop","asdfghjkl","zxcvbnm"];
  const digits = ["1234567890","-/:;()$&@", ".,?!'"];
  let mode;
  function keyboard(t) {
    const numeric=t>=5040, upper=t<3392;
    const layout=numeric?"numbers":upper?"upper":"lower";
    if(mode!==layout){
      mode=layout;
      const rows=numeric?digits:letters;
      for(let i=0;i<3;i++){
        const row=$("row"+(i+1));row.replaceChildren();
        const value=upper?rows[i].toUpperCase():rows[i];
        if(i===2)row.append(numeric?keycap("#+=","control"):keycap("shift","control",icon("shift")));
        for(const ch of value)row.append(keycap(ch));
        if(i===2)row.append(keycap("delete","control",icon("erase")));
      }
      $("row4").replaceChildren(keycap(numeric?"ABC":"123","control"),keycap("space","space"),keycap("return","control"));
    }
    let index = letterTimes.filter(ts=>ts<=t).length;
    let hit = index>0 && t-letterTimes[index-1]<88 ? line[index-1] : "";
    if(hit===" ")hit="space";
    if(t>=5000&&t<5050)hit=numeric?"ABC":"123";
    $("keyboard").querySelectorAll(".key").forEach(k=>k.classList.toggle("hit",k.dataset.print.toLowerCase()===hit.toLowerCase() && !reduced));
    write("typed",t>frames.send?"":line.slice(0,index));
    $("cursor").style.opacity = t>frames.send||t>frames.ready && Math.floor((t-frames.ready)/480)%2===1?"0":"1";
    $("send").style.opacity = index ? "1" : ".36";
  }
  function stateAt(t) {
    if(t<frames.ask)return "request";
    if(t<frames.ready)return "compose";
    if(t<frames.send)return "ready";
    if(t<frames.decision)return "waiting";
    if(t<frames.deny)return "decision";
    if(t<frames.denied)return "locking";
    return "denied";
  }
  const trigger={request:"ask",ready:"send",decision:"deny",denied:"reset"};
  let keyboardUser=false;
  function announce(state){
    const previous=document.body.dataset.state;
    document.body.dataset.state=state;
    const active=trigger[state];
    for(const name of controls)$(name).disabled = capture||name!==active;
    if(previous===state||capture)return;
    if(active&&keyboardUser)$(active).focus({preventScroll:true});
  }
  const wave = [...$("signal").querySelectorAll("path")];
  const pips = [...$("dots").children];
  function paint(input) {
    const t = Math.min(frames.end,Math.max(0,Number(input)||0)), state=stateAt(t);
    const fold=ramp(t,frames.ask,490);
    const entry=1-ramp(t,frames.ask,186);
    const showPad=ramp(t,frames.ask+80,388);
    const dismiss=ramp(t,frames.send,372);
    const confirm=ramp(t,frames.deny+54,460);
    phone.style.setProperty("--compact",dec(fold));
    $("passTitle").firstElementChild.style.transform="translate("+dec(-4.42*fold)+"rem,"+dec(1.4*fold)+"rem) scale("+dec(1+fold*.2)+")";
    $("passTitle").querySelector("span").style.transform="translateX("+dec(-3.18*fold)+"rem)";
    $("passTitle").querySelector("span").style.fontSize=dec(1.65-.24*fold)+"rem";
    $("passTime").style.opacity=dec(1-ramp(t,frames.ask,125));
    $("passTime").style.visibility=t<frames.ask+125?"visible":"hidden";
    $("pass").style.backgroundColor=confirm>0?"rgb("+[255-192*confirm,206-138*confirm,104-32*confirm].map(Math.round).join(",")+")":"";
    $("pass").style.color=confirm>.30?"#f7f7f2":"";
    write("passTitleText",confirm>.45?"Pass declined":"Guest pass");
    wave.forEach((node,i)=>{
      const k=t-300-i*135;
      node.style.opacity=dec(!reduced&&k>0&&k<740?1-Math.sin(k/740*Math.PI)*.78:1);
    });
    blend($("opening"),entry,-1.45*(1-entry));
    const press=(d,ms=140)=>1-.047*Math.sin(part(t,d-ms,ms)*Math.PI);
    blend($("ask"),entry,1.5*(1-entry),press(frames.ask));
    blend($("messages"),ramp(t,frames.ask+235,208),1.15*(1-fold));
    blend($("composer"),showPad*(1-dismiss),28.8*(1-showPad)+29*dismiss);
    if(t>=frames.ask&&t<=frames.send+375)keyboard(t);
    $("send").style.transform=reduced?"none":"scale("+dec(press(frames.send,170))+")";
    blend($("outgoing"),dismiss,5.4*(1-dismiss),.91+.09*dismiss);
    const receipt=ramp(t,frames.send+510,188);
    blend($("delivered"),receipt,.36*(1-receipt));
    const read=t>=7890;
    write("delivered",read?"Read":"Delivered");
    const typing = (start,stop) => Math.min(ramp(t,start,182),1-ramp(t,stop-135,135));
    const secondTyping=t>frames.first;
    const dots=secondTyping?typing(11120,frames.second):typing(8000,frames.first);
    $("dots").classList.toggle("second",secondTyping);
    blend($("dots"),dots,.6*(1-dots),.94+.06*dots);
    pips.forEach((p,i)=>{
      const value=(t-8000-i*108)%960;
      const bump=(!reduced&&value>=0&&value<520)?Math.sin(value/520*Math.PI):0;
      p.style.transform="translateY("+dec(-.43*bump)+"rem)";
      p.style.opacity=dec(.55+.45*bump);
    });
    for(const [id,at] of [["replyOne",frames.first],["replyTwo",frames.second]]){
      const f=ramp(t,at,249);
      blend($(id),f,1.07*(1-f),.97+.03*f,-.28*(1-f));
    }
    const decision=ramp(t,frames.second+196,325)*(1-ramp(t,frames.deny,134));
    blend($("deny"),decision,1.4*(1-decision),press(frames.deny));
    blend($("result"),ramp(t,frames.deny+172,380),1.7*(1-confirm));
    blend($("reset"),!capture&&state==="denied"?1:0);
    announce(state);
    // Only return a key in intervals where the visible picture is stationary.
    if(t>=1460&&t<=frames.ask-150)return "request";
    if(t>=frames.ready&&t<frames.send-174)return "ready-"+Math.floor((t-frames.ready)/480);
    if(t>=7040&&t<7890)return "sent";
    if(t>=10100&&t<11120)return "train";
    if(t>=13710&&t<frames.deny-155)return "decision";
    if(t>=frames.denied)return "denied";
    return null;
  }

  let raf=0,run=0;
  function cancel(){
    run++;
    cancelAnimationFrame(raf);
    raf=0;
  }
  function play(start,stop){
    cancel();
    const id=run,begin=performance.now();
    paint(start);
    const next=now=>{
      if(id!==run)return;
      const t=Math.min(stop,start+Math.max(0,now-begin));
      paint(t);
      if(t<stop)raf=requestAnimationFrame(next);
    };
    raf=requestAnimationFrame(next);
  }
  function reset(){
    // A new cue can interrupt the initial scan at any point.
    play(0,1460);
  }
  if(capture){
    window.propFrame=paint;
    paint(0);
    return;
  }
  const paths={ask:[frames.ask,frames.ready],send:[frames.send,frames.decision],deny:[frames.deny,frames.denied]};
  function advance(byKey){
    const id=trigger[document.body.dataset.state];
    if(!id || $(id).disabled)return;
    keyboardUser=byKey;
    if(id==="reset")reset();
    else play(...paths[id]);
  }
  for(const id of controls){
    $(id).addEventListener("click",e=>{
      if(trigger[document.body.dataset.state]===id)advance(e.detail===0);
    });
  }
  document.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    if(e.key.toLowerCase()==="r"){e.preventDefault();keyboardUser=true;reset();}
    if(e.key==="Escape"&&parent!==window)parent.postMessage("front-door:return","*");
    if(e.target===document.body&&(e.key==="Enter"||e.key===" ")){e.preventDefault();advance(true);}
  });
  window.addEventListener("message",e=>{
    if(e.source!==parent||parent===window)return;
    if(e.data==="front-door:reset"){keyboardUser=false;reset();}
    if(e.data==="front-door:tap")advance(false);
  });
  window.addEventListener("pagehide",cancel);
  window.addEventListener("pageshow",e=>{if(e.persisted)reset();});
  reset();
})();
