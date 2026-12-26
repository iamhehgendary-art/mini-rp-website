const TREES={technologies:{title:"Древо технологий",start:"stone"},lifestyle:{title:"Древо образа жизни",start:"start"}};
const BG="#555",FG="#fff",FONT="/font/cascadia-code/r.ttf";
const name=Object.keys(TREES).find(k=>new URLSearchParams(location.search).has(k));
const $=id=>document.getElementById(id);
let svg=null,sel=new Set();

function toast(t){const m=$("msg");m.textContent=t;m.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>m.hidden=true,2200)}

// у каждого древа своя cookie, localStorage — запасной вариант
function store(tree,selected){
 const key="mrp_"+tree,j=JSON.stringify({app:"mrp-tree",version:2,tree,selected});
 document.cookie=key+"="+encodeURIComponent(j)+"; path=/; max-age=31536000; SameSite=Lax";
 try{localStorage.setItem(key,j)}catch(e){}
}
function saved(tree){
 const key="mrp_"+tree,m=document.cookie.match(new RegExp("(?:^|; )"+key+"=([^;]*)"));
 try{if(m)return JSON.parse(decodeURIComponent(m[1]))}catch(e){}
 try{let l=localStorage.getItem(key);
  if(!l&&tree=="technologies")l=localStorage.getItem("mrp_tree"); // старое сохранение
  return JSON.parse(l)}catch(e){return null}
}

function paint(){
 const nodes=svg.querySelectorAll(".node");
 nodes.forEach(n=>{
  const on=sel.has(n.id.slice(2)),c=on?BG:FG,ic=n.querySelector(".ic");
  n.querySelector(".bg").style.fill=on?FG:BG;
  ic.style.stroke=c;ic.querySelectorAll("text").forEach(t=>t.style.fill=c);
 });
 $("cnt").textContent="Выбрано: "+sel.size+" / "+nodes.length;
}
function update(){paint();store(name,[...sel])}

async function openEditor(){
 const cfg=TREES[name];document.title=cfg.title;$("app").hidden=false;
 try{
  const r=await fetch("/tree/"+name+".svg");if(!r.ok)throw 0;
  $("view").innerHTML=await r.text();svg=$("view").querySelector("svg");if(!svg)throw 0;
 }catch(e){toast("Не удалось загрузить "+name+".svg");return}
 const ids=new Set();
 svg.querySelectorAll(".node").forEach(n=>{
  const id=n.id.slice(2);ids.add(id);
  if(id!==cfg.start)n.addEventListener("click",()=>{sel.has(id)?sel.delete(id):sel.add(id);update()});
 });
 const d=saved(name);
 sel=new Set([cfg.start,...((d&&d.selected)||[]).filter(x=>ids.has(x))]);
 update();

 $("clr").onclick=()=>{if(sel.size>1&&confirm("Снять все отметки?")){sel=new Set([cfg.start]);update()}};
 $("ej").onclick=()=>dl(new Blob([JSON.stringify({app:"mrp-tree",version:2,tree:name,selected:[...sel]},null,1)],{type:"application/json"}),name+".json");
 $("es").onclick=async()=>dl(new Blob([await svgText()],{type:"image/svg+xml"}),name+".svg");
 $("ep").onclick=exportPng;
}

function dl(blob,file){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}

async function fontCss(){
 try{
  const r=await fetch(FONT);if(!r.ok)return "";
  const u=new Uint8Array(await r.arrayBuffer());let s="";
  for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
  return '<style>@font-face{font-family:"Cascadia Code";src:url(data:font/ttf;base64,'+btoa(s)+') format("truetype")}</style>';
 }catch(e){return ""}
}
async function svgText(font){
 const css=font?await fontCss():"";
 return new XMLSerializer().serializeToString(svg).replace(/<svg[^>]*>/,m=>m+css);
}
async function exportPng(){
 const vb=svg.viewBox.baseVal,k=3,img=new Image();
 img.onload=()=>{const c=document.createElement("canvas");c.width=vb.width*k;c.height=vb.height*k;
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  c.toBlob(b=>dl(b,name+".png"),"image/png")};
 img.onerror=()=>toast("Ошибка экспорта PNG");
 img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(await svgText(true));
}

$("open").onchange=async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 try{
  const d=JSON.parse(await f.text());if(!Array.isArray(d.selected))throw 0;
  const tree=d.tree||"technologies"; // в старых JSON поля tree нет
  if(!Object.hasOwn(TREES,tree))throw 0;
  store(tree,d.selected);location.href="/tree?"+tree;
 }catch(x){toast("Не удалось прочитать JSON")}
};

if(name)openEditor();else $("start").hidden=false;
