import { createBackgroundMusic, type MusicState } from "@/lib/background-music";
import dipperStates from "./dipper-states.json";
import zodiacStates from "./zodiac-states.json";
import { canPlayBackgroundVideo, homeBackgroundVideo, inlineVideoAttributes, manageBackgroundVideo } from "@/lib/background-video";

const links: ReadonlyArray<readonly [string, string]> = [
  ["首页", "/"],
  ["简历", "/resume/"], ["友链", "/friends/"],
  ["工具", "/tools/"], ["关于", "/about/"],
];
const journalLinks: ReadonlyArray<readonly [string, string]> = [
  ["技术学习记录", "/moments/tech/"],
  ["日常生活记录", "/moments/life/"],
];
type SearchItem = {
  title: string;
  href: string;
  category: string;
  excerpt: string;
  keywords: string;
  priority: number;
};

type SearchEntry = {
  id: number;
  type: "article";
  slug: string;
  title: string;
  summary: string;
  bodyMd: string;
  tags: string[];
};

const escapeSearchHtml = (value: string) => value.replace(/[&<>'"]/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
}[character] ?? character));

let searchIndexCache: SearchItem[] | null = null;

const stripMarkdown = (value: string) => value
  .replace(/```[\s\S]*?```/g, " ")
  .replace(/`([^`]+)`/g, "$1")
  .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
  .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  .replace(/^[#>*+-]+\s*/gm, "")
  .replace(/[|_*~]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function highlightSearchText(value: string, query: string) {
  if (!query) return escapeSearchHtml(value);
  const source = value.toLocaleLowerCase("zh-CN");
  const needle = query.toLocaleLowerCase("zh-CN");
  const index = source.indexOf(needle);
  if (index < 0) return escapeSearchHtml(value);
  return `${escapeSearchHtml(value.slice(0, index))}<mark>${escapeSearchHtml(value.slice(index, index + query.length))}</mark>${escapeSearchHtml(value.slice(index + query.length))}`;
}

function paintGalaxy(container: HTMLElement) {
  const canvas = container.querySelector<HTMLCanvasElement>(".galaxy canvas");
  if (!canvas) return () => {};
  const clock = container.querySelector<HTMLElement>(".slh-bar-clock");
  const uptime = container.querySelector<HTMLElement>(".slh-uptime-ico")?.parentElement ?? null;
  const sessionStart = Date.now();
  const updateClock = () => {
    if (document.hidden) return;
    if (clock) {
      clock.textContent = new Date().toLocaleTimeString("zh-CN", {
        hour12: false,
        timeZone: "Asia/Shanghai",
      });
    }
    if (uptime?.lastChild) uptime.lastChild.textContent = new Date(Date.now() - sessionStart).toISOString().slice(11, 19);
  };
  updateClock();
  const clockInterval = window.setInterval(updateClock, 1000);
  let disposeCosmic = () => {};
  let cosmicCancelled = false;
  void import("./cosmic-galaxy").then(module => {
    if (!cosmicCancelled) disposeCosmic = module.mountCosmicGalaxy(container);
  });
  const buttons=container.querySelectorAll<HTMLButtonElement>(".slh-btn");
  const scrollGalaxy=()=>container.querySelector(".slh-nav")?.scrollIntoView({behavior:"smooth"});
  const scrollGame=()=>container.querySelector(".slh-tech")?.scrollIntoView({behavior:"smooth"});
  buttons[0]?.addEventListener("click",scrollGalaxy);buttons[1]?.addEventListener("click",scrollGame);
  const dipperStars=Array.from(container.querySelectorAll<SVGGElement>(".dipper-star"));
  const dipperPanel=container.querySelector<HTMLElement>(".dipper-panel");
  const dipperCursor=container.querySelector<SVGCircleElement>(".dipper-cursor");
  let activeDipper=0, dipperSwap=0, dipperAnimation:Animation|null=null;
  // Each Dipper star links one recent article (newest first) once the index loads.
  let recentDocs:Array<{title:string;href:string}>=[];
  const fillDipperDoc=(index:number)=>{
    const doc=recentDocs[index];
    const card=dipperPanel?.querySelector<HTMLElement>(".dp-card");
    if(!doc||!card)return;
    const title=card.querySelector<HTMLElement>(".dp-doc-title");
    const go=card.querySelector<HTMLAnchorElement>(".dp-go");
    if(title)title.textContent=doc.title;
    if(go)go.href=doc.href;
  };
  let recentDocsCancelled=false;
  void fetch("/api/search/",{cache:"force-cache"}).then(response=>response.ok?response.json():null).then((payload:{entries?:Array<{type?:string;slug?:string;title?:string}>}|null)=>{
    if(recentDocsCancelled||!Array.isArray(payload?.entries))return;
    recentDocs=payload.entries.filter(entry=>entry.type==="article"&&entry.slug&&entry.title).slice(0,7).map(entry=>({title:entry.title!,href:`/moments/tech/${entry.slug}/`}));
    fillDipperDoc(activeDipper);
  }).catch(()=>{});
  const selectDipper=(index:number)=>{
    if(index===activeDipper)return;
    activeDipper=index;
    dipperStars.forEach((item,i)=>item.classList.toggle("active",i===index));
    const selected=dipperStars[index];
    if(dipperCursor && selected){dipperCursor.style.transform=selected.style.transform;dipperCursor.style.setProperty("--accent",selected.style.getPropertyValue("--star"));}
    if(!dipperPanel)return;
    const swap=++dipperSwap;
    dipperAnimation?.cancel();
    const nextCard=dipperStates[index].replace(/\sdip-swap-[^"\s]+/g, "");
    const oldCard=dipperPanel.querySelector<HTMLElement>(".dp-card");
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||!oldCard){dipperPanel.innerHTML=nextCard;fillDipperDoc(index);return;}
    const leave=oldCard.animate(
      [{opacity:1,transform:"translate(0) scale(1)"},{opacity:0,transform:"translate(-14px) scale(.985)"}],
      {duration:300,easing:"ease"},
    );
    dipperAnimation=leave;
    void leave.finished.then(()=>{
      if(swap!==dipperSwap)return;
      dipperPanel.innerHTML=nextCard;
      fillDipperDoc(index);
      const newCard=dipperPanel.querySelector<HTMLElement>(".dp-card");
      if(!newCard)return;
      const enter=newCard.animate(
        [{opacity:0,transform:"translate(22px) scale(.98)"},{opacity:1,transform:"translate(0) scale(1)"}],
        {duration:300,easing:"ease"},
      );
      dipperAnimation=enter;
      void enter.finished.then(()=>{if(swap===dipperSwap)dipperAnimation=null;}).catch(()=>{});
    }).catch(()=>{});
  };
  const dipperListeners=dipperStars.map((item,index)=>{const click=()=>selectDipper(index);const key=(e:KeyboardEvent)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();click();}};item.addEventListener("click",click);item.addEventListener("keydown",key);return()=>{item.removeEventListener("click",click);item.removeEventListener("keydown",key);};});
  const zodiacIcons=Array.from(container.querySelectorAll<SVGGElement>(".zod-icn"));
  const zodiacSectors=Array.from(container.querySelectorAll<SVGGElement>(".zod-sector"));
  const wheel=container.querySelector<SVGElement>(".zod-wheel");
  const zodiacPointer=container.querySelector<HTMLElement>(".zod-pointer");
  const spin=container.querySelector<HTMLButtonElement>(".zod-spin");
  const zodiacSound=container.querySelector<HTMLButtonElement>(".zod-snd");
  let shownZodiac=0, cardZodiac=0, passingZodiac=-1, wheelAngle=345, wheelFrame=0, pointerTimer=0, spinning=false, lastTickAt=0;
  let wheelMuted=false, zodiacAudioContext:AudioContext|null=null;
  if(wheel){wheel.style.transition="none";wheel.style.transform=`rotate(${wheelAngle}deg)`;}
  const wheelSoundEnabled=()=>!wheelMuted&&document.documentElement.dataset.soundEffects!=="off";
  const playZodiacTone=(type:OscillatorType,frequency:number,duration:number,gainValue:number,delay=0)=>{
    if(!wheelSoundEnabled())return;
    try{
      zodiacAudioContext??=new AudioContext();
      if(zodiacAudioContext.state==="suspended")void zodiacAudioContext.resume();
      const master=Number(document.documentElement.dataset.soundVolume??"1");
      const volume=Number.isFinite(master)?Math.min(1,Math.max(0,master)):1;
      const began=zodiacAudioContext.currentTime+delay;
      const oscillator=zodiacAudioContext.createOscillator(),gain=zodiacAudioContext.createGain();
      oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,began);
      gain.gain.setValueAtTime(.0001,began);gain.gain.linearRampToValueAtTime(gainValue*volume,began+.008);gain.gain.exponentialRampToValueAtTime(.0001,began+duration);
      oscillator.connect(gain).connect(zodiacAudioContext.destination);oscillator.start(began);oscillator.stop(began+duration+.03);
    }catch{/* Web Audio may be unavailable in a restricted browser. */}
  };
  const playZodiacTick=()=>playZodiacTone("square",920,.05,.05);
  const playZodiacHit=()=>{
    playZodiacTone("triangle",392,.12,.1);
    playZodiacTone("triangle",587,.14,.1,.08);
    playZodiacTone("sine",784,.24,.09,.16);
    playZodiacTone("sine",1568,.3,.03,.24);
  };
  const updateZodiacHub=(index:number)=>{
    const hub=container.querySelector<HTMLElement>(".zod-hub");
    if(hub)hub.outerHTML=zodiacStates[index].hub;
  };
  const showZodiac=(index:number,showCard=true)=>{
    if(index!==shownZodiac){
      shownZodiac=index;
      zodiacIcons.forEach((item,i)=>item.classList.toggle("sel",i===index));
      zodiacSectors.forEach((item,i)=>item.classList.toggle("sel",i===index));
    }
    passingZodiac=-1;
    zodiacIcons.forEach(item=>item.classList.remove("pass"));
    zodiacSectors.forEach(item=>item.classList.remove("pass"));
    updateZodiacHub(index);
    if(showCard&&index!==cardZodiac){
      cardZodiac=index;
      const card=container.querySelector<HTMLElement>(".zd-card");
      if(card)card.outerHTML=zodiacStates[index].card;
    }
  };
  const showPassingZodiac=(index:number,now:number)=>{
    if(index===passingZodiac)return;
    passingZodiac=index;
    zodiacIcons.forEach((item,i)=>item.classList.toggle("pass",i===index));
    zodiacSectors.forEach((item,i)=>item.classList.toggle("pass",i===index));
    updateZodiacHub(index);
    if(now-lastTickAt>=36){lastTickAt=now;playZodiacTick();}
  };
  const zodiacAtAngle=(angle:number)=>{
    const normalized=((angle%360)+360)%360;
    return ((Math.round((345-normalized)/30)%12)+12)%12;
  };
  const selectZodiac=(index:number)=>{
    if(!wheel||spinning)return;
    window.cancelAnimationFrame(wheelFrame);
    spinning=true;if(spin)spin.disabled=true;
    zodiacPointer?.classList.remove("flick");window.clearTimeout(pointerTimer);
    const start=wheelAngle;
    const target=((345-index*30)%360+360)%360;
    const current=((start%360)+360)%360;
    const advance=(target-current+360)%360;
    const turns=4+Math.floor(Math.random()*3);
    const finish=start+turns*360+advance;
    const duration=4300;
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      wheelAngle=target;wheel.style.transform=`rotate(${wheelAngle}deg)`;
      showZodiac(index);playZodiacHit();spinning=false;if(spin)spin.disabled=false;return;
    }
    const began=performance.now();
    const frame=(now:number)=>{
      const progress=Math.min(1,(now-began)/duration);
      const eased=1-Math.pow(1-progress,3);
      wheelAngle=start+(finish-start)*eased;
      wheel.style.transform=`rotate(${wheelAngle}deg)`;
      const passing=zodiacAtAngle(wheelAngle);
      showPassingZodiac(passing,now);
      if(progress<1)wheelFrame=window.requestAnimationFrame(frame);
      else{
        wheelAngle=target;wheel.style.transform=`rotate(${wheelAngle}deg)`;
        showZodiac(index);playZodiacHit();spinning=false;if(spin)spin.disabled=false;
        if(zodiacPointer){void zodiacPointer.offsetWidth;zodiacPointer.classList.add("flick");pointerTimer=window.setTimeout(()=>zodiacPointer.classList.remove("flick"),700);}
      }
    };
    wheelFrame=window.requestAnimationFrame(frame);
  };
  const zodiacListeners=[...zodiacIcons,...zodiacSectors].map((item,index)=>{const zodiacIndex=index%12;const click=()=>selectZodiac(zodiacIndex);item.addEventListener("click",click);return()=>item.removeEventListener("click",click);});
  const turn=()=>selectZodiac(Math.floor(Math.random()*12));
  const toggleZodiacSound=()=>{wheelMuted=!wheelMuted;zodiacSound?.classList.toggle("off",wheelMuted);if(zodiacSound){zodiacSound.title=wheelMuted?"开启轮盘音效":"关闭轮盘音效";const icon=zodiacSound.querySelector("span");if(icon)icon.textContent=wheelMuted?"🔇":"🔊";}if(!wheelMuted)playZodiacTone("triangle",784,.1,.06);};
  spin?.addEventListener("click",turn);
  zodiacSound?.addEventListener("click",toggleZodiacSound);
  return ()=>{window.clearInterval(clockInterval);cosmicCancelled=true;recentDocsCancelled=true;disposeCosmic();window.cancelAnimationFrame(wheelFrame);window.clearTimeout(pointerTimer);void zodiacAudioContext?.close();dipperSwap++;dipperAnimation?.cancel();buttons[0]?.removeEventListener("click",scrollGalaxy);buttons[1]?.removeEventListener("click",scrollGame);dipperListeners.forEach(fn=>fn());zodiacListeners.forEach(fn=>fn());spin?.removeEventListener("click",turn);zodiacSound?.removeEventListener("click",toggleZodiacSound);};
}

export function enhanceNav(root: HTMLElement, starMarkup: string) {
  const isHome = root.classList.contains("wasteland");
  const nav = document.querySelector<HTMLElement>(".nav-switcher");
  const navButton = nav?.querySelector<HTMLButtonElement>(".ns-btn");
  const sound = document.querySelector<HTMLElement>(".sound-toggle");
  const soundButton = sound?.querySelector<HTMLButtonElement>(".st-btn");
  const existingAdminLink = document.querySelector<HTMLAnchorElement>(".nav-admin-link");
  const adminLink = existingAdminLink ?? document.createElement("a");
  if (!existingAdminLink) {
    adminLink.className = "nav-admin-link";
    adminLink.href = "/write/";
    adminLink.title = "内容管理";
    adminLink.setAttribute("aria-label", "进入内容管理端");
    adminLink.textContent = "+";
    sound?.insertAdjacentElement("afterend", adminLink);
  }
  const blogMenu = document.querySelector<HTMLButtonElement>(".VPNavBarMenuGroup button");
  const blogFlyout = blogMenu?.closest<HTMLElement>(".VPFlyout");
  const blogPanelTitle = document.createElement("div");
  blogPanelTitle.className = "clone-nav-panel-title";
  blogPanelTitle.textContent = "博客";
  blogFlyout?.querySelector(".VPMenu")?.prepend(blogPanelTitle);
  const closeBlogMenu = () => {
    blogMenu?.setAttribute("aria-expanded", "false");
    blogFlyout?.classList.remove("clone-flyout-open");
  };
  closeBlogMenu();
  const closeThemePanel = () => {
    nav?.classList.remove("open");
    nav?.querySelector(".ns-panel")?.remove();
    navButton?.setAttribute("title", "切换背景主题");
    navButton?.setAttribute("aria-expanded", "false");
  };
  const closeSoundPanel = () => {
    sound?.classList.remove("open");
    sound?.querySelector(".st-panel")?.remove();
    soundButton?.setAttribute("title", "声音设置");
  };
  const closePanelsOnOutsidePointer = (event: PointerEvent) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (blogFlyout && !blogFlyout.contains(target)) closeBlogMenu();
    if (nav?.classList.contains("open") && !nav.contains(target)) closeThemePanel();
    if (sound?.classList.contains("open") && !sound.contains(target)) closeSoundPanel();
  };
  const appContent = root.parentElement;
  let star: HTMLElement | null = appContent?.querySelector<HTMLElement>(".slh") || null;
  let disposeGalaxy = () => {}, galaxyReady = false, createdStar = false;
  const themeStorageKey = "clone-site-theme";
  const themeDefaultKey = "clone-site-theme-default";
  const themeDefaultVersion = "starry-default-v2";
  const orbitPosterMarkup = `<img class="slh-video slh-video-poster" src="${homeBackgroundVideo.poster}" alt="" decoding="async" fetchpriority="high">`;
  if (window.localStorage.getItem(themeDefaultKey) !== themeDefaultVersion) {
    window.localStorage.setItem(themeStorageKey, "星空极光");
    window.localStorage.setItem(themeDefaultKey, themeDefaultVersion);
  }
  let themeChoice = window.localStorage.getItem(themeStorageKey) || "星空极光";
  let orbitPlayback: ReturnType<typeof manageBackgroundVideo> | undefined;
  const syncOrbitPlayback = () => {
    const layer = star?.querySelector<HTMLElement>(".slh-video-layer");
    if (!layer) return;
    let video = layer.querySelector<HTMLVideoElement>("video.slh-video");
    // Never expose an autoplaying video to Baidu before the compatibility check.
    if (!canPlayBackgroundVideo()) {
      if (video) {
        orbitPlayback?.dispose();
        orbitPlayback = undefined;
        video.pause();
        video.removeAttribute("src");
        video.load();
        video.remove();
      }
      return;
    }
    if (document.hidden || themeChoice !== "星空极光") { orbitPlayback?.sync(); return; }
    if (!video) {
      video = document.createElement("video");
      video.className = "slh-video";
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "auto";
      video.disablePictureInPicture = true;
      video.disableRemotePlayback = true;
      for (const [name, value] of Object.entries(inlineVideoAttributes)) video.setAttribute(name, value);
      video.poster = homeBackgroundVideo.poster;
      video.src = homeBackgroundVideo.src;
      layer.append(video);
    }
    if (!video.dataset.posterDropped) {
      video.dataset.posterDropped = "1";
      const dropPoster = () => { layer.querySelector("img.slh-video-poster")?.remove(); };
      video.addEventListener("playing", dropPoster, { once: true });
      if (typeof video.requestVideoFrameCallback === "function") video.requestVideoFrameCallback(dropPoster);
    }
    // React's development remount can leave the existing video in the layer.
    orbitPlayback ??= manageBackgroundVideo(video, () => themeChoice === "星空极光");
    orbitPlayback?.sync();
  };
  const selectTheme = (name: string) => {
    themeChoice = name;
    window.localStorage.setItem(themeStorageKey, name);
    const starry = name === "星空极光";
    document.documentElement.dataset.docTheme = starry ? "starry" : "cyber";
    if (isHome) root.style.display = starry ? "none" : "";
    else {
      root.querySelector(".doc-bg")?.classList.toggle("starry-theme", starry);
      root.querySelector(".doc-bg")?.classList.toggle("cyber-theme", !starry);
      root.querySelectorAll<HTMLElement>("[data-theme]").forEach(node => node.dataset.theme = starry ? "starry" : "cyber");
    }
    if (starry && isHome && appContent) {
      if (!star && starMarkup) {
        const holder = document.createElement("div");holder.innerHTML=starMarkup;
        star=holder.firstElementChild as HTMLElement;
        const videoLayer=document.createElement("div");
        videoLayer.className="slh-video-layer";
        videoLayer.setAttribute("aria-hidden","true");
        videoLayer.innerHTML=orbitPosterMarkup;
        star.prepend(videoLayer);
        appContent.append(star);createdStar=true;
      }
      if (star && !galaxyReady) { disposeGalaxy=paintGalaxy(star); galaxyReady=true; }
    }
    if (!starry && galaxyReady) {
      disposeGalaxy();
      disposeGalaxy = () => {};
      galaxyReady = false;
    }
    if (star) star.style.display = starry ? "" : "none";
    syncOrbitPlayback();
    window.dispatchEvent(new Event("clone:theme-change"));
    closeThemePanel();
    window.scrollTo({top:0,behavior:"instant"});
  };
  selectTheme(themeChoice);
  document.addEventListener("visibilitychange", syncOrbitPlayback);
  const toggleTheme = () => {
    if (!nav) return;
    const open=!nav.classList.contains("open");
    if (!open) { closeThemePanel(); return; }
    closeBlogMenu();
    closeSoundPanel();
    nav.classList.add("open");
    navButton?.setAttribute("title","收起");
    navButton?.setAttribute("aria-expanded", "true");
    nav.querySelector(".ns-panel")?.remove();
    const panel=document.createElement("div");panel.className="ns-panel";panel.setAttribute("data-v-deb9fdfc","");
    panel.innerHTML=`<div data-v-deb9fdfc class="ns-title">背景主题</div>${[["✦","星空极光"],["⚡","赛博编程"]].map(([icon,name])=>`<button data-v-deb9fdfc class="ns-opt ${name===themeChoice?"active":""}"><span data-v-deb9fdfc class="ns-opt-icon">${icon}</span><span data-v-deb9fdfc class="ns-opt-label">${name}</span>${name===themeChoice?'<span data-v-deb9fdfc class="ns-opt-check">✓</span>':""}</button>`).join("")}`;
    nav.append(panel);panel.querySelectorAll<HTMLButtonElement>(".ns-opt").forEach(button=>button.addEventListener("click",()=>{
      try { playThemeSwitchTone(); } catch { /* Audio may be unavailable in a restricted browser. */ }
      selectTheme(button.querySelector(".ns-opt-label")?.textContent||"赛博编程");
    }));
  };
  navButton?.addEventListener("click",toggleTheme);

  let effects=window.localStorage.getItem("clone-sound-effects")!=="off";
  let music=window.localStorage.getItem("clone-background-music")==="on";
  const storedVolume=Number(window.localStorage.getItem("clone-sound-volume")??"100");
  let soundVolume=Number.isFinite(storedVolume)?Math.min(100,Math.max(0,storedVolume)):100;
  document.documentElement.dataset.soundEffects=effects?"on":"off";
  document.documentElement.dataset.soundVolume=String(soundVolume/100);
  let musicState: MusicState = "off";
  const updateMusicRow = () => {
    const button = sound?.querySelectorAll<HTMLButtonElement>(".st-row")[1];
    if (!button) return;
    button.setAttribute("data-background-music-toggle", "");
    const labels = { off: "OFF", loading: "加载中…", playing: soundVolume === 0 ? "已静音" : "播放中", paused: "点击播放", blocked: "点击播放", error: "网络慢·重试" };
    button.classList.toggle("on", music);
    button.setAttribute("aria-pressed", String(music));
    const label = button.querySelector(".st-row-state");
    if (label) label.textContent = labels[musicState];
  };
  const backgroundMusic = createBackgroundMusic({
    src: "/media/background-music-v2.m4a",
    enabled: music,
    volume: soundVolume / 100,
    resumeAt: Number(window.sessionStorage.getItem("clone-background-music-time") || "0"),
    onState: state => {
      musicState = state;
      document.documentElement.dataset.backgroundMusic = state;
      updateMusicRow();
    },
  });
  const audio = backgroundMusic.audio;
  const saveMusicProgress = () => {
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA && Number.isFinite(audio.currentTime)) {
      window.sessionStorage.setItem("clone-background-music-time", String(audio.currentTime));
    }
  };
  audio.addEventListener("timeupdate", saveMusicProgress);
  window.addEventListener("beforeunload", saveMusicProgress);
  let audioContext: AudioContext | null = null;
  const playTone=(type:OscillatorType,from:number,to:number,duration:number,level:number,delay=0)=>{
    audioContext??=new AudioContext();
    if(audioContext.state==="suspended")void audioContext.resume();
    const began=audioContext.currentTime+delay;
    const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
    oscillator.type=type;oscillator.frequency.setValueAtTime(from,began);oscillator.frequency.exponentialRampToValueAtTime(Math.max(30,to),began+duration);
    gain.gain.setValueAtTime(.0001,began);gain.gain.exponentialRampToValueAtTime(level*(soundVolume/100),began+.015);gain.gain.exponentialRampToValueAtTime(.0001,began+duration);
    oscillator.connect(gain).connect(audioContext.destination);oscillator.start(began);oscillator.stop(began+duration+.02);
  };
  const playThemeSwitchTone=()=>{
    if(!effects)return;
    // Three overlapping bell-like notes descend and leave a longer, clear tail.
    playTone("sine",2093,1568,.18,.045);
    playTone("triangle",1568,1047,.43,.09,.04);
    playTone("triangle",1318,880,.48,.075,.2);
    playTone("sine",988,659,.52,.065,.38);
  };
  const clickTone = (event: MouseEvent) => {
    if (!effects || (event.target as HTMLElement).closest(".cosmic-nexus,.ns-opt") || !(event.target as HTMLElement).closest("button,a")) return;
    try {
      const anchor=(event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
      if(anchor){
        playTone("sawtooth",170,760,.22,.085);playTone("sine",980,260,.3,.075,.035);playTone("triangle",1280,620,.2,.04,.075);
        const url=new URL(anchor.href,location.href);
        if(url.origin===location.origin&&!anchor.target&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
          saveMusicProgress();
        }
      }else{
        playTone("sine",520,840,.11,.065);playTone("triangle",1040,690,.16,.035,.025);
      }
    } catch { /* Audio may be unavailable in a restricted browser. */ }
  };
  document.addEventListener("click", clickTone);
  const toggleSound = () => {
    if(!sound)return;
    const open=!sound.classList.contains("open");
    if(!open){closeSoundPanel();return;}
    closeBlogMenu();
    closeThemePanel();
    sound.classList.add("open");
    soundButton?.setAttribute("title","收起声音设置");sound.querySelector(".st-panel")?.remove();
    const panel=document.createElement("div");panel.className="st-panel";panel.setAttribute("data-v-316b056f","");
    panel.innerHTML=`<div data-v-316b056f class="st-title">声音设置</div><button data-v-316b056f class="st-row ${effects?"on":""}"><span data-v-316b056f class="st-row-ico">🔔</span><span data-v-316b056f class="st-row-label">交互音效</span><span data-v-316b056f class="st-row-state">${effects?"ON":"OFF"}</span></button><button data-v-316b056f class="st-row ${music?"on":""}"><span data-v-316b056f class="st-row-ico">🎶</span><span data-v-316b056f class="st-row-label">背景音乐</span><span data-v-316b056f class="st-row-state">${music?"ON":"OFF"}</span></button><div data-v-316b056f class="st-vol"><span data-v-316b056f class="st-vol-ico">🔊</span><input data-v-316b056f class="st-range" type="range" min="0" max="100" step="1" aria-label="音量 ${soundVolume}%" value="${soundVolume}"><span data-v-316b056f class="st-vol-num">${soundVolume}</span></div><div data-v-316b056f class="st-tip">音乐状态与播放进度会跨页面保持</div>`;
    sound.append(panel);
    updateMusicRow();
    panel.querySelectorAll<HTMLButtonElement>(".st-row").forEach((button, index) => button.addEventListener("click", () => {
      if (index === 0) {
        effects = !effects;
        window.localStorage.setItem("clone-sound-effects", effects ? "on" : "off");
        document.documentElement.dataset.soundEffects = effects ? "on" : "off";
        button.classList.toggle("on", effects);
        button.querySelector(".st-row-state")!.textContent = effects ? "ON" : "OFF";
      } else if (music && ["blocked", "paused", "error"].includes(musicState)) {
        backgroundMusic.play();
      } else {
        music = !music;
        window.localStorage.setItem("clone-background-music", music ? "on" : "off");
        if (!music) saveMusicProgress();
        backgroundMusic.setEnabled(music);
        updateMusicRow();
      }
    }));
    panel.querySelector<HTMLInputElement>(".st-range")?.addEventListener("input", event => {
      const range = event.target as HTMLInputElement;
      soundVolume = Number(range.value);
      range.setAttribute("aria-label", "音量 " + soundVolume + "%");
      panel.querySelector(".st-vol-num")!.textContent = String(soundVolume);
      audio.volume = soundVolume / 100;
      document.documentElement.dataset.soundVolume = String(soundVolume / 100);
      window.localStorage.setItem("clone-sound-volume", String(soundVolume));
      updateMusicRow();
    });
  };
  soundButton?.addEventListener("click",toggleSound);
  document.addEventListener("pointerdown",closePanelsOnOutsidePointer,true);

  const burger=document.querySelector<HTMLButtonElement>(".VPNavBarHamburger");let mobile:HTMLElement|null=null;
  const toggleMobile=()=>{const open=burger?.getAttribute("aria-expanded")!=="true";burger?.setAttribute("aria-expanded",String(open));document.querySelector(".VPNavBar")?.classList.toggle("screen-open",open);mobile?.remove();mobile=null;if(open){mobile=document.createElement("div");mobile.className="clone-mobile-menu";mobile.innerHTML=`<details class="clone-mobile-blog"><summary>博客 <span aria-hidden="true">⌄</span></summary>${journalLinks.map(([label,url])=>`<a href="${url}">${label}</a>`).join("")}</details>${links.map(([name,href])=>`<a href="${href}">${name}</a>`).join("")}`;document.body.append(mobile);}};
  burger?.addEventListener("click",toggleMobile);
  const toggleBlogMenu = () => {
    if (blogMenu?.getAttribute("aria-expanded") === "true") { closeBlogMenu(); return; }
    closeThemePanel();
    closeSoundPanel();
    blogMenu?.setAttribute("aria-expanded", "true");
    blogFlyout?.classList.add("clone-flyout-open");
  };
  blogMenu?.addEventListener("click",toggleBlogMenu);

  const searchButton=document.querySelector<HTMLButtonElement>(".DocSearch-Button");let search:HTMLElement|null=null;
  const searchButtonLabel=searchButton?.getAttribute("aria-label")??null;
  const searchButtonPlaceholder=searchButton?.querySelector<HTMLElement>(".DocSearch-Button-Placeholder")??null;
  const searchButtonPlaceholderText=searchButtonPlaceholder?.textContent??null;
  if(searchButton){searchButton.setAttribute("aria-label","搜索知识文章");}
  if(searchButtonPlaceholder){searchButtonPlaceholder.textContent="搜索文章";}
  let searchItems:SearchItem[]=[],searchRequest=0,searchDetails=true,searchActive=0,searchLoading=false,searchLoadFailed=false;
  let searchPreviousOverflow="",searchPreviousFocus:HTMLElement|null=null;
  const closeSearch=()=>{
    if(!search)return;
    search.remove();search=null;searchRequest++;
    document.body.style.overflow=searchPreviousOverflow;
    searchPreviousFocus?.focus();searchPreviousFocus=null;
  };
  const entryToSearchItem=(entry:SearchEntry):SearchItem=>{
    const cleanBody=stripMarkdown(entry.bodyMd||"");
    const fallback=cleanBody.slice(0,150);
    return {
      title:entry.title||"未命名文章",
      href:entry.slug?`/moments/tech/${encodeURIComponent(entry.slug)}/`:"/moments/tech/",
      category:"知识文章",
      excerpt:entry.summary||fallback||"查看完整内容",
      keywords:`${entry.tags?.join(" ")||""} ${entry.summary||""} ${cleanBody}`,
      priority:70,
    };
  };
  const loadSearchEntries=async(layer:HTMLElement,update:()=>void)=>{
    const request=++searchRequest;
    try{
      if(!searchIndexCache){
        const response=await fetch("/api/search/",{cache:"force-cache"});
        if(!response.ok)throw new Error("article search unavailable");
        const payload=await response.json();
        searchIndexCache=(Array.isArray(payload?.entries)?payload.entries:[])
          .filter((entry:SearchEntry)=>entry.type==="article")
          .map(entryToSearchItem);
      }
      if(request!==searchRequest||!layer.isConnected)return;
      searchItems=searchIndexCache ?? [];
      searchLoadFailed=false;
    }catch{if(request===searchRequest){searchItems=[];searchLoadFailed=true;}}
    finally{if(request===searchRequest&&layer.isConnected){searchLoading=false;update();}}
  };
  const openSearch=()=>{
    closeBlogMenu();
    closeThemePanel();
    closeSoundPanel();
    if(search){search.querySelector<HTMLInputElement>("input")?.focus();return;}
    searchPreviousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    searchPreviousOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
    searchItems=[];searchLoading=true;searchLoadFailed=false;
    search=document.createElement("div");search.className="clone-search-mask";search.setAttribute("role","dialog");search.setAttribute("aria-modal","true");search.setAttribute("aria-label","知识文章搜索");
    search.innerHTML='<div class="clone-search-box"><div class="clone-search-input"><span aria-hidden="true">⌕</span><input type="search" placeholder="搜索知识文章" aria-label="搜索知识文章"><button type="button" class="clone-search-detail" title="切换摘要显示" aria-pressed="true">☷</button><button type="button" class="clone-search-close" aria-label="关闭搜索">ESC</button></div><div class="clone-search-status" aria-live="polite"></div><div class="clone-search-results" role="listbox" aria-label="知识文章搜索结果"></div><div class="clone-search-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 切换</span><span><kbd>↵</kbd> 阅读</span><span><kbd>ESC</kbd> 关闭</span></div></div>';
    document.body.append(search);
    const layer=search,input=layer.querySelector<HTMLInputElement>("input")!,results=layer.querySelector<HTMLElement>(".clone-search-results")!,status=layer.querySelector<HTMLElement>(".clone-search-status")!;
    const visibleItems=()=>Array.from(results.querySelectorAll<HTMLAnchorElement>(".clone-search-result"));
    const select=(index:number)=>{
      const items=visibleItems();if(!items.length){searchActive=0;return;}
      searchActive=(index+items.length)%items.length;
      items.forEach((item,itemIndex)=>{const active=itemIndex===searchActive;item.classList.toggle("is-active",active);item.setAttribute("aria-selected",String(active));});
      items[searchActive]?.scrollIntoView({block:"nearest"});
    };
    const update=()=>{
      const query=input.value.trim();const normalized=query.toLocaleLowerCase("zh-CN");
      if(!normalized){status.hidden=true;results.hidden=true;status.textContent="";results.innerHTML="";searchActive=0;return;}
      status.hidden=false;results.hidden=false;
      if(searchLoading){status.textContent="正在载入文章索引";results.innerHTML='<div class="clone-search-empty"><b>正在载入知识文章…</b><span>稍等片刻即可开始搜索</span></div>';return;}
      if(searchLoadFailed){status.textContent="文章索引暂时不可用";results.innerHTML='<div class="clone-search-empty"><b>暂时无法载入知识文章</b><span>请稍后重试</span></div>';return;}
      const matched=searchItems.map(item=>{
        const title=item.title.toLocaleLowerCase("zh-CN"),category=item.category.toLocaleLowerCase("zh-CN"),haystack=`${item.title} ${item.category} ${item.excerpt} ${item.keywords}`.toLocaleLowerCase("zh-CN");
        let score=item.priority;if(normalized){if(title===normalized)score+=1000;else if(title.startsWith(normalized))score+=700;else if(title.includes(normalized))score+=500;if(category.includes(normalized))score+=220;if(haystack.includes(normalized))score+=100;}
        return {item,score,matched:!normalized||haystack.includes(normalized)};
      }).filter(result=>result.matched).sort((a,b)=>b.score-a.score).slice(0,30);
      searchActive=0;
      status.textContent=`${matched.length} 篇匹配文章`;
      results.innerHTML=matched.length?matched.map(({item},index)=>`<a class="clone-search-result ${index===0?"is-active":""}" role="option" aria-selected="${index===0}" href="${escapeSearchHtml(item.href)}" data-index="${index}"><span class="clone-search-result-icon" aria-hidden="true">▤</span><span class="clone-search-result-copy"><strong>${highlightSearchText(item.title,query)}</strong><small>${escapeSearchHtml(item.category)}</small>${searchDetails?`<em>${highlightSearchText(item.excerpt,query)}</em>`:""}</span><span class="clone-search-result-arrow" aria-hidden="true">↗</span></a>`).join(""):`<div class="clone-search-empty"><b>没有找到“${escapeSearchHtml(query)}”</b><span>可以尝试标题、标签、摘要或正文里的其他关键词</span></div>`;
      visibleItems().forEach((item,index)=>item.addEventListener("pointerenter",()=>select(index)));
    };
    const onInputKey=(event:KeyboardEvent)=>{
      if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();select(searchActive+(event.key==="ArrowDown"?1:-1));}
      else if(event.key==="Enter"){const current=visibleItems()[searchActive];if(current){event.preventDefault();current.click();}}
    };
    input.addEventListener("input",update);input.addEventListener("keydown",onInputKey);
    layer.querySelector(".clone-search-close")?.addEventListener("click",closeSearch);
    layer.querySelector(".clone-search-detail")?.addEventListener("click",event=>{searchDetails=!searchDetails;(event.currentTarget as HTMLButtonElement).setAttribute("aria-pressed",String(searchDetails));update();});
    layer.addEventListener("click",event=>{if(event.target===layer)closeSearch();});
    update();input.focus();void loadSearchEntries(layer,update);
  };
  searchButton?.addEventListener("click",openSearch);
  const keydown=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();openSearch();}if(e.key==="Escape"){closeBlogMenu();closeThemePanel();closeSoundPanel();closeSearch();}};
  document.addEventListener("keydown",keydown);
  return ()=>{navButton?.removeEventListener("click",toggleTheme);soundButton?.removeEventListener("click",toggleSound);burger?.removeEventListener("click",toggleMobile);blogMenu?.removeEventListener("click",toggleBlogMenu);searchButton?.removeEventListener("click",openSearch);if(searchButton){if(searchButtonLabel===null)searchButton.removeAttribute("aria-label");else searchButton.setAttribute("aria-label",searchButtonLabel);}if(searchButtonPlaceholder&&searchButtonPlaceholderText!==null)searchButtonPlaceholder.textContent=searchButtonPlaceholderText;document.removeEventListener("keydown",keydown);document.removeEventListener("click",clickTone);document.removeEventListener("pointerdown",closePanelsOnOutsidePointer,true);document.removeEventListener("visibilitychange",syncOrbitPlayback);window.removeEventListener("beforeunload",saveMusicProgress);audio.removeEventListener("timeupdate",saveMusicProgress);saveMusicProgress();backgroundMusic.dispose();orbitPlayback?.dispose();void audioContext?.close();closeBlogMenu();blogPanelTitle.remove();closeThemePanel();closeSoundPanel();closeSearch();mobile?.remove();if(!existingAdminLink)adminLink.remove();if(createdStar)star?.remove();disposeGalaxy();};
}
