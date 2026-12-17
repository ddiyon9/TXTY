const $=s=>document.querySelector(s);
let books=[],settings={},filter="all", selectedGenre="";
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
 const q=$("#search").value.trim().toLowerCase(),series=$("#series").value,sort=$("#sort").value;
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
  $("#series").innerHTML='<option value="">모든 시리즈</option>'+series.map(s=>`<option>${esc(s)}</option>`).join("");
  render();
 }catch(e){$("#book-grid").innerHTML='<div class="empty">도서 목록을 불러오지 못했습니다. 관리자에게 문의해 주세요.</div>';}
}
document.addEventListener("change",e=>{if(e.target.matches("[data-id]")){saved[e.target.dataset.id]=e.target.checked;if(!e.target.checked)delete saved[e.target.dataset.id];persist();render();}});
document.querySelectorAll(".filter[data-filter]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".filter[data-filter]").forEach(x=>x.classList.remove("active"));b.classList.add("active");filter=b.dataset.filter;render();}));
document.addEventListener("click",e=>{const option=e.target.closest("button[data-genre]");if(!option)return;selectedGenre=option.dataset.genre||"";const summary=$("#genre-dropdown summary");summary.textContent=selectedGenre||"모든 장르";$("#genre-options").querySelectorAll("[data-genre]").forEach(b=>b.classList.toggle("selected",b.dataset.genre===selectedGenre));$("#genre-dropdown").open=false;render();});
// 장르 목록 바깥을 클릭하거나 Escape를 누르면 다른 기본 select처럼 닫힙니다.
const genreDropdownEl=$("#genre-dropdown");
document.addEventListener("click",e=>{if(genreDropdownEl.open&&!genreDropdownEl.contains(e.target))genreDropdownEl.open=false;});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&genreDropdownEl.open){genreDropdownEl.open=false;genreDropdownEl.querySelector("summary").focus();}});
["search","series","sort"].forEach(id=>$("#"+id).addEventListener(id==="search"?"input":"change",render));
$("#reset").addEventListener("click",()=>{if(confirm("이 브라우저에 저장된 읽음 기록을 모두 초기화할까요?")){Object.keys(saved).forEach(k=>delete saved[k]);persist();render();}});
init();