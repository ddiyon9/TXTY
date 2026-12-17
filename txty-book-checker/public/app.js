const $=s=>document.querySelector(s);
let books=[],settings={},filter="all", selectedGenre="", selectedSeries="", sortMode="new";
const KEY="txty-book-log-v1";
const getSaved=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}};
const saved=getSaved();
function persist(){localStorage.setItem(KEY,JSON.stringify(saved));}
function updateProgress(){
 const read=books.filter(b=>saved[b.id]).length,total=books.length,pct=total?Math.round(read/total*100):0;
 $("#read-count").textContent=read;$("#total-count").textContent=total;$("#progress-percent").textContent=pct+"%";$("#progress-fill").style.width=pct+"%";$("#all-count").textContent=total;
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(){
 const q=$("#search").value.trim().toLowerCase(),series=selectedSeries,sort=sortMode;
 let list=books.filter(b=>(filter==="all"||(filter==="read"&&saved[b.id])||(filter==="unread"&&!saved[b.id]))&&(!series||b.series===series)&&(!selectedGenre||(b.genres||[]).includes(selectedGenre))&&(!q||(b.title+" "+b.series+" "+b.isbn).toLowerCase().includes(q)));
 list.sort((a,b)=>sort==="title"?a.title.localeCompare(b.title,"ko"):sort==="old"?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
 $("#result-count").textContent=`${list.length}권 표시 중`;
 $("#book-grid").innerHTML=list.length?list.map(b=>`<article class="book-card ${saved[b.id]?"is-read":""}">
 <div class="cover">${b.cover?`<img src="${esc(b.cover)}" alt="${esc(b.title)} 표지" loading="lazy">`:`<span>${esc(b.title)}</span>`}</div>
 <div class="book-meta"><div class="series-label">${esc([b.series,b.number].filter(Boolean).join(" · ")||"TXTY BOOKS")}</div>
 <div class="book-title">${esc(b.title)}</div><div class="book-date">${esc(b.date)}</div>
 <label class="check-row"><input type="checkbox" data-id="${esc(b.id)}" ${saved[b.id]?"checked":""}><span>${saved[b.id]?"읽었어요":"안 읽었어요"}</span></label></div></article>`).join(""):`<div class="empty">검색 결과가 없습니다.</div>`;
 updateProgress();
}
async function init(){
 try{
  const [br,sr]=await Promise.all([fetch("/api/books"),fetch("/api/settings")]);
  if(!br.ok||!sr.ok)throw new Error("load");
  const data=await br.json();books=data.books;settings=await sr.json();
  $("#banner-title").textContent=settings.bannerTitle;$("#banner-subtitle").textContent=settings.bannerSubtitle;
  if(settings.bannerImage) {const img=document.createElement("img");img.src=settings.bannerImage;img.alt="";img.className="brand-logo";$(".brand-logo").replaceWith(img);}
  for(const [key,val] of [["primary",settings.primary],["accent",settings.accent],["secondary",settings.secondary]])document.documentElement.style.setProperty("--"+({primary:"blue",accent:"yellow",secondary:"sky"}[key]),val);
  const genres=[...new Set(books.flatMap(b=>b.genres||[]))].sort((a,b)=>a.localeCompare(b,"ko"));
  $("#genre-options").innerHTML=`<button type="button" class="genre-option ${selectedGenre===""?"selected":""}" data-genre="">모든 장르</button>`+genres.map(g=>`<button type="button" class="genre-option ${selectedGenre===g?"selected":""}" data-genre="${esc(g)}">${esc(g)}</button>`).join("");
  const genreDropdown=$("#genre-dropdown");
  genreDropdown.querySelector("summary").textContent=selectedGenre||"모든 장르";
  const series=[...new Set(books.map(b=>b.series).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ko"));
  $("#series-options").innerHTML=`<button type="button" class="genre-option selected" data-series="">모든 시리즈</button>`+series.map(s=>`<button type="button" class="genre-option" data-series="${esc(s)}">${esc(s)}</button>`).join("");
  render();
 }catch(e){$("#book-grid").innerHTML='<div class="empty">도서 목록을 불러오지 못했습니다. 관리자에게 문의해 주세요.</div>';}
}
document.addEventListener("change",e=>{if(e.target.matches("[data-id]")){saved[e.target.dataset.id]=e.target.checked;if(!e.target.checked)delete saved[e.target.dataset.id];persist();render();}});
document.querySelectorAll(".filter[data-filter]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".filter[data-filter]").forEach(x=>x.classList.remove("active"));b.classList.add("active");filter=b.dataset.filter;render();}));
document.addEventListener("click",e=>{
 const genre=e.target.closest("button[data-genre]");
 if(genre){selectedGenre=genre.dataset.genre||"";if(selectedGenre){selectedSeries="";$("#series-dropdown summary").textContent="모든 시리즈";$("#series-options").querySelectorAll("[data-series]").forEach(b=>b.classList.toggle("selected",b.dataset.series===""));}$("#genre-dropdown summary").textContent=selectedGenre||"모든 장르";$("#genre-options").querySelectorAll("[data-genre]").forEach(b=>b.classList.toggle("selected",b.dataset.genre===selectedGenre));$("#genre-dropdown").open=false;render();return;}
 const series=e.target.closest("button[data-series]");
 if(series){selectedSeries=series.dataset.series||"";if(selectedSeries){selectedGenre="";$("#genre-dropdown summary").textContent="모든 장르";$("#genre-options").querySelectorAll("[data-genre]").forEach(b=>b.classList.toggle("selected",b.dataset.genre===""));}$("#series-dropdown summary").textContent=selectedSeries||"모든 시리즈";$("#series-options").querySelectorAll("[data-series]").forEach(b=>b.classList.toggle("selected",b.dataset.series===selectedSeries));$("#series-dropdown").open=false;render();return;}
 const sort=e.target.closest("button[data-sort]");
 if(sort){sortMode=sort.dataset.sort;$("#sort-dropdown summary").textContent=sort.textContent;$("#sort-options").querySelectorAll("[data-sort]").forEach(b=>b.classList.toggle("selected",b.dataset.sort===sortMode));$("#sort-dropdown").open=false;render();}
});
// 장르 목록 바깥을 클릭하거나 Escape를 누르면 다른 기본 select처럼 닫힙니다.
const dropdowns=["#genre-dropdown","#series-dropdown","#sort-dropdown"].map(s=>$(s));
document.addEventListener("click",e=>dropdowns.forEach(d=>{if(d.open&&!d.contains(e.target))d.open=false;}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")dropdowns.forEach(d=>{if(d.open){d.open=false;d.querySelector("summary").focus();}});});
$("#search").addEventListener("input",render);
$("#reset").addEventListener("click",()=>{if(confirm("이 브라우저에 저장된 읽음 기록을 모두 초기화할까요?")){Object.keys(saved).forEach(k=>delete saved[k]);persist();render();}});

async function exportReadingJpg(){
 const readBooks=books.filter(b=>saved[b.id]);
 if(!readBooks.length){alert("읽은 책을 먼저 체크해 주세요.");return;}
 const width=1200,pad=64,gap=28,cols=4,cardW=(width-pad*2-gap*(cols-1))/cols,coverH=cardW*1.38,titleH=64,cardH=coverH+titleH+26;
 const rows=Math.ceil(readBooks.length/cols),headerH=300,height=headerH+pad*2+rows*(cardH+gap)+pad;
 const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext("2d");
 ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);
 ctx.fillStyle="#004098";ctx.fillRect(0,0,width,18);
 ctx.fillStyle="#004098";ctx.font="bold 30px Arial,sans-serif";ctx.fillText("TXTY READING ARCHIVE",pad,90);
 ctx.fillStyle="#172238";ctx.font="bold 58px Arial,sans-serif";ctx.fillText("나의 독서 기록",pad,165);
 const total=books.length,pct=total?Math.round(readBooks.length/total*100):0;
 ctx.fillStyle="#004098";ctx.font="bold 38px Arial,sans-serif";ctx.fillText("읽은 책 "+readBooks.length+"권 / 전체 "+total+"권",pad,225);
 ctx.fillStyle="#e4ebf5";roundRect(ctx,pad,250,width-pad*2,18,9);ctx.fill();
 ctx.fillStyle="#fdd108";roundRect(ctx,pad,250,(width-pad*2)*pct/100,18,9);ctx.fill();
 ctx.fillStyle="#004098";ctx.font="bold 24px Arial,sans-serif";ctx.fillText(pct+"%",width-pad-70,225);
 for(let i=0;i<readBooks.length;i++){
  const b=readBooks[i],x=pad+(i%cols)*(cardW+gap),y=headerH+pad+Math.floor(i/cols)*(cardH+gap);
  ctx.fillStyle="#f5f7fb";roundRect(ctx,x,y,cardW,cardH,14);ctx.fill();
  if(b.cover){
   try{const img=await loadImage(b.cover);const scale=Math.min((cardW-20)/img.width,(coverH-20)/img.height);const w=img.width*scale,h=img.height*scale;ctx.drawImage(img,x+(cardW-w)/2,y+10+(coverH-20-h)/2,w,h);}catch{}
  }
  ctx.fillStyle="#172238";ctx.font="bold 22px Arial,sans-serif";wrapCanvasText(ctx,b.title,x+12,y+coverH+28,cardW-24,29,2);
 }
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.92));
 if(!blob){alert("이미지를 만들지 못했습니다. 다시 시도해 주세요.");return;}
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="TXTY_나의_독서기록.jpg";a.click();URL.revokeObjectURL(url);
}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src;});}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function wrapCanvasText(ctx,text,x,y,maxWidth,lineHeight,maxLines){let line="",lines=[];for(const ch of text){if(ctx.measureText(line+ch).width>maxWidth&&line){lines.push(line);line=ch;}else line+=ch;}if(line)lines.push(line);lines.slice(0,maxLines).forEach((l,i)=>ctx.fillText(l,x,y+i*lineHeight));}

$("#export-jpg").addEventListener("click",exportReadingJpg);
init();