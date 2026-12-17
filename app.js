/* ポケモンチャンピオンズ 対戦ログ — 端末内(localStorage)保存・ビルド不要
   データ: data/champdata.js(CHAMP) / data/movedata.js(MOVES) / data/usage.js(USAGE) */
'use strict';

/* ============ 定数: タイプ ============ */
const TYPES = ["ノーマル","ほのお","みず","でんき","くさ","こおり","かくとう","どく","じめん","ひこう","エスパー","むし","いわ","ゴースト","ドラゴン","あく","はがね","フェアリー"];
const TYPE_COLOR = {ノーマル:"#9fa19f",ほのお:"#e62829",みず:"#2980ef",でんき:"#d9a400",くさ:"#3fa129",こおり:"#37b6c9",かくとう:"#ff8000",どく:"#9141cb",じめん:"#915121",ひこう:"#5f9fe0",エスパー:"#ef4179",むし:"#7f9c1c",いわ:"#9a8f54",ゴースト:"#704170",ドラゴン:"#5060e1",あく:"#504640",はがね:"#5f93a8",フェアリー:"#d972d9"};

/* 攻撃タイプ -> {防御タイプ: 倍率}（1倍は省略） */
const EFF = {
  ノーマル:{いわ:.5,はがね:.5,ゴースト:0},
  ほのお:{くさ:2,こおり:2,むし:2,はがね:2,ほのお:.5,みず:.5,いわ:.5,ドラゴン:.5},
  みず:{ほのお:2,じめん:2,いわ:2,みず:.5,くさ:.5,ドラゴン:.5},
  でんき:{みず:2,ひこう:2,でんき:.5,くさ:.5,ドラゴン:.5,じめん:0},
  くさ:{みず:2,じめん:2,いわ:2,ほのお:.5,くさ:.5,どく:.5,ひこう:.5,むし:.5,ドラゴン:.5,はがね:.5},
  こおり:{くさ:2,じめん:2,ひこう:2,ドラゴン:2,ほのお:.5,みず:.5,こおり:.5,はがね:.5},
  かくとう:{ノーマル:2,こおり:2,いわ:2,あく:2,はがね:2,どく:.5,ひこう:.5,エスパー:.5,むし:.5,フェアリー:.5,ゴースト:0},
  どく:{くさ:2,フェアリー:2,どく:.5,じめん:.5,いわ:.5,ゴースト:.5,はがね:0},
  じめん:{ほのお:2,でんき:2,どく:2,いわ:2,はがね:2,くさ:.5,むし:.5,ひこう:0},
  ひこう:{くさ:2,かくとう:2,むし:2,でんき:.5,いわ:.5,はがね:.5},
  エスパー:{かくとう:2,どく:2,エスパー:.5,はがね:.5,あく:0},
  むし:{くさ:2,エスパー:2,あく:2,ほのお:.5,かくとう:.5,どく:.5,ひこう:.5,ゴースト:.5,はがね:.5,フェアリー:.5},
  いわ:{ほのお:2,こおり:2,ひこう:2,むし:2,かくとう:.5,じめん:.5,はがね:.5},
  ゴースト:{エスパー:2,ゴースト:2,あく:.5,ノーマル:0},
  ドラゴン:{ドラゴン:2,はがね:.5,フェアリー:0},
  あく:{エスパー:2,ゴースト:2,かくとう:.5,あく:.5,フェアリー:.5},
  はがね:{こおり:2,いわ:2,フェアリー:2,ほのお:.5,みず:.5,でんき:.5,はがね:.5},
  フェアリー:{かくとう:2,ドラゴン:2,あく:2,ほのお:.5,どく:.5,はがね:.5},
};
function eff1(att, def){ const m = EFF[att]; return (m && def in m) ? m[def] : 1; }
/* 複合タイプ defTypes に対する攻撃タイプ att の倍率 */
function effMulti(att, defTypes){ return defTypes.reduce((p,d)=>p*eff1(att,d),1); }
/* defTypes の弱点（2倍以上の攻撃タイプ）と耐性 */
function weaknesses(defTypes){
  const w=[],r=[];
  TYPES.forEach(a=>{ const m=effMulti(a,defTypes); if(m>=2) w.push([a,m]); else if(m<1) r.push([a,m]); });
  w.sort((x,y)=>y[1]-x[1]); return {weak:w,resist:r};
}

/* ============ データインデックス ============ */
const CHAMP = window.CHAMP || [];
const MOVES = window.MOVES || {};
const USAGE = window.USAGE || {};
// 名前 -> champ エントリ
const champByName = {};
CHAMP.forEach(e=>{ if(e && e[0]) champByName[e[0]] = e; });
const ALL_NAMES = CHAMP.map(e=>e[0]).filter(Boolean);
// usage.js と champdata.js のフォーム表記差を吸収して champ エントリを引く
const FORM_ALIAS = {"黄昏":"たそがれ","夜":"まよなか","ロー":"ローキー","永遠":"永遠の花","炎":"ブレイズ","水":"アクア","格闘":"コンバット","闘":"コンバット"};
function resolveChampName(name){
  if(!name) return null;
  if(champByName[name]) return name;
  // ロトム系: 「ウォッシュロトム」→「ロトム（ウォッシュ）」
  let m=name.match(/^(.+)ロトム$/);
  if(m && champByName["ロトム（"+m[1]+"）"]) return "ロトム（"+m[1]+"）";
  // 括弧フォーム: 「ベース(フォーム)」/「ベース（フォーム）」
  let mm=name.match(/^(.+?)[（(](.+?)[)）]$/);
  if(mm){
    const base=mm[1], form=mm[2];
    if((form==="オス"||form==="♂") && champByName[base]) return base;
    if(form==="メス"||form==="♀"){ if(champByName[base+"（♀）"]) return base+"（♀）"; }
    if(champByName[base+"（"+form+"）"]) return base+"（"+form+"）";
    if(FORM_ALIAS[form] && champByName[base+"（"+FORM_ALIAS[form]+"）"]) return base+"（"+FORM_ALIAS[form]+"）";
    if(champByName[base]) return base; // 昼/ハイ/緑 などベース扱い
  }
  return null;
}
function entryOf(name){ const r=resolveChampName(name); return r?champByName[r]:null; }
function typesOf(name){ const e=entryOf(name); return e ? e[3] : []; }
function statsOf(name){ const e=entryOf(name); return e ? e[2] : null; }
function abilitiesOf(name){ const e=entryOf(name); return e ? (e[9]||[]) : []; }
function movesOf(name){ const e=entryOf(name); if(!e) return []; return (e[8]||[]).map(tid=> (MOVES[tid]&&MOVES[tid][0]) || tid ); }
// 使用率ランキング（rank順）
// 姿違い（rank=null）には同じ図鑑番号の本体の順位を割り当ててランキングへ組み込む
const _dexRank={};
Object.keys(USAGE).forEach(k=>{ if(k==="__total")return; const u=USAGE[k]; if(u.rank!=null){ const d=u.dex; if(_dexRank[d]==null||u.rank<_dexRank[d]) _dexRank[d]=u.rank; } });
const USAGE_LIST = Object.keys(USAGE).filter(k=>k!=="__total")
  .map(name=>{ const u=USAGE[name]; const erank=(u.rank!=null)?u.rank:(_dexRank[u.dex]!=null?_dexRank[u.dex]:9999); return {name, ...u, erank, isForm:u.rank==null}; })
  .sort((a,b)=> (a.erank-b.erank) || ((a.isForm?1:0)-(b.isForm?1:0)) || a.name.localeCompare(b.name));

/* ============ 画像・アイテム・性格・スキン特性（既存プロジェクトから移植） ============ */
const CHAMP_ITEMS = window.CHAMP_ITEMS || [];              // [JP名, EN名, 画像slug]
const itemByName = {}; CHAMP_ITEMS.forEach(it=>{ itemByName[it[0]] = it; });
const ALL_ITEM_NAMES = CHAMP_ITEMS.map(it=>it[0]);
const SPR = {
  home:"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/",
  champ:"https://raw.githubusercontent.com/KevinToodlepoot/pokemon-champions-sprites/main/sprites/",
  champItem:"https://raw.githubusercontent.com/KevinToodlepoot/pokemon-champions-sprites/main/items/",
  sdown:"https://play.pokemonshowdown.com/sprites/gen5/",
  paItem:"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/",
};
// 画像の多段フォールバック（onerror で次の候補へ）
window.imgFB = function(img){
  const a=(img.getAttribute("data-fb")||"").split("|").filter(Boolean);
  if(!a.length){ img.onerror=null; img.style.visibility="hidden"; return; }
  img.setAttribute("data-fb", a.slice(1).join("|")); img.src=a[0];
};
function pokeImgHTML(name, style){
  const p=entryOf(name); if(!p) return "";
  const s=[]; if(p[4]>0) s.push(SPR.home+p[4]+".png"); if(p[7]) s.push(SPR.champ+p[7]+".png"); s.push(SPR.sdown+p[6]+".png");
  return `<img loading="lazy" class="pimg" src="${s[0]}" data-fb="${s.slice(1).join("|")}" onerror="imgFB(this)"${style?` style="${style}"`:""} alt="">`;
}
function itemImgHTML(name, style){
  const it=itemByName[name]; if(!it) return "";
  return `<img loading="lazy" class="iimg" src="${SPR.paItem+it[2]+".png"}" data-fb="${SPR.champItem+it[2]+".png"}" onerror="imgFB(this)"${style?` style="${style}"`:""} alt="">`;
}

/* 性格 [name, up, dn] 1=A 2=B 3=C 4=D 5=S, 0=無補正 */
const NATURES=[["まじめ",0,0],["いじっぱり",1,3],["ようき",5,3],["ひかえめ",3,1],["おくびょう",5,1],["ずぶとい",2,1],["わんぱく",2,3],["しんちょう",4,3],["おだやか",4,1],["さみしがり",1,2],["やんちゃ",1,4],["ゆうかん",1,5],["のうてんき",2,4],["のんき",2,5],["おっとり",3,2],["うっかりや",3,4],["れいせい",3,5],["おとなしい",4,2],["なまいき",4,5],["せっかち",5,2],["むじゃき",5,4],["がんばりや",0,0],["すなお",0,0],["てれや",0,0],["きまぐれ",0,0]];
const natByName={}; NATURES.forEach(n=>natByName[n[0]]=n);
const IDX2LETTER={1:"A",2:"B",3:"C",4:"D",5:"S"};
const EV_KEYS=["H","A","B","C","D","S"];
function natLabel(name){ const n=natByName[name]; if(!n) return name||""; if(!n[1]&&!n[2]) return name+"（無補正）"; return `${name}（${IDX2LETTER[n[1]]}↑${IDX2LETTER[n[2]]}↓）`; }
function natUpDnIdx(name){ const n=natByName[name]; return n?{up:n[1],dn:n[2]}:{up:0,dn:0}; }
function natArrowHTML(name){ const n=natByName[name]; if(!n||(!n[1]&&!n[2])) return ""; return ` <span class="nup">${IDX2LETTER[n[1]]}↑</span><span class="ndn">${IDX2LETTER[n[2]]}↓</span>`; }
function evSpreadLabel(arr){ return (arr||[]).map((v,i)=>v>0?`${EV_KEYS[i]}${v}`:null).filter(Boolean).join(" ") || "無振り"; }

/* スキン系特性: ノーマル技の与えるタイプを変更 */
const SKIN={"フェアリースキン":"フェアリー","エレキスキン":"でんき","フリーズスキン":"こおり","スカイスキン":"ひこう","ノーマルスキン":"ノーマル"};

/* 技JP名 → [jp,威力,タイプ,分類] */
const moveByJp={}; Object.keys(MOVES).forEach(slug=>{ const m=MOVES[slug]; if(!moveByJp[m[0]]) moveByJp[m[0]]=m; });
function moveTypeJp(jp){ return moveByJp[jp]?moveByJp[jp][2]:null; }
function moveCatJp(jp){ return moveByJp[jp]?moveByJp[jp][3]:null; }
// champ名 → 使用率エントリ（逆引き）。技/努力値プリセットに使う
const usageByChamp={};
USAGE_LIST.forEach(u=>{ const r=resolveChampName(u.name); if(r && !usageByChamp[r]) usageByChamp[r]=u; });
function moveUsagePct(name){ const u=usageByChamp[name]; const m={}; if(u&&u.moves) u.moves.forEach(a=>{ m[a[0]]=a[1]; }); return m; }
// 採用率（順位ベースの上位パーセンタイル）。rankOf: 使用率エントリの順位
const USAGE_TOTAL=(USAGE && USAGE.__total) || USAGE_LIST.length || 0;
function topPctOfRank(rank){ return (rank&&USAGE_TOTAL)?Math.max(1,Math.ceil(rank/USAGE_TOTAL*100)):null; }
function adoptionLabel(name){ const u=usageByChamp[name]; const p=u?topPctOfRank(u.erank!=null?u.erank:u.rank):null; return p?`採用上位${p}%`:""; }
// 採用率が最も高い特性（使用可能な特性の中から）
function topAbility(name){ const abs=abilitiesOf(name); if(!abs.length) return ""; const u=usageByChamp[name];
  if(u&&u.abilities){ for(const a of u.abilities){ if(abs.includes(a[0])) return a[0]; } } return abs[0]; }
function moveCatBadge(mv){ const info=moveByJp[mv]; if(!info) return `<span class="mcat" style="background:#888">?</span>`; const c=info[3]; return `<span class="mcat" style="background:${TYPE_COLOR[info[2]]||'#888'}">${c==="変化"?"変":c==="物理"?"物":"特"}</span>`; }

/* ============ localStorage ============ */
const KEY = "pcl_v1";
let state = load();
function load(){
  try{ const s = JSON.parse(localStorage.getItem(KEY)); if(s && s.parties) return s; }catch(e){}
  return {parties:[], matches:[], settings:{apiKey:"", model:"claude-sonnet-4-6"}};
}
function save(){ localStorage.setItem(KEY, JSON.stringify(state)); }
function uid(){ return (crypto.randomUUID ? crypto.randomUUID() : "id"+Date.now()+Math.floor(Math.random()*1e6)); }
function todayISO(){ const d=new Date(); const z=n=>String(n).padStart(2,"0"); return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`; }
function fmtDate(iso){ if(!iso) return ""; const [y,m,d]=iso.split("-"); return `${+m}/${+d}`; }

/* ============ DOM ヘルパ ============ */
const $ = sel => document.querySelector(sel);
const el = (tag, props={}, kids=[]) => {
  const n=document.createElement(tag);
  for(const k in props){ if(k==="class") n.className=props[k]; else if(k==="html") n.innerHTML=props[k]; else if(k.startsWith("on")) n.addEventListener(k.slice(2),props[k]); else n.setAttribute(k,props[k]); }
  (Array.isArray(kids)?kids:[kids]).forEach(c=>{ if(c==null) return; n.appendChild(typeof c==="string"?document.createTextNode(c):c); });
  return n;
};
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function typePillsHTML(types){ return (types||[]).map(t=>`<span class="tp" style="background:${TYPE_COLOR[t]||'#666'}">${esc(t)}</span>`).join(""); }

/* ============ タブ切替 ============ */
function showTab(name){
  document.querySelectorAll(".tab").forEach(s=>s.classList.add("hidden"));
  $("#tab-"+name).classList.remove("hidden");
  document.querySelectorAll(".tabbtn").forEach(b=>b.classList.toggle("active", b.dataset.tab===name));
  window.scrollTo(0,0);
  if(name==="matches") renderMatches();
  if(name==="parties") renderParties();
  if(name==="stats") renderStats();
  if(name==="meta") renderMeta();
  if(name==="calc") renderCalc();
  if(name==="dex") renderDex();
}
document.querySelectorAll(".tabbtn").forEach(b=> b.addEventListener("click", ()=>showTab(b.dataset.tab)));

/* ============ モーダル ============ */
function openModal(title, bodyNode){
  $("#modalTitle").textContent = title;
  const b=$("#modalBody"); b.innerHTML=""; b.appendChild(bodyNode);
  $("#modal").classList.remove("hidden");
}
function closeModal(){ $("#modal").classList.add("hidden"); $("#modalBody").innerHTML=""; }
$("#modalClose").addEventListener("click", closeModal);
$("#modal").addEventListener("click", e=>{ if(e.target.id==="modal") closeModal(); });

/* ============ 対戦記録 ============ */
function renderMatches(){
  const ms = [...state.matches].sort((a,b)=> (b.date||"").localeCompare(a.date||"") || (b._t||0)-(a._t||0));
  // クイック統計
  const w = ms.filter(m=>m.result==="win").length, l = ms.length-w;
  const wr = ms.length ? Math.round(w/ms.length*100) : 0;
  $("#quickStat").innerHTML =
    `<div class="qs"><b>${ms.length}</b><span>試合</span></div>`+
    `<div class="qs"><b style="color:var(--win)">${w}</b><span>勝ち</span></div>`+
    `<div class="qs"><b style="color:var(--lose)">${l}</b><span>負け</span></div>`+
    `<div class="qs"><b>${wr}%</b><span>勝率</span></div>`;

  const list=$("#matchList"); list.innerHTML="";
  if(!ms.length){ list.appendChild(el("div",{class:"empty"},"まだ記録がありません。「＋ 記録する」から対戦を追加しましょう。")); return; }
  ms.forEach(m=>{
    const party = state.parties.find(p=>p.id===m.partyId);
    const card = el("div",{class:"card"});
    const oppChips = (m.opp||[]).filter(Boolean).map(n=>{
      const t=typesOf(n);
      return `<span class="chip">${pokeImgHTML(n,"width:18px;height:18px;vertical-align:-4px")}${esc(n)}${t.length?` <span class="weakto">${typePillsHTML(t.slice(0,2))}</span>`:""}</span>`;
    }).join("");
    card.innerHTML =
      `<div class="match-top">
         <span class="badge ${m.result}">${m.result==="win"?"WIN":"LOSE"}</span>
         <span class="match-date">${esc(fmtDate(m.date))}${m.order?` ・ ${m.order==="first"?"先攻":"後攻"}`:""}</span>
         <span class="match-meta">${party?esc(party.name):""}${m.format?`<br>${esc(m.format)}`:""}</span>
       </div>`+
      (oppChips?`<div class="chips">${oppChips}</div>`:"")+
      (m.memo?`<div class="memo">${esc(m.memo)}</div>`:"");
    const act = el("div",{class:"row-actions"},[
      el("button",{class:"ghost",onclick:()=>matchForm(m)},"編集"),
      el("button",{class:"danger",onclick:()=>{ if(confirm("この記録を削除しますか？")){ state.matches=state.matches.filter(x=>x.id!==m.id); save(); renderMatches(); } }},"削除"),
    ]);
    card.appendChild(act);
    list.appendChild(card);
  });
}

function matchForm(existing){
  const m = existing ? {...existing, opp:[...(existing.opp||[])]} : {id:uid(), date:todayISO(), result:"win", partyId:"", order:"", opp:[], memo:"", format:""};
  const box = el("div");

  // 勝敗セグメント
  const seg = el("div",{class:"seg"});
  const bw=el("button",{},"勝ち"), bl=el("button",{},"負け");
  function syncSeg(){ bw.className = m.result==="win"?"on-win":""; bl.className = m.result==="lose"?"on-lose":""; }
  bw.onclick=()=>{m.result="win";syncSeg();}; bl.onclick=()=>{m.result="lose";syncSeg();};
  seg.append(bw,bl); syncSeg();

  // パーティ選択
  const partySel = el("select");
  partySel.appendChild(el("option",{value:""},"（使用パーティ未選択）"));
  state.parties.forEach(p=> partySel.appendChild(el("option",{value:p.id}, p.name)));
  partySel.value = m.partyId||"";

  const dateIn = el("input",{type:"date",value:m.date});
  const orderSel = el("select");
  [["","先攻/後攻 未記入"],["first","先攻"],["second","後攻"]].forEach(([v,t])=> orderSel.appendChild(el("option",{value:v},t)));
  orderSel.value=m.order||"";
  const formatIn = el("input",{type:"text",placeholder:"例: ランクマッチ / フリー",value:m.format||""});

  // 相手ポケモン（datalist 補完）
  const oppWrap = el("div",{class:"opp-mons"});
  function addOpp(val=""){
    const row = el("div",{class:"opp-row"});
    const inp = el("input",{type:"text",list:"dl-champ",placeholder:"相手のポケモン名",value:val});
    const x = el("button",{class:"mini-x",onclick:()=>row.remove()},"✕");
    row.append(inp,x); oppWrap.appendChild(row); return inp;
  }
  (m.opp&&m.opp.length?m.opp:[""]).forEach(addOpp);

  const memoIn = el("textarea",{placeholder:"気づき・立ち回り・反省など"}); memoIn.value=m.memo||"";

  box.append(
    field("勝敗", seg),
    fieldRow([["日付",dateIn],["先攻/後攻",orderSel]]),
    field("使用パーティ", partySel),
    field("ルール/形式", formatIn),
    field("相手パーティ（わかる範囲で）", oppWrap),
    el("button",{class:"ghost",style:"width:100%;margin-top:-4px",onclick:()=>addOpp()},"＋ 相手ポケモンを追加"),
    field("メモ・反省", memoIn),
  );

  const actions = el("div",{class:"form-actions"},[
    el("button",{class:"ghost",onclick:closeModal},"キャンセル"),
    el("button",{class:"primary",onclick:()=>{
      m.date=dateIn.value||todayISO();
      m.partyId=partySel.value;
      m.order=orderSel.value;
      m.format=formatIn.value.trim();
      m.memo=memoIn.value.trim();
      m.opp=[...oppWrap.querySelectorAll("input")].map(i=>i.value.trim()).filter(Boolean);
      if(!existing){ m._t=Date.now(); state.matches.push(m); }
      else { const i=state.matches.findIndex(x=>x.id===m.id); state.matches[i]={...state.matches[i],...m}; }
      save(); closeModal(); renderMatches();
    }},"保存"),
  ]);
  box.appendChild(actions);
  openModal(existing?"記録を編集":"対戦を記録", box);
}

/* ============ パーティ ============ */
function renderParties(){
  const list=$("#partyList"); list.innerHTML="";
  if(!state.parties.length){ list.appendChild(el("div",{class:"empty"},"パーティがありません。「＋ 新規パーティ」で登録しましょう。")); return; }
  state.parties.forEach(p=>{
    const card=el("div",{class:"card"});
    const mons = (p.slots||[]).filter(s=>s&&s.name).map(s=>{
      const t=typesOf(s.name);
      const evTxt=(s.evs&&s.evs.some(Boolean))?evSpreadLabel(s.evs):"";
      return `<div class="mon">
        <div class="mon-h">${pokeImgHTML(s.name,"width:34px;height:34px")}<span class="mn">${esc(s.name)}</span></div>
        <div>${typePillsHTML(t)}</div>
        <div class="mi">${s.item?`${itemImgHTML(s.item,"width:16px;height:16px;vertical-align:-3px")} ${esc(s.item)}`:'<span class="hint">持ち物?</span>'}</div>
        <div class="mi">${s.tera?`テラ ${esc(s.tera)}`:""}${s.nature?` ・ ${esc(natLabel(s.nature))}`:""}</div>
        ${evTxt?`<div class="mi ev">${esc(evTxt)}</div>`:""}</div>`;
    }).join("");
    const used = state.matches.filter(mm=>mm.partyId===p.id);
    const w = used.filter(mm=>mm.result==="win").length;
    card.innerHTML =
      `<div class="party-head"><span class="party-name">${esc(p.name)}</span>
        <span class="match-date">${used.length?`${w}勝${used.length-w}敗`:"未使用"}</span></div>
       <div class="mons">${mons||'<span class="hint">ポケモン未登録</span>'}</div>`;
    card.appendChild(el("div",{class:"row-actions"},[
      el("button",{class:"ghost",onclick:()=>partyEditor(p)},"編集"),
      el("button",{class:"danger",onclick:()=>{ if(confirm("このパーティを削除しますか？")){ state.parties=state.parties.filter(x=>x.id!==p.id); save(); renderParties(); } }},"削除"),
    ]));
    list.appendChild(card);
  });
}

function partyEditor(existing){
  const p = existing ? JSON.parse(JSON.stringify(existing)) : {id:uid(), name:"", slots:[]};
  while(p.slots.length<6) p.slots.push({name:"",item:"",tera:"",nature:"",ability:"",moves:["","","",""]});
  const box=el("div");
  const nameIn=el("input",{type:"text",placeholder:"パーティ名（例: 雨バトン）",value:p.name||""});
  box.appendChild(field("パーティ名", nameIn));

  p.slots.forEach((s,i)=>{
    const slot=el("div",{class:"slot"});
    const head=el("div",{class:"slot-head"},[ el("span",{class:"idx"},String(i+1)) ]);
    const pokeThumb=el("span",{class:"slot-thumb",html:pokeImgHTML(s.name,"width:30px;height:30px")});
    const typeSpan=el("span",{html:typePillsHTML(typesOf(s.name))});
    head.append(pokeThumb, typeSpan);
    slot.appendChild(head);

    // ポケモン選択（画像ピッカー）
    let curName = s.name||"";
    const pokeBtn=el("button",{type:"button",class:"poke-select"});
    function renderPokeBtn(){
      pokeBtn.innerHTML = curName
        ? `${pokeImgHTML(curName,"width:40px;height:40px")}<span class="psn">${esc(curName)}</span><span class="pst">${typePillsHTML(typesOf(curName))}</span><span class="pch">変更 ▸</span>`
        : `<span class="ph">＋ ポケモンを選ぶ（画像・タイプ検索）</span>`;
    }
    pokeBtn.addEventListener("click",()=>openPokePicker(curName, name=>{ curName=name; s.ability=""; renderPokeBtn(); refillByName(); }));
    // 持ち物（選択式ピッカー：採用率順・公式イラスト）
    let curItem=s.item||"";
    const itemBtn=el("button",{type:"button",class:"poke-select item-select"});
    function renderItemBtn(){ itemBtn.innerHTML = curItem
      ? `${itemImgHTML(curItem,"width:30px;height:30px")||'<span class="idot"></span>'}<span class="psn">${esc(curItem)}</span><span class="pch">変更 ▸</span>`
      : `<span class="ph">＋ 持ち物を選ぶ（採用率順・画像）</span>`; }
    itemBtn.addEventListener("click",()=>{ if(!curName){ alert("先にポケモンを選択してください。"); return; } openItemPicker(curName, curItem, it=>{ curItem=it; renderItemBtn(); }); });
    const teraSel=el("select"); teraSel.appendChild(el("option",{value:""},"テラス未定"));
    TYPES.forEach(t=>teraSel.appendChild(el("option",{value:t},t))); teraSel.value=s.tera||"";
    const abilitySel=el("select");
    // 性格（上昇↑/下降↓を明記）
    const natSel=el("select"); natSel.appendChild(el("option",{value:""},"性格 未設定"));
    NATURES.forEach(n=> natSel.appendChild(el("option",{value:n[0]}, natLabel(n[0]))));
    natSel.value=s.nature||"";
    // 技（選択式ピッカー：採用率の高い順・タイプ色/分類/威力/採用率を表示）
    let curMoves=(s.moves&&s.moves.length)?s.moves.slice(0,4):[]; while(curMoves.length<4) curMoves.push("");
    const moveBtns=[0,1,2,3].map(j=>{
      const b=el("button",{type:"button",class:"move-select"});
      b.addEventListener("click",()=>{ if(!curName){ alert("先にポケモンを選択してください。"); return; } openMovePicker(curName, curMoves[j], mv=>{ curMoves[j]=mv; renderMvBtn(b,j); }); });
      return b;
    });
    function renderMvBtn(b,j){ const mv=curMoves[j];
      if(mv){ const info=moveByJp[mv], t=info?info[2]:null;
        b.innerHTML=`${moveCatBadge(mv)}<span class="mv-n">${esc(mv)}</span>${info&&info[1]?`<span class="mv-p">威${info[1]}</span>`:""}`;
        b.style.borderColor=t?TYPE_COLOR[t]:""; b.classList.add("filled");
      } else { b.innerHTML=`<span class="ph">＋ 技${j+1}</span>`; b.style.borderColor=""; b.classList.remove("filled"); } }

    // 努力値（スライダー + 使用率プリセット）
    const ev=(s.evs&&s.evs.length===6)?s.evs.slice():[0,0,0,0,0,0];
    const presetWrap=el("div",{class:"ev-presets"});
    const evGrid=el("div",{class:"ev-grid"});
    const evTotal=el("span",{class:"ev-total"});
    const evInputs=EV_KEYS.map((L,idx)=>{
      const cell=el("div",{class:"ev-cell"});
      const lab=el("label",{});
      const inp=el("input",{type:"number",inputmode:"numeric",min:"0",max:"32",value:String(ev[idx]||0)});
      inp.addEventListener("input",()=>{ let v=parseInt(inp.value,10); if(v>32){ inp.value=32; } if(v<0){ inp.value=0; } recalcEv(); });
      cell.append(lab,inp); cell._lab=lab; cell._idx=idx; evGrid.appendChild(cell); return inp;
    });
    function recalcEv(){ const sum=evInputs.reduce((p,x)=>p+(parseInt(x.value,10)||0),0); evTotal.textContent=`合計 ${sum} / 66 SP`; evTotal.classList.toggle("over",sum>66); }
    function setEV(arr){ evInputs.forEach((inp,k)=>{ inp.value=arr[k]||0; }); recalcEv(); }
    function applyNatArrows(){ const {up,dn}=natUpDnIdx(natSel.value);
      [...evGrid.children].forEach(cell=>{ const k=cell._idx, isUp=up&&k===up, isDn=dn&&k===dn;
        cell.classList.toggle("up",!!isUp); cell.classList.toggle("dn",!!isDn);
        cell._lab.innerHTML=EV_KEYS[k]+(isUp?'<span class="ar">▲</span>':isDn?'<span class="ar">▼</span>':""); }); }
    natSel.addEventListener("change",applyNatArrows);
    function renderPresets(){ presetWrap.innerHTML="";
      const u=usageByChamp[curName], evs=(u&&u.evs)?u.evs.slice(0,4):[];
      if(!evs.length){ presetWrap.appendChild(el("span",{class:"hint"},"使用率の努力値プリセットなし（スライダーで調整）")); return; }
      presetWrap.appendChild(el("span",{class:"hint"},"使用率で多い振り方（タップで適用）"));
      evs.forEach(a=>{ const chip=el("button",{type:"button",class:"ev-chip"},`${evSpreadLabel(a[0])}  ${a[1]}%`); chip.addEventListener("click",()=>setEV(a[0])); presetWrap.appendChild(chip); });
    }

    function refillByName(){
      const nm=curName;
      typeSpan.innerHTML=typePillsHTML(typesOf(nm));
      pokeThumb.innerHTML=pokeImgHTML(nm,"width:30px;height:30px");
      const abs=abilitiesOf(nm);
      abilitySel.innerHTML=""; abilitySel.appendChild(el("option",{value:""},"特性"));
      abs.forEach(a=>abilitySel.appendChild(el("option",{value:a},a)));
      if(s.ability && !abs.includes(s.ability)) abilitySel.appendChild(el("option",{value:s.ability},s.ability));
      abilitySel.value = s.ability || topAbility(nm);   // 採用率1位の特性を自動設定
      renderPresets();
      moveBtns.forEach((b,j)=>renderMvBtn(b,j));
    }
    renderPokeBtn(); renderItemBtn(); refillByName(); recalcEv(); applyNatArrows();

    slot.append(
      field("ポケモン", pokeBtn),
      field("持ち物", itemBtn),
      fieldRow([["テラスタイプ",teraSel],["特性",abilitySel]]),
      field("性格", natSel),
      field("努力値（32振り / 合計66まで）", el("div",{},[presetWrap,evGrid,evTotal])),
      field("技（採用率の高い順・タップで選択）", el("div",{class:"moves-grid"}, moveBtns))
    );
    slot._collect = ()=>({ name:curName.trim(), item:curItem.trim(), tera:teraSel.value,
      nature:natSel.value, ability:abilitySel.value, moves:curMoves.filter(Boolean),
      evs:evInputs.map(x=>parseInt(x.value,10)||0) });
    box.appendChild(slot);
  });

  const slotNodes=[...box.querySelectorAll(".slot")];
  box.appendChild(el("div",{class:"form-actions"},[
    el("button",{class:"ghost",onclick:closeModal},"キャンセル"),
    el("button",{class:"primary",onclick:()=>{
      p.name=nameIn.value.trim()||"名称未設定";
      p.slots=slotNodes.map(n=>n._collect()).filter(s=>s.name || s.moves.some(Boolean) || (s.evs&&s.evs.some(Boolean)));
      if(!existing) state.parties.push(p);
      else { const idx=state.parties.findIndex(x=>x.id===p.id); state.parties[idx]=p; }
      save(); closeModal(); renderParties();
    }},"保存"),
  ]));
  openModal(existing?"パーティを編集":"新規パーティ", box);
}

/* ============ ポケモン画像ピッカー（名前検索 + タイプ絞り込み） ============ */
function zen2han(s){ return (s||"").replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)); }
function openPokePicker(current, onSelect){
  const old=$("#pokePicker"); if(old) old.remove();
  const ov=el("div",{class:"picker-backdrop",id:"pokePicker"});
  const panel=el("div",{class:"picker"});
  const closeB=el("button",{class:"icon-btn",onclick:()=>ov.remove()},"✕");
  const headRow=el("div",{class:"picker-head"},[ el("h3",{},"ポケモンを選ぶ"), closeB ]);
  const search=el("input",{class:"picker-search",type:"search",placeholder:"名前で検索（例: ガブ / garchomp）"});
  const moveIn=el("input",{class:"picker-search",type:"text",list:"dl-move",placeholder:"覚える技で絞り込み（例: まもる）"});
  const typeBar=el("div",{class:"picker-types"});
  const sortRow=el("div",{class:"picker-sort"});
  const sortSel=el("select");
  [["dex","図鑑順"],["total","種族値合計"],["0","HP"],["1","こうげきA"],["2","ぼうぎょB"],["3","とくこうC"],["4","とくぼうD"],["5","すばやさS"]]
    .forEach(([v,t])=>sortSel.appendChild(el("option",{value:v},t)));
  sortRow.append(el("span",{},"並び替え"),sortSel);
  const count=el("div",{class:"picker-count"});
  const grid=el("div",{class:"picker-grid"});

  const active=new Set();
  TYPES.forEach(t=>{
    const b=el("button",{class:"tfilter",type:"button",style:`--c:${TYPE_COLOR[t]}`}, t);
    b.addEventListener("click",()=>{ if(active.has(t)){active.delete(t);b.classList.remove("on");} else {active.add(t);b.classList.add("on");} apply(); });
    typeBar.appendChild(b);
  });

  // 全ポケモン カードを生成し、絞り込みは表示/非表示・並び替えは再配置で
  const entries=CHAMP.slice().sort((a,b)=>(a[5]||9999)-(b[5]||9999));
  const cards=entries.map(e=>{
    const name=e[0], types=e[3]||[], st=e[2]||[], tot=st.reduce((a,b)=>a+b,0);
    const card=el("button",{class:"pk-card",type:"button"});
    const adopt=adoptionLabel(name);
    card.innerHTML=`${pokeImgHTML(name,"width:54px;height:54px")}<span class="pk-n">${esc(name)}</span><span class="pk-t">${typePillsHTML(types)}</span><span class="pk-bst">種族値${tot}</span>${adopt?`<span class="pk-use">${adopt}</span>`:""}`;
    card.addEventListener("click",()=>{ onSelect(name); ov.remove(); });
    card._name=zen2han(name); card._en=(e[1]||"").toLowerCase(); card._types=types; card._st=st; card._tot=tot; card._moves=movesOf(name);
    if(current===name) card.classList.add("sel");
    grid.appendChild(card); return card;
  });
  function resort(){
    const key=sortSel.value; if(key==="dex") return; const idx=key==="total"?-1:+key;
    cards.slice().sort((x,y)=>(idx<0?y._tot-x._tot:y._st[idx]-x._st[idx])).forEach(c=>grid.appendChild(c));
  }
  function apply(){
    const raw=search.value.trim(), q=zen2han(raw), qe=raw.toLowerCase(), mv=moveIn.value.trim();
    let n=0;
    cards.forEach(c=>{
      const okName=!raw || c._name.indexOf(q)>=0 || (qe && c._en.indexOf(qe)>=0);
      const okType=!active.size || [...active].every(t=>c._types.includes(t));
      const okMove=!mv || c._moves.some(m=>m.indexOf(mv)>=0);
      const show=okName&&okType&&okMove; c.style.display=show?"":"none"; if(show)n++;
    });
    count.textContent=`${n} 体`;
  }
  search.addEventListener("input",apply);
  moveIn.addEventListener("input",apply);
  sortSel.addEventListener("change",resort);
  ov.addEventListener("click",e=>{ if(e.target===ov) ov.remove(); });
  panel.append(headRow,search,moveIn,typeBar,sortRow,count,grid);
  ov.appendChild(panel);
  document.body.appendChild(ov);
  apply();
}

/* ポケモンごとの技を採用率順に選ぶピッカー（タイプ色・分類・威力・採用率を表示） */
function openMovePicker(pokeName, current, onSelect){
  const old=$("#movePicker"); if(old) old.remove();
  const ov=el("div",{class:"picker-backdrop",id:"movePicker"});
  const panel=el("div",{class:"picker"});
  const closeB=el("button",{class:"icon-btn",onclick:()=>ov.remove()},"✕");
  const head=el("div",{class:"picker-head"},[ el("h3",{},`技を選ぶ`), closeB ]);
  const search=el("input",{class:"picker-search",type:"search",placeholder:"技名で検索"});
  const list=el("div",{class:"move-list"});
  const learn=movesOf(pokeName), pct=moveUsagePct(pokeName);
  const sorted=learn.slice().sort((a,b)=>{ const pa=pct[a]||0,pb=pct[b]||0; if(pb!==pa)return pb-pa; const ia=moveByJp[a],ib=moveByJp[b]; return ((ib&&ib[1])||0)-((ia&&ia[1])||0); });
  const cards=[];
  const clear=el("button",{type:"button",class:"move-row clear",onclick:()=>{ onSelect(""); ov.remove(); }},"― 技を外す");
  list.appendChild(clear);
  sorted.forEach(mv=>{
    const info=moveByJp[mv], t=info?info[2]:null, p=pct[mv];
    const r=el("button",{type:"button",class:"move-row"+(mv===current?" sel":"")});
    r.innerHTML=`${moveCatBadge(mv)}<span class="mr-t" style="background:${t?TYPE_COLOR[t]:'#777'}">${esc(t||"?")}</span><span class="mr-n">${esc(mv)}</span>${info&&info[1]?`<span class="mr-p">威${info[1]}</span>`:""}${p?`<span class="mr-u">${p}%</span>`:""}`;
    r.addEventListener("click",()=>{ onSelect(mv); ov.remove(); });
    r._name=zen2han(mv); cards.push(r); list.appendChild(r);
  });
  if(!sorted.length) list.appendChild(el("div",{class:"empty"},pokeName?"この技データがありません":"先にポケモンを選択してください"));
  search.addEventListener("input",()=>{ const q=zen2han(search.value.trim()); cards.forEach(c=>{ c.style.display=(!q||c._name.indexOf(q)>=0)?"":"none"; }); });
  ov.addEventListener("click",e=>{ if(e.target===ov) ov.remove(); });
  panel.append(head,search,list); ov.appendChild(panel); document.body.appendChild(ov);
}

/* 持ち物ピッカー：そのポケモンの採用率が高い順・公式イラスト付き（ポケモン選択と同じ方式） */
function openItemPicker(pokeName, current, onSelect){
  const old=$("#itemPicker"); if(old) old.remove();
  const ov=el("div",{class:"picker-backdrop",id:"itemPicker"});
  const panel=el("div",{class:"picker"});
  const closeB=el("button",{class:"icon-btn",onclick:()=>ov.remove()},"✕");
  const head=el("div",{class:"picker-head"},[ el("h3",{},"持ち物を選ぶ"), closeB ]);
  const search=el("input",{class:"picker-search",type:"search",placeholder:"持ち物名で検索（全アイテム）"});
  const list=el("div",{class:"move-list"});
  const u=usageByChamp[pokeName], usage=(u&&u.items)?u.items:[];
  const pctMap={}; usage.forEach(a=>{ pctMap[a[0]]=a[1]; });
  const used=usage.map(a=>a[0]);
  const rest=ALL_ITEM_NAMES.filter(n=>!(n in pctMap));
  const ordered=used.concat(rest);
  const cards=[];
  list.appendChild(el("button",{type:"button",class:"move-row clear",onclick:()=>{ onSelect(""); ov.remove(); }},"― 持ち物なし"));
  if(used.length) list.appendChild(el("div",{class:"ml-head"},`このポケモンの採用率順（${esc(pokeName)}）`));
  let addedRestHead=false;
  ordered.forEach(name=>{
    const p=pctMap[name];
    if(!p && !addedRestHead){ list.appendChild(el("div",{class:"ml-head"},"その他すべての持ち物")); addedRestHead=true; }
    const r=el("button",{type:"button",class:"move-row"+(name===current?" sel":"")});
    r.innerHTML=`${itemImgHTML(name,"width:26px;height:26px")||'<span class="idot"></span>'}<span class="mr-n">${esc(name)}</span>${p?`<span class="mr-u">${p}%</span>`:""}`;
    r.addEventListener("click",()=>{ onSelect(name); ov.remove(); });
    r._name=zen2han(name); cards.push(r); list.appendChild(r);
  });
  search.addEventListener("input",()=>{ const q=zen2han(search.value.trim());
    cards.forEach(c=>{ c.style.display=(!q||c._name.indexOf(q)>=0)?"":"none"; });
    list.querySelectorAll(".ml-head").forEach(h=>{ h.style.display=q?"none":""; });
  });
  ov.addEventListener("click",e=>{ if(e.target===ov) ov.remove(); });
  panel.append(head,search,list); ov.appendChild(panel); document.body.appendChild(ov);
}

/* ============ 統計 ============ */
function renderStats(){
  const b=$("#statsBody"); b.innerHTML="";
  const ms=[...state.matches].sort((a,b)=>(a.date||"").localeCompare(b.date||"")||(a._t||0)-(b._t||0));
  if(!ms.length){ b.appendChild(el("div",{class:"empty"},"記録がたまると勝率や傾向が表示されます。")); return; }
  const w=ms.filter(m=>m.result==="win").length, l=ms.length-w, wr=Math.round(w/ms.length*100);

  // 総合
  const overall=el("div",{class:"statblock"});
  overall.innerHTML=`<h3>総合成績</h3>
    <div class="bigwr"><span class="pct">${wr}<small style="font-size:20px">%</small></span>
      <span class="wl">${ms.length}戦 ${w}勝 ${l}敗</span></div>
    <div class="bar"><span style="width:${wr}%"></span></div>`;
  b.appendChild(overall);

  // 直近
  const recent=ms.slice(-12);
  let streak=0, sres=ms[ms.length-1].result;
  for(let i=ms.length-1;i>=0;i--){ if(ms[i].result===sres) streak++; else break; }
  const rec=el("div",{class:"statblock"});
  rec.innerHTML=`<h3>直近の流れ</h3>
    <div class="recent">${recent.map(m=>`<span class="dot ${m.result==='win'?'w':'l'}">${m.result==='win'?'勝':'負'}</span>`).join("")}</div>
    <div class="streak">現在 ${streak}${sres==='win'?'連勝':'連敗'}中</div>`;
  b.appendChild(rec);

  // 先攻/後攻
  const fst=ms.filter(m=>m.order==="first"), snd=ms.filter(m=>m.order==="second");
  if(fst.length||snd.length){
    const fw=fst.filter(m=>m.result==="win").length, sw=snd.filter(m=>m.result==="win").length;
    const ord=el("div",{class:"statblock"});
    ord.innerHTML=`<h3>先攻 / 後攻</h3>`+
      rowBar("先攻", fw, fst.length)+rowBar("後攻", sw, snd.length);
    b.appendChild(ord);
  }

  // パーティ別
  const pb=el("div",{class:"statblock"}); pb.innerHTML=`<h3>パーティ別 勝率</h3>`;
  const groups=state.parties.map(p=>{ const u=ms.filter(m=>m.partyId===p.id); return {name:p.name,u}; })
    .filter(g=>g.u.length).sort((a,b)=>b.u.length-a.u.length);
  const noParty=ms.filter(m=>!m.partyId);
  if(noParty.length) groups.push({name:"（パーティ未選択）",u:noParty});
  if(!groups.length) pb.innerHTML+=`<div class="hint">パーティを選んで記録すると、ここに勝率が出ます。</div>`;
  groups.forEach(g=>{ const gw=g.u.filter(m=>m.result==="win").length; pb.insertAdjacentHTML("beforeend", rowBar(g.name,gw,g.u.length)); });
  b.appendChild(pb);
}
function rowBar(label, win, total){
  const wr= total?Math.round(win/total*100):0;
  return `<div class="prow"><span class="pn">${esc(label)}</span>
    <span class="bar pbar"><span style="width:${wr}%"></span></span>
    <span class="pv">${wr}% (${win}/${total})</span></div>`;
}

/* ============ 傾向と対策 ============ */
let metaSub = "meta";
function renderMeta(){
  const b=$("#metaBody"); b.innerHTML="";
  const sub=el("div",{class:"subtabs"});
  if(metaSub!=="meta" && metaSub!=="analyze") metaSub="meta";   // 有料AIタブは廃止（無料のみ）
  [["meta","メタ環境"],["analyze","自動分析"]].forEach(([k,t])=>{
    sub.appendChild(el("button",{class:metaSub===k?"active":"",onclick:()=>{metaSub=k;renderMeta();}},t));
  });
  b.appendChild(sub);
  const body=el("div"); b.appendChild(body);
  if(metaSub==="analyze") renderAnalyze(body);
  else renderMetaEnv(body);
}

function renderMetaEnv(body){
  if(!USAGE_LIST.length){ body.appendChild(el("div",{class:"empty"},"使用率データ(usage.js)が読み込めませんでした。")); return; }
  body.appendChild(el("div",{class:"callout",html:
    `<b>環境トップ ${USAGE_LIST.length}体</b>（出典: GameWith 使用率 / 自動更新）。相手に出やすい順。タップで技・持ち物・特性・性格・努力値を<b>使用率の高い順に全件表示</b>。`}));
  USAGE_LIST.forEach(u=>{
    const t=typesOf(u.name);
    const wk=t.length?weaknesses(t).weak.map(x=>x[0]).slice(0,6):[];
    const adopt=topPctOfRank(u.erank!=null?u.erank:u.rank);
    const card=el("div",{class:"meta-card"});
    const head=el("div",{class:"meta-head"});
    const rnk=(u.erank!=null?u.erank:u.rank)||"-";
    head.innerHTML=
      `<span class="rk">${rnk}位${u.isForm?'<br><span style="font-size:9px" class="hint">姿</span>':""}</span>
       ${pokeImgHTML(u.name,"width:42px;height:42px")}
       <div class="mc-main"><div class="nm">${esc(u.name)} ${typePillsHTML(t)}</div>
         <div class="det">${adopt?`<b style="color:var(--accent2)">採用上位${adopt}%</b> ・ `:""}弱点 ${typePillsHTML(wk)||"<span class=hint>不明</span>"}</div></div>
       <span class="exp">▾</span>`;
    const detail=el("div",{class:"meta-detail hidden"}); let built=false;
    head.addEventListener("click",()=>{
      if(!built){ buildMetaDetail(detail,u); built=true; }
      const hidden=detail.classList.toggle("hidden");
      head.querySelector(".exp").textContent=hidden?"▾":"▴";
    });
    card.append(head,detail);
    body.appendChild(card);
  });
}
function buildMetaDetail(node,u){
  const sortD=a=>[...(a||[])].sort((x,y)=>(y[1]||0)-(x[1]||0));
  const catLetter=c=> c==="変化"?"変":c==="物理"?"物":"特";
  const moves=sortD(u.moves).map(m=>{
    const tp=moveTypeJp(m[0]); const badge=tp?`<span class="mcat" style="background:${TYPE_COLOR[tp]||'#888'}">${catLetter(moveCatJp(m[0]))}</span>`:"";
    return `<div class="urow">${badge}<span class="un">${esc(m[0])}</span><b>${m[1]}%</b></div>`;
  }).join("");
  const items=sortD(u.items).map(it=>`<div class="urow">${itemImgHTML(it[0],"width:22px;height:22px")||'<span class="idot"></span>'}<span class="un">${esc(it[0])}</span><b>${it[1]}%</b></div>`).join("")||'<div class="hint">1%以上なし</div>';
  const abil=sortD(u.abilities).map(a=>`<div class="urow"><span class="un">${esc(a[0])}</span><b>${a[1]}%</b></div>`).join("");
  const nats=sortD(u.natures).map(n=>`<div class="urow"><span class="un">${esc(n[0])}${natArrowHTML(n[0])}</span><b>${n[1]}%</b></div>`).join("");
  const evs=sortD(u.evs).map(e=>`<div class="urow"><span class="un ev">${esc(evSpreadLabel(e[0]))}</span><b>${e[1]}%</b></div>`).join("");
  const sec=(title,inner)=>`<div class="md-sec"><h4>${title}</h4>${inner}</div>`;
  node.innerHTML=
    sec("技（使用率順・全件）",moves)+
    sec("持ち物",items)+
    sec("特性",abil)+
    sec("性格",nats)+
    sec("努力値（32振り / SP）",evs);
}

/* よく負ける相手 & 環境トップへの対策候補（ルールベース） */
let analyzePartyIdx=0;
function openChatGPTWith(text){
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(()=>showToast("相談文をコピー！ChatGPTに貼り付けてね")).catch(()=>{});
  }
  window.open("https://chatgpt.com/","_blank");
}
function renderAnalyze(body){
  const ms=state.matches;

  // ChatGPTで相談（無料・コピペ。APIキー不要）
  const gpt=el("div",{class:"callout"});
  gpt.innerHTML=`<b>🤖 ChatGPTで相談（無料・コピペ）</b><div class="det" style="margin-top:4px;line-height:1.7">戦績・パーティ・環境をまとめた相談文を作ります。コピーして無料のChatGPTに貼り付ければ、本格的なアドバイスがもらえます（アプリ側はAPIキー不要）。</div>`;
  const bwrap=el("div",{style:"display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"});
  bwrap.append(
    el("button",{class:"primary",onclick:()=>openChatGPTWith(buildPrompt())},"📋 傾向と対策の相談文"),
    el("button",{class:"ghost",onclick:()=>openChatGPTWith(buildTeamPrompt(""))},"📋 構築提案の相談文"),
  );
  gpt.appendChild(bwrap);
  body.appendChild(gpt);

  // 0) 総合傾向（戦績ベース）
  if(ms.length){
    const w=ms.filter(m=>m.result==="win").length, l=ms.length-w, wr=Math.round(w/ms.length*100);
    const sorted=[...ms].sort((a,b)=>(a.date||"").localeCompare(b.date||"")||(a._t||0)-(b._t||0));
    let streak=0, sres=sorted[sorted.length-1].result; for(let i=sorted.length-1;i>=0;i--){ if(sorted[i].result===sres)streak++; else break; }
    const fst=ms.filter(m=>m.order==="first"), snd=ms.filter(m=>m.order==="second");
    const fw=fst.filter(m=>m.result==="win").length, sw=snd.filter(m=>m.result==="win").length;
    const pg=state.parties.map(p=>{ const u=ms.filter(m=>m.partyId===p.id); return {name:p.name,n:u.length,w:u.filter(m=>m.result==="win").length}; }).filter(g=>g.n>=2);
    const tips=[];
    tips.push(`${ms.length}戦 ${w}勝${l}敗（勝率<b>${wr}%</b>）／ 現在${streak}${sres==="win"?"連勝":"連敗"}中`);
    if(fst.length&&snd.length){ const fwr=Math.round(fw/fst.length*100), swr=Math.round(sw/snd.length*100); tips.push(`先攻${fwr}% ・ 後攻${swr}% → <b>${fwr>=swr?"先攻":"後攻"}</b>の方が勝てている`); }
    if(pg.length){ pg.sort((a,b)=>(b.w/b.n)-(a.w/a.n)); const best=pg[0], worst=pg[pg.length-1];
      tips.push(`好調：<b>${esc(best.name)}</b>（${best.w}/${best.n}）`+(pg.length>1&&worst!==best?` ／ 不調：${esc(worst.name)}（${worst.w}/${worst.n}）`:"")); }
    if(wr<45) tips.push("勝率が伸び悩み気味。下の『環境トップへの対策』で“有効打なし”の相手を重点的に補強を。");
    body.appendChild(el("div",{class:"callout",html:`<b>総合傾向</b><div class="det" style="margin-top:6px;line-height:1.9">・${tips.join("<br>・")}</div>`}));
  }

  // 1) 自分が負けた相手ポケモンの集計
  const oppStat={}; // name -> {w,l}
  ms.forEach(m=>{ (m.opp||[]).forEach(n=>{ if(!n) return; (oppStat[n]=oppStat[n]||{w:0,l:0})[m.result==="win"?"w":"l"]++; }); });
  const trouble=Object.entries(oppStat).map(([n,s])=>({name:n,...s,total:s.w+s.l}))
    .filter(x=>x.l>0).sort((a,b)=> b.l-a.l || (b.l/b.total)-(a.l/a.total)).slice(0,6);

  if(trouble.length){
    body.appendChild(el("div",{class:"callout",html:`<b>あなたが苦手な相手</b>（負け越し・遭遇の多い順）と、刺さるタイプ`}));
    trouble.forEach(x=>{
      const t=typesOf(x.name);
      const counters=t.length?weaknesses(t).weak.map(w=>w[0]).slice(0,4):[];
      const egs=counterMons(t).slice(0,4).map(n=>esc(n)).join("、");
      const row=el("div",{class:"meta-row"});
      row.innerHTML=`<div style="flex:1"><div class="nm">${esc(x.name)} ${typePillsHTML(t)}</div>
        <div class="det">対戦成績 ${x.w}勝${x.l}敗 ／ 有効: ${typePillsHTML(counters)||"不明"}</div>
        ${egs?`<div class="det">対策候補: ${egs}</div>`:""}</div>`;
      body.appendChild(row);
    });
  } else {
    body.appendChild(el("div",{class:"callout",html:"相手ポケモンを記録すると、苦手な相手と対策が自動で出ます。まずは「相手パーティ」を数戦ぶん入力してみてください。"}));
  }

  // 1.5) パーティ診断（チームの弱点タイプ・有効打の穴）
  const parties=state.parties.filter(p=>(p.slots||[]).some(s=>s.name));
  if(parties.length){
    if(analyzePartyIdx>=parties.length) analyzePartyIdx=0;
    const head=el("div",{class:"callout"});
    head.innerHTML=`<b>パーティ診断</b>`;
    const sel=el("select",{style:"margin-top:8px"});
    parties.forEach((p,i)=> sel.appendChild(el("option",{value:i},p.name)));
    sel.value=analyzePartyIdx;
    sel.addEventListener("change",()=>{ analyzePartyIdx=+sel.value; renderMeta(); });
    head.appendChild(sel);
    body.appendChild(head);

    const p=parties[analyzePartyIdx];
    const mons=(p.slots||[]).filter(s=>s.name);
    // チームが弱いタイプ（その攻撃タイプで2倍以上取られる味方の数）
    const weakCnt={}; TYPES.forEach(A=>{ let c=0; mons.forEach(s=>{ if(effMulti(A,typesOf(s.name))>=2)c++; }); if(c>=2)weakCnt[A]=c; });
    const weakList=Object.entries(weakCnt).sort((a,b)=>b[1]-a[1]);
    // 攻撃範囲
    const atk=partyAttackTypes(p);
    // 環境トップで有効打が無い相手
    const noHit=USAGE_LIST.slice(0,20).filter(u=>{ const t=typesOf(u.name); if(!t.length) return false; return ![...atk].some(a=>effMulti(a,t)>1); }).slice(0,8);

    const diag=el("div");
    diag.innerHTML=
      `<div class="meta-row"><div style="flex:1"><div class="det">⚠ チームの共通弱点（2体以上が弱点を突かれるタイプ）</div>
         <div>${weakList.length?weakList.map(([t,c])=>`<span class="tp" style="background:${TYPE_COLOR[t]}">${t}×${c}体</span>`).join(" "):'<span class="det">目立った共通弱点なし 👍</span>'}</div></div></div>
       <div class="meta-row"><div style="flex:1"><div class="det">🗡 攻撃範囲（刺せるタイプ）</div><div>${typePillsHTML([...atk])||'<span class="det">技未登録</span>'}</div></div></div>
       <div class="meta-row"><div style="flex:1"><div class="det">🧩 環境トップで“有効打が無い”相手（要対策）</div>
         <div class="det">${noHit.length?noHit.map(u=>esc(u.name)).join("、"):"主要な相手には概ね有効打あり 👍"}</div></div></div>`;
    body.appendChild(diag);
    body.appendChild(el("div",{class:"hint"},"※タイプ相性のみの簡易診断（威力・特性・テラス・耐久は未考慮）。テラスで弱点は変えられます。"));
  }

  // 2) 環境トップへの対策（使用率上位8体）
  if(USAGE_LIST.length){
    body.appendChild(el("div",{class:"callout",html:`<b>環境トップへの対策</b>（使用率上位・あなたの手持ちで刺さるタイプ）`}));
    const myTypes=myPartyAttackTypes();
    USAGE_LIST.slice(0,8).forEach(u=>{
      const t=typesOf(u.name); if(!t.length) return;
      const wk=weaknesses(t).weak.map(w=>w[0]);
      const have=wk.filter(x=>myTypes.has(x));
      const row=el("div",{class:"meta-row"});
      row.innerHTML=`<span class="rk">${u.rank||"-"}</span>
        <div style="flex:1"><div class="nm">${esc(u.name)} ${typePillsHTML(t)}</div>
        <div class="det">弱点: ${typePillsHTML(wk.slice(0,5))}</div>
        <div class="det">${have.length?`✅ あなたの技で刺さる: ${typePillsHTML(have)}`:'<span style="color:var(--lose)">⚠ 手持ちに有効打が乏しい</span>'}</div></div>`;
      body.appendChild(row);
    });
    body.appendChild(el("div",{class:"hint"},"※「刺さる」は登録パーティの技タイプと弱点の一致で判定（簡易）。実際は威力・特性・テラスで変動します。"));
  }
}
// 自分の全パーティの攻撃タイプ集合（スキン特性でノーマル技のタイプを変換）
function myPartyAttackTypes(){
  const set=new Set();
  state.parties.forEach(p=>(p.slots||[]).forEach(s=>{
    if(s.tera) set.add(s.tera);
    typesOf(s.name).forEach(t=>set.add(t)); // STAB 近似
    (s.moves||[]).forEach(mv=>{
      let mt=moveTypeJp(mv); if(!mt || moveCatJp(mv)==="変化") return;
      if(mt==="ノーマル" && SKIN[s.ability]) mt=SKIN[s.ability]; // スカイスキン等
      set.add(mt);
    });
  }));
  return set;
}
// 1パーティの攻撃タイプ集合（STAB近似＋技＋テラス、スキン特性でノーマル変換）
function partyAttackTypes(p){
  const set=new Set();
  (p.slots||[]).forEach(s=>{ if(!s.name) return;
    if(s.tera) set.add(s.tera);
    typesOf(s.name).forEach(t=>set.add(t));
    (s.moves||[]).forEach(mv=>{ let mt=moveTypeJp(mv); if(!mt||moveCatJp(mv)==="変化")return; if(mt==="ノーマル"&&SKIN[s.ability])mt=SKIN[s.ability]; set.add(mt); });
  });
  return set;
}
// あるタイプ構成への対策候補ポケモン（環境トップから優先、弱点を突けるタイプのSTAB持ち）
function counterMons(defTypes){
  if(!defTypes.length) return [];
  const wk=new Set(weaknesses(defTypes).weak.map(w=>w[0]));
  const pool = USAGE_LIST.length ? USAGE_LIST.map(u=>u.name) : ALL_NAMES;
  return pool.filter(n=>{ const t=typesOf(n); return t.some(x=>wk.has(x)); }).slice(0,20);
}

/* ============ AI レポート (Claude API) ============ */
function renderAI(body){
  const s=state.settings;
  body.appendChild(el("div",{class:"callout",html:
    `<b>Claude でレポート生成</b>：あなたの戦績・パーティ・環境の使用率を要約して、Claude が「傾向と対策」を文章で提案します。APIキーは端末内だけに保存され、送信はあなたの端末から直接 Claude へ行います。`}));

  const keyIn=el("input",{type:"password",placeholder:"sk-ant-...",value:s.apiKey||""});
  const modelSel=el("select");
  [["claude-sonnet-4-6","Sonnet 4.6（標準・安価）"],["claude-opus-4-8","Opus 4.8（高性能）"],["claude-haiku-4-5-20251001","Haiku 4.5（最速・最安）"]]
    .forEach(([v,t])=>modelSel.appendChild(el("option",{value:v},t)));
  modelSel.value=s.model||"claude-sonnet-4-6";
  body.append(field("Anthropic APIキー", keyIn), field("モデル", modelSel));

  const out=el("div",{class:"ai-report hidden"});
  const btn=el("button",{class:"primary",style:"width:100%",onclick:async()=>{
    s.apiKey=keyIn.value.trim(); s.model=modelSel.value; save();
    if(!s.apiKey){ alert("APIキーを入力してください。"); return; }
    if(!state.matches.length){ if(!confirm("まだ戦績がありません。環境の使用率だけで一般的な対策を作成しますか？")) return; }
    btn.disabled=true; out.classList.remove("hidden"); out.innerHTML=`<span class="spinner"></span>Claude が分析中...`;
    try{
      const text=await callClaude(buildPrompt());
      out.textContent=text;
    }catch(e){ out.innerHTML=`<span style="color:var(--lose)">エラー: ${esc(e.message)}</span>`; }
    finally{ btn.disabled=false; }
  }},"傾向と対策を生成");
  body.append(btn, el("div",{class:"hint"},"キーは apiキー入力欄の値をこの端末のlocalStorageに保存します。共有端末では使用後に空欄で保存してください。"), out);
}

function buildPrompt(){
  const ms=state.matches;
  const w=ms.filter(m=>m.result==="win").length, l=ms.length-w;
  const oppStat={}; ms.forEach(m=>(m.opp||[]).forEach(n=>{ if(n){ (oppStat[n]=oppStat[n]||{w:0,l:0})[m.result==="win"?"w":"l"]++; } }));
  const lostTo=Object.entries(oppStat).filter(([,s])=>s.l>0).sort((a,b)=>b[1].l-a[1].l).slice(0,8)
    .map(([n,s])=>`${n}(${s.w}勝${s.l}敗)`).join("、")||"（データなし）";
  const meta=USAGE_LIST.slice(0,20).map(u=>`${u.rank}.${u.name}[${(typesOf(u.name)||[]).join("/")}]`).join("、");
  const parties=state.parties.map(p=>{
    const mons=(p.slots||[]).filter(s=>s.name).map(s=>`${s.name}(${(typesOf(s.name)||[]).join("/")}${s.item?"/@"+s.item:""}${s.tera?"/テラ"+s.tera:""}${s.ability?"/"+s.ability:""}${s.nature?"/"+natLabel(s.nature):""}${(s.evs&&s.evs.some(Boolean))?"/努力値"+evSpreadLabel(s.evs):""})[${(s.moves||[]).filter(Boolean).join(",")}]`).join("、");
    const u=ms.filter(m=>m.partyId===p.id); const uw=u.filter(m=>m.result==="win").length;
    return `■${p.name}（${u.length?`${uw}勝${u.length-uw}敗`:"未使用"}）: ${mons}`;
  }).join("\n")||"（パーティ未登録）";

  return `あなたはポケモンチャンピオンズ(ダブルバトル/レギュレーション Reg M-D)の対戦コーチです。
以下のプレイヤーのデータをもとに、日本語で「傾向と対策」を簡潔かつ実戦的に提案してください。

# 総合成績
${ms.length}戦 ${w}勝 ${l}敗（勝率${ms.length?Math.round(w/ms.length*100):0}%）

# 負けが込んでいる相手ポケモン
${lostTo}

# 現環境の使用率トップ20（相手に出やすい）
${meta}

# プレイヤーの登録パーティ
${parties}

# 出力フォーマット（Markdownの見出しは使わず、各項目を短い箇条書きで）
1) 今のプレイヤーの傾向（勝ち筋・負けパターン）
2) 特に警戒すべき環境ポケモンと、その対処法（具体的な技/立ち回り）
3) 現パーティの穴（苦手なタイプ・構築）と、入れ替え/テラス/技の改善案 2〜3個
4) 次に試すと良いこと 1〜2個
冗長な前置きは不要。合計400〜600字程度。`;
}

async function callClaude(prompt, opts={}){
  const res=await fetch("https://api.anthropic.com/v1/messages",{
    method:"POST",
    headers:{
      "content-type":"application/json",
      "x-api-key":state.settings.apiKey,
      "anthropic-version":"2023-06-01",
      "anthropic-dangerous-direct-browser-access":"true",
    },
    body:JSON.stringify({ model:opts.model||state.settings.model||"claude-sonnet-4-6", max_tokens:opts.max_tokens||1200,
      messages:[{role:"user",content:prompt}] }),
  });
  if(!res.ok){ let d=""; try{ d=JSON.stringify(await res.json()); }catch(e){ d=await res.text(); } throw new Error(`${res.status} ${d}`); }
  const j=await res.json();
  return (j.content||[]).map(c=>c.text||"").join("").trim() || "(空の応答)";
}

/* ============ AI構築提案 ============ */
let _proposedTeam=null;
function renderAIBuild(body){
  const s=state.settings;
  body.appendChild(el("div",{class:"callout",html:
    `<b>高性能AIに構築を提案してもらう</b>：現環境の使用率と使用可能ポケモン(Reg M-D)をもとに、Claude がダブルの6体構築(持ち物/特性/テラス/性格/技/努力値)を提案します。そのまま<b>パーティに保存</b>できます。`}));

  const keyIn=el("input",{type:"password",placeholder:"sk-ant-...",value:s.apiKey||""});
  const modelSel=el("select");
  [["claude-opus-4-8","Opus 4.8（高性能・推奨）"],["claude-sonnet-4-6","Sonnet 4.6（標準）"],["claude-haiku-4-5-20251001","Haiku 4.5（最速）"]]
    .forEach(([v,t])=>modelSel.appendChild(el("option",{value:v},t)));
  modelSel.value=s.model||"claude-opus-4-8";
  const conceptIn=el("input",{type:"text",placeholder:"使いたいポケモン・コンセプト(任意) 例: ガブリアス軸 / 雨 / トリル"});
  body.append(field("Anthropic APIキー", keyIn), field("モデル", modelSel), field("条件・コンセプト（任意）", conceptIn));

  const out=el("div",{class:"build-out"});
  const btn=el("button",{class:"primary",style:"width:100%",onclick:async()=>{
    s.apiKey=keyIn.value.trim(); s.model=modelSel.value; save();
    if(!s.apiKey){ alert("APIキーを入力してください。"); return; }
    btn.disabled=true; out.innerHTML=`<span class="spinner"></span>高性能AIが構築を考案中...（10〜30秒）`;
    try{
      const text=await callClaude(buildTeamPrompt(conceptIn.value.trim()), {model:modelSel.value, max_tokens:3500});
      const obj=extractJSON(text);
      if(!obj||!Array.isArray(obj.team)) throw new Error("AIの応答を解釈できませんでした。もう一度お試しください。");
      _proposedTeam=obj; renderProposedTeam(obj, out);
    }catch(e){ out.innerHTML=`<span style="color:var(--lose)">エラー: ${esc(e.message)}</span>`; }
    finally{ btn.disabled=false; }
  }},"🧠 構築を提案してもらう");
  body.append(btn, el("div",{class:"hint"},"※高性能モデル(Opus)ほど精度が上がりますが料金も上がります。提案はあくまで案です。"), out);
  if(_proposedTeam) renderProposedTeam(_proposedTeam, out);
}

function buildTeamPrompt(concept){
  const meta=USAGE_LIST.slice(0,25).map(u=>`${u.rank}.${u.name}[${(typesOf(u.name)||[]).join("/")}]`).join("、");
  const legal=ALL_NAMES.join("、");
  const ms=state.matches;
  const oppStat={}; ms.forEach(m=>(m.opp||[]).forEach(n=>{ if(n){ (oppStat[n]=oppStat[n]||{w:0,l:0})[m.result==="win"?"w":"l"]++; } }));
  const lostTo=Object.entries(oppStat).filter(([,s])=>s.l>0).sort((a,b)=>b[1].l-a[1].l).slice(0,6).map(([n])=>n).join("、");
  return `あなたはポケモンチャンピオンズ(ダブルバトル / レギュレーション Reg M-D / レベル50 / 努力値はSP制: 1能力最大32・6体合計ではなく各ポケ合計66まで)のトップ構築者です。
強力で一貫性のある6体の構築を1つ提案してください。

# 使用可能ポケモン（この中の日本語名のみ使用。リスト外は禁止）
${legal}

# 現環境の使用率トップ25（相手に多い＝これらに強く）
${meta}
${lostTo?`\n# ユーザーが特に苦手な相手（対策を厚く）\n${lostTo}`:""}
${concept?`\n# ユーザーの希望・コンセプト（最優先で反映）\n${concept}`:""}

# 制約
- ダブルバトル前提（ねこだまし/いかく/追い風/トリル/範囲技などダブルの定石を考慮）
- 各ポケの努力値 ev は [H,A,B,C,D,S] の6数値、各0〜32、合計66以下（SP制）
- name は必ず上の使用可能ポケモンリストの表記を使う
- 技は4つ、持ち物・特性・テラスタイプ・性格も必ず指定

# 出力は次のJSONのみ（前後に文章やコードフェンスを付けない）
{"concept":"構築名と狙いを1〜2文","team":[{"name":"","item":"","ability":"","tera":"","nature":"いじっぱり等","moves":["","","",""],"ev":[0,0,0,0,0,0],"role":"役割を短く"}],"notes":"立ち回り・弱点・対策の補足を3〜5行"}`;
}

function extractJSON(text){
  if(!text) return null;
  let t=text.trim().replace(/^```(json)?/i,"").replace(/```$/,"").trim();
  const i=t.indexOf("{"), j=t.lastIndexOf("}");
  if(i<0||j<0) return null;
  try{ return JSON.parse(t.slice(i,j+1)); }catch(e){ return null; }
}

function renderProposedTeam(obj, out){
  const team=(obj.team||[]).slice(0,6);
  const cards=team.map(m=>{
    const nm=resolveChampName(m.name)||m.name;
    const t=typesOf(nm);
    const evs=Array.isArray(m.ev)?m.ev.map(x=>Math.max(0,Math.min(32,parseInt(x,10)||0))):null;
    const moves=(m.moves||[]).filter(Boolean).map(mv=>`<span class="pm-move">${moveCatBadge(mv)}${esc(mv)}</span>`).join("");
    return `<div class="mon">
      <div class="mon-h">${pokeImgHTML(nm,"width:34px;height:34px")}<span class="mn">${esc(m.name)}</span></div>
      <div>${typePillsHTML(t)}</div>
      <div class="mi">${m.item?`${itemImgHTML(m.item,"width:16px;height:16px;vertical-align:-3px")||""} ${esc(m.item)}`:""}${m.ability?` ・ ${esc(m.ability)}`:""}</div>
      <div class="mi">${m.tera?`テラ ${esc(m.tera)}`:""}${m.nature?` ・ ${esc(natLabel(m.nature))}`:""}</div>
      ${evs&&evs.some(Boolean)?`<div class="mi ev">${esc(evSpreadLabel(evs))}</div>`:""}
      ${m.role?`<div class="mi">${esc(m.role)}</div>`:""}
      <div class="pm-moves">${moves}</div></div>`;
  }).join("");
  out.innerHTML=
    `${obj.concept?`<div class="callout"><b>${esc(obj.concept)}</b></div>`:""}
     <div class="mons build-mons">${cards}</div>
     ${obj.notes?`<div class="memo" style="margin-top:12px">${esc(obj.notes)}</div>`:""}`;
  const save=el("button",{class:"primary",style:"width:100%;margin-top:12px",onclick:()=>saveProposedTeam(obj)},"＋ このパーティを保存");
  const regen=el("div",{class:"hint",style:"margin-top:8px"},"気に入らなければ上の「構築を提案してもらう」で作り直せます。");
  out.appendChild(save); out.appendChild(regen);
}

function saveProposedTeam(obj){
  const slots=(obj.team||[]).slice(0,6).map(m=>({
    name:(resolveChampName(m.name)||m.name||"").trim(),
    item:(m.item||"").trim(), tera:(m.tera||"").trim(), nature:(m.nature||"").trim(), ability:(m.ability||"").trim(),
    moves:(m.moves||[]).filter(Boolean),
    evs:Array.isArray(m.ev)?m.ev.map(x=>Math.max(0,Math.min(32,parseInt(x,10)||0))).concat([0,0,0,0,0,0]).slice(0,6):[0,0,0,0,0,0]
  })).filter(s=>s.name);
  const name=(obj.concept||"AI構築").slice(0,24);
  state.parties.push({id:uid(), name:"🧠 "+name, slots});
  save();
  showToast("パーティに保存しました");
  showTab("parties");
}

/* ============ ダメージ計算エンジン（pokemon-champions より移植） ============ */
function pokeRound(x){ const f=Math.floor(x); return (x-f>0.5)?f+1:f; }
function spToEv(sp){ sp=Math.max(0,Math.min(32,sp||0)); return sp<=0?0:8*sp-4; }                 // 32SP=252努力値
function calcStatReal(base,ev,natMult,isHP){ const inner=Math.floor((2*base+31+Math.floor(ev/4))*50/100); return isHP?inner+50+10:Math.floor((inner+5)*natMult); }
function applyRank(stat,rank){ rank=parseInt(rank,10)||0; return rank>=0?Math.floor(stat*(2+rank)/2):Math.floor(stat*2/(2-rank)); }
function natMultFor(natName, idx){ const n=natByName[natName]; if(!n||!idx) return 1; if(n[1]===idx) return 1.1; if(n[2]===idx) return 0.9; return 1; }
const TYPEITEM={"もくたん":"ほのお","しんぴのしずく":"みず","じしゃく":"でんき","きせきのタネ":"くさ","とけないこおり":"こおり","くろおび":"かくとう","どくバリ":"どく","やわらかいすな":"じめん","するどいくちばし":"ひこう","まがったスプーン":"エスパー","ぎんのこな":"むし","かたいいし":"いわ","のろいのおふだ":"ゴースト","りゅうのキバ":"ドラゴン","くろいメガネ":"あく","メタルコート":"はがね"};
const PLATE={"ひのたまプレート":"ほのお","しずくプレート":"みず","いかずちプレート":"でんき","みどりのプレート":"くさ","つららのプレート":"こおり","こぶしのプレート":"かくとう","もうどくプレート":"どく","だいちのプレート":"じめん","あおぞらプレート":"ひこう","ふしぎのプレート":"エスパー","たまむしプレート":"むし","がんせきプレート":"いわ","もののけプレート":"ゴースト","りゅうのプレート":"ドラゴン","こわもてプレート":"あく","こうてつプレート":"はがね","せいれいプレート":"フェアリー"};
const ATE={"フェアリースキン":"フェアリー","エレキスキン":"でんき","フリーズスキン":"こおり","スカイスキン":"ひこう"};
function atkStatMult(item,cls){ if(item==="こだわりハチマキ"&&cls==="物理")return 1.5; if(item==="こだわりメガネ"&&cls==="特殊")return 1.5; return 1; }
function abilAtkStatX(ability,cls){ return ((ability==="ちからもち"||ability==="ヨガパワー")&&cls==="物理")?2:1; }
function defStatMult(item,cls){ let m=1; if(item==="とつげきチョッキ"&&cls==="特殊")m*=1.5; if(item==="しんかのきせき")m*=1.5; return m; }
function atkDmgMult(item,ability,mType,cls,eff,power){ let m=1;
  if(item==="いのちのたま")m*=1.3; else if(item==="たつじんのおび"&&eff>1)m*=1.2; else if(TYPEITEM[item]===mType||PLATE[item]===mType)m*=1.2;
  if(ability==="ちからずく")m*=1.3; if(ability==="いろめがね"&&eff<1)m*=2; if(ability==="テクニシャン"&&power<=60)m*=1.5;
  if(ability==="トランジスタ"&&mType==="でんき")m*=1.3; if(ability==="りゅうのあぎと"&&mType==="ドラゴン")m*=1.5; if(ability==="はがねつかい"&&mType==="はがね")m*=1.5;
  return m; }
function defDmgMult(ability,mType,cls,eff){ let m=1,immune=false;
  if((ability==="ちょすい"||ability==="よびみず"||ability==="かんそうはだ")&&mType==="みず")immune=true;
  if(ability==="もらいび"&&mType==="ほのお")immune=true;
  if((ability==="ひらいしん"||ability==="でんきエンジン"||ability==="ちくでん")&&mType==="でんき")immune=true;
  if(ability==="ふゆう"&&mType==="じめん")immune=true;
  if(ability==="そうしょく"&&mType==="くさ")immune=true;
  if(ability==="あついしぼう"&&(mType==="ほのお"||mType==="こおり"))m*=0.5;
  if((ability==="ハードロック"||ability==="フィルター"||ability==="プリズムアーマー")&&eff>1)m*=0.75;
  if(ability==="ファーコート"&&cls==="物理")m*=0.5;
  if(ability==="こおりのりんぷん"&&cls==="特殊")m*=0.5;
  if(ability==="マルチスケイル"||ability==="ファントムガード")m*=0.5;
  return {m,immune}; }
function terrainMult(terr,mType){ if(!terr)return 1; if(terr==="エレキ"&&mType==="でんき")return 1.3; if(terr==="グラス"&&mType==="くさ")return 1.3; if(terr==="グラス"&&mType==="じめん")return 0.5; if(terr==="サイコ"&&mType==="エスパー")return 1.3; if(terr==="ミスト"&&mType==="ドラゴン")return 0.5; return 1; }
function dmgRolls(o){ // o:{power,A,D,stab,eff,weather,burn,spread,other,crit}
  let b=Math.floor(Math.floor(Math.floor((2*50/5+2)*o.power*o.A/o.D)/50)+2);
  b=Math.floor(b*(o.spread||1)); b=pokeRound(b*(o.weather||1)); b=pokeRound(b*(o.crit||1));
  const rr=[]; for(let r=85;r<=100;r++){ let d=Math.floor(b*r/100); d=pokeRound(d*o.stab); d=Math.floor(d*o.eff); d=Math.floor(d*(o.burn||1)); d=pokeRound(d*(o.other||1)); if(o.eff>0)d=Math.max(1,d); rr.push(d);} return rr;
}
function stabOf(origTypes,aTera,mType,ability){
  const origMatch=(origTypes||[]).indexOf(mType)>=0; let stab;
  if(aTera){ if(aTera===mType) stab=origMatch?2.0:1.5; else stab=origMatch?1.5:1.0; } else stab=origMatch?1.5:1.0;
  if(ability==="てきおうりょく"&&origMatch) stab=(aTera&&aTera===mType)?2.25:2.0;
  return stab;
}
function resolveMoveType(mTypeBase,ability,moveName,aTera){
  let t=mTypeBase, skinMult=1;
  if(ATE[ability]&&t==="ノーマル"){ t=ATE[ability]; skinMult=1.2; }
  else if(ability==="ノーマルスキン"){ t="ノーマル"; }
  if(moveName==="テラバースト"&&aTera){ t=aTera; }
  return {type:t,skinMult};
}
function koText(rolls,HP){ const min=rolls[0],max=rolls[15]; if(!min) return 'こうかなし（無効）'; const g=Math.ceil(HP/min),p=Math.ceil(HP/max); if(g===p) return '確定'+g+'発'; const kc=rolls.filter(x=>x*p>=HP).length; return '乱数'+p+'発 ('+Math.round(kc/16*100)+'%) 〜 確定'+g+'発'; }

/* 特殊威力技：HP依存・速度依存は自動計算、重さ依存はヒント＋手入力 */
const HP_MOVES=new Set(["ふんか","しおふき","ドラゴンエナジー"]);
const SPEED_MOVES=new Set(["エレキボール","ジャイロボール"]);
const WEIGHT_TGT=new Set(["けたぐり","くさむすび"]);           // 相手の重さで威力決定
const WEIGHT_RATIO=new Set(["ヘビーボンバー","ヒートスタンプ"]); // 自分÷相手の重さ比
const VAR_HINT={"ハードプレス":"相手の残HP割合に比例（最大100）","ふくろだたき":"手持ちの攻撃実数値で変動"};
// 連続技: [最小ヒット, 最大ヒット]（1発の威力は通常どおり、ヒット数ぶん加算）
const MULTI_HIT={"タネマシンガン":[2,5],"ロックブラスト":[2,5],"とげキャノン":[2,5],"ボーンラッシュ":[2,5],"みだれづき":[2,5],"みずしゅりけん":[2,5],"れんぞくパンチ":[2,5],"おうふくビンタ":[2,5],"スケイルショット":[2,5],"つららばり":[2,5],"ミサイルばり":[2,5],"にどげり":[2,2],"ダブルアタック":[2,2],"ダブルチョップ":[2,2],"ダブルニードル":[2,2],"タネばくだん":[1,1]};
function weightOf(name){ const e=entryOf(name); return (e&&e[10])||0; }
const SP_FIELDS=["k-f-hp","k-f-spea","k-f-wta","k-f-hits","k-f-sped","k-f-wtd"];
function showSpFields(ids){ SP_FIELDS.forEach(f=>{ const el=$("#"+f); if(el) el.style.display = ids.includes(f)?"block":"none"; }); }
function applyMoveSpecial(mv){
  const h=$("#k-move-hint"); if(!h) return;
  if(HP_MOVES.has(mv)){ showSpFields(["k-f-hp"]); const base=(moveByJp[mv]&&moveByJp[mv][1])||150; const hp=Math.max(1,Math.min(100,parseInt($("#k-a-hp").value,10)||100)); $("#k-a-power").value=Math.floor(base*hp/100); h.textContent=`HP依存技：最大威力${base}×残HP${hp}% ＝ 威力${$("#k-a-power").value}`; h.style.display="block"; return; }
  if(SPEED_MOVES.has(mv)){ showSpFields(["k-f-spea","k-f-sped"]); const us=parseInt($("#k-a-spe").value,10)||0, ts=parseInt($("#k-d-spe").value,10)||0; let p;
    if(mv==="エレキボール"){ const r=(us&&ts)?us/ts:0; p=r>=4?150:r>=3?120:r>=2?80:r>=1?60:40; h.textContent=`エレキボール：自分${us}/相手${ts} → 威力${p}`; }
    else { p=us?Math.min(150,Math.max(1,Math.floor(25*ts/us))):1; h.textContent=`ジャイロボール：25×相手${ts}÷自分${us} → 威力${p}`; }
    $("#k-a-power").value=p; h.style.display="block"; return; }
  if(WEIGHT_TGT.has(mv)){ showSpFields(["k-f-wtd"]); const tw=parseFloat($("#k-d-wt").value)||0; const p=tw>=200?120:tw>=100?100:tw>=50?80:tw>=25?60:tw>=10?40:20; $("#k-a-power").value=p; h.textContent=`重さ依存：相手${tw}kg → 威力${p}`; h.style.display="block"; return; }
  if(WEIGHT_RATIO.has(mv)){ showSpFields(["k-f-wta","k-f-wtd"]); const aw=parseFloat($("#k-a-wt").value)||0, tw=parseFloat($("#k-d-wt").value)||0; const r=(aw&&tw)?aw/tw:0; const p=r>=5?120:r>=4?100:r>=3?80:r>=2?60:40; $("#k-a-power").value=p; h.textContent=`重さ比：自分${aw}/相手${tw}kg → 威力${p}`; h.style.display="block"; return; }
  if(VAR_HINT[mv]){ showSpFields([]); h.innerHTML=`⚠ 威力が変動する技（${VAR_HINT[mv]}）。<b>威力を手動入力</b>してください。`; h.style.display="block"; return; }
  if(MULTI_HIT[mv]){ showSpFields(["k-f-hits"]); const [mn,mx]=MULTI_HIT[mv]; const hi=$("#k-hits"); if(hi) hi.value=mx; h.textContent=`連続技：${mn===mx?mn:mn+"〜"+mx}回ヒット。実際に当たった回数を「ヒット数」に入力`; h.style.display="block"; return; }
  const hi=$("#k-hits"); if(hi) hi.value=1;   // 通常技はヒット数を1に戻す
  showSpFields([]); h.style.display="none"; h.textContent="";
}

/* ============ ダメージ計算タブ ============ */
let calcBuilt=false, calcMode="normal";
let calcEV={a:[0,32,0,32,0,0], d:[32,0,32,0,32,0]};   // 既定は攻撃32・耐久(HP/防/特防)32振り。入れ替え時に保持
const typeOpts=(withNone,sel)=> (withNone?`<option value="">${withNone}</option>`:"")+TYPES.map(t=>`<option${sel===t?" selected":""}>${t}</option>`).join("");
const rankOpts=sel=>{ let o=""; for(let r=6;r>=-6;r--) o+=`<option value="${r}"${r===sel?" selected":""}>${r>0?"+"+r:r}</option>`; return o; };
const natOpts=sel=> `<option value="">性格</option>`+NATURES.map(n=>`<option value="${n[0]}"${sel===n[0]?" selected":""}>${natLabel(n[0])}</option>`).join("");

function refreshCalcLoadOpts(){
  const loadOpts=()=>{ let o=`<option value="">—</option>`; state.parties.forEach((p,pi)=>(p.slots||[]).forEach((s,si)=>{ if(s.name) o+=`<option value="${pi}:${si}">${esc(p.name)} / ${esc(s.name)}</option>`; })); return o; };
  const a=$("#k-a-load"), d=$("#k-d-load"); if(a) a.innerHTML=loadOpts(); if(d) d.innerHTML=loadOpts();
}
function renderCalc(){
  const body=$("#calcBody");
  if(calcBuilt){ refreshCalcLoadOpts(); return; }
  body.innerHTML=`
    <div class="calc-modes">
      <button data-m="normal" class="active">通常計算</button>
      <button data-m="take">被ダメ逆算</button>
      <button data-m="deal">与ダメ逆算</button>
    </div>
    <div class="calc-hint" id="k-hint"></div>
    <div class="swap-bar" id="k-swap-top"><button type="button" id="k-swap">⇅ 攻守を入れ替え</button></div>

    <div class="calc-panel"><div class="cp-h" id="k-atk-h">⚔ 攻撃側</div>
      <div class="field"><label>パーティから読込</label><select id="k-a-load"></select></div>
      <div class="field"><label>ポケモン</label><button type="button" class="poke-select" id="k-a-poke"><span class="ph">＋ ポケモンを選ぶ</span></button><div class="base-line" id="k-a-base"></div></div>
      <div class="field"><label>技</label><select id="k-a-move"></select><div class="move-hint" id="k-move-hint"></div></div>
      <div class="field sp-field" id="k-f-hp"><label>攻撃側の残りHP%（ふんか/しおふき等）</label><input type="number" id="k-a-hp" min="1" max="100" value="100"></div>
      <div class="field sp-field" id="k-f-spea"><label>攻撃側のすばやさ実数値（ジャイロ/エレキボール）</label><input type="number" id="k-a-spe" min="0" value="0"></div>
      <div class="field sp-field" id="k-f-wta"><label>攻撃側の重さkg（ヘビーボンバー等）</label><input type="number" id="k-a-wt" min="0" step="0.1" value="0"></div>
      <div class="field sp-field" id="k-f-hits"><label>ヒット数（連続技：何回当たったか）</label><input type="number" id="k-hits" min="1" max="10" value="1"></div>
      <div class="field"><label>固定/割合ダメージ技</label><select id="k-a-fixed">
        <option value="">通常（ダメージ計算式）</option>
        <option value="seismic">ちきゅうなげ / ナイトヘッド（Lv=50 固定）</option>
        <option value="half">いかりのまえば / カタストロフィ（現HPの½）</option>
        <option value="ohko">一撃必殺（確定=HP全部）</option></select></div>
      <div class="field row"><div><label>威力</label><input type="number" id="k-a-power" min="0" value="0"></div>
        <div><label>タイプ</label><select id="k-a-type">${typeOpts("",null)}</select></div>
        <div><label>分類</label><select id="k-a-cls"><option>物理</option><option>特殊</option></select></div></div>
      <div class="field row"><div><label>特性</label><select id="k-a-abil"><option value="">特性</option></select></div>
        <div><label>持ち物</label><input type="text" id="k-a-item" list="dl-item" placeholder="なし"></div></div>
      <div class="field row"><div><label>テラス</label><select id="k-a-tera">${typeOpts("なし",null)}</select></div>
        <div><label>ランク</label><select id="k-a-rank">${rankOpts(0)}</select></div></div>
      <div class="field row"><div><label>攻撃側 性格補正</label><select id="k-a-nat"><option value="1.1">↑上昇(×1.1)</option><option value="1" selected>無補正(×1.0)</option><option value="0.9">↓下降(×0.9)</option></select></div>
        <div><label>攻撃/特攻 努力値(0〜32)</label><input type="number" id="k-a-ev" min="0" max="32" value="32"><div class="evq-row"><button type="button" class="evq" data-t="k-a-ev" data-v="0">0</button><button type="button" class="evq" data-t="k-a-ev" data-v="2">2</button><button type="button" class="evq" data-t="k-a-ev" data-v="32">32</button></div></div>
        <div><label>実数値(直接・任意)</label><input type="number" id="k-a-stat" min="0" value="0"></div></div>
    </div>

    <div class="calc-panel"><div class="cp-h" id="k-def-h">🛡 防御側</div>
      <div class="field"><label>パーティから読込</label><select id="k-d-load"></select></div>
      <div class="field"><label>ポケモン</label><button type="button" class="poke-select" id="k-d-poke"><span class="ph">＋ ポケモンを選ぶ</span></button><div class="base-line" id="k-d-base"></div></div>
      <div class="field row"><div><label>特性</label><select id="k-d-abil"><option value="">特性</option></select></div>
        <div><label>持ち物</label><input type="text" id="k-d-item" list="dl-item" placeholder="なし"></div></div>
      <div class="field row"><div><label>テラス</label><select id="k-d-tera">${typeOpts("なし",null)}</select></div>
        <div><label>ランク</label><select id="k-d-rank">${rankOpts(0)}</select></div></div>
      <div class="field row"><div><label>防御側 性格補正</label><select id="k-d-nat"><option value="1.1">↑上昇(×1.1)</option><option value="1" selected>無補正(×1.0)</option><option value="0.9">↓下降(×0.9)</option></select></div>
        <div><label>HP 努力値(0〜32)</label><input type="number" id="k-d-hpev" min="0" max="32" value="32"><div class="evq-row"><button type="button" class="evq" data-t="k-d-hpev" data-v="0">0</button><button type="button" class="evq" data-t="k-d-hpev" data-v="2">2</button><button type="button" class="evq" data-t="k-d-hpev" data-v="32">32</button></div></div>
        <div><label>防御/特防(0〜32)</label><input type="number" id="k-d-defev" min="0" max="32" value="32"><div class="evq-row"><button type="button" class="evq" data-t="k-d-defev" data-v="0">0</button><button type="button" class="evq" data-t="k-d-defev" data-v="2">2</button><button type="button" class="evq" data-t="k-d-defev" data-v="32">32</button></div></div></div>
      <div class="field row"><div><label>HP実数値(直接)</label><input type="number" id="k-d-hp" min="0" value="0"></div>
        <div><label>防御実数値(直接)</label><input type="number" id="k-d-def" min="0" value="0"></div></div>
      <div class="field sp-field" id="k-f-sped"><label>相手のすばやさ実数値（速度依存技）</label><input type="number" id="k-d-spe" min="0" value="0"></div>
      <div class="field sp-field" id="k-f-wtd"><label>相手の重さkg（けたぐり/ヘビーボンバー等）</label><input type="number" id="k-d-wt" min="0" step="0.1" value="0"></div>
    </div>

    <div class="calc-panel"><div class="cp-h">🌤 場の条件</div>
      <div class="field row"><div><label>天候</label><select id="k-weather"><option value="">なし</option><option value="boost">強化(×1.5)</option><option value="nerf">弱化(×0.5)</option></select></div>
        <div><label>範囲技(ダブル)</label><select id="k-spread"><option value="1">単体(1.0)</option><option value="0.75">全体(0.75)</option></select></div></div>
      <div class="field row"><div><label>フィールド</label><select id="k-terrain"><option value="">なし</option><option value="エレキ">エレキ(でんき×1.3)</option><option value="グラス">グラス(くさ×1.3/地震½)</option><option value="サイコ">サイコ(エスパー×1.3)</option><option value="ミスト">ミスト(ドラゴン½)</option></select></div>
        <div><label>壁</label><select id="k-screen"><option value="">なし</option><option value="reflect">リフレクター(物理)</option><option value="light">ひかりのかべ(特殊)</option><option value="veil">オーロラベール(両方)</option></select></div></div>
      <div class="field"><label class="chk"><input type="checkbox" id="k-crit">急所</label> <label class="chk"><input type="checkbox" id="k-burn">やけど(物理0.5)</label></div>
      <div class="field row" style="align-items:flex-end"><div><label>設置: ステルスロック</label><label class="chk"><input type="checkbox" id="k-sr">あり</label></div>
        <div><label>まきびし</label><select id="k-spikes"><option value="0">なし</option><option value="1">1層(⅛)</option><option value="2">2層(⅙)</option><option value="3">3層(¼)</option></select></div></div>
    </div>

    <div id="k-out" class="calc-out"></div>

    <div class="calc-panel solve-panel" id="k-solve-panel">
      <div class="cp-h">🔎 逆算</div>
      <div class="field"><label id="k-obs-lbl">観測ダメージ</label><input type="number" id="k-obs" min="0" step="any" placeholder="数値を入力"></div>
      <button class="primary" id="k-solve" style="width:100%">逆算する</button>
      <div id="k-solve-out" class="solve-out"></div>
    </div>`;
  calcBuilt=true;
  wireCalc();
  setCalcMode("normal");
}

function wireCalc(){
  // パーティ読込オプション
  const loadOpts=()=>{ let o=`<option value="">—</option>`; state.parties.forEach((p,pi)=>(p.slots||[]).forEach((s,si)=>{ if(s.name) o+=`<option value="${pi}:${si}">${esc(p.name)} / ${esc(s.name)}</option>`; })); return o; };
  $("#k-a-load").innerHTML=loadOpts(); $("#k-d-load").innerHTML=loadOpts();

  // ポケモン選択（ピッカー）
  function setupPoke(btnId, side){
    const btn=$("#"+btnId);
    btn.dataset.name="";
    btn.addEventListener("click",()=>openPokePicker(btn.dataset.name, name=>{ btn.dataset.name=name; renderCalcPokeBtn(btn,name); onPokeChange(side); }));
  }
  setupPoke("k-a-poke","a"); setupPoke("k-d-poke","d");

  // 攻撃側ポケ変更 → 特性/技リスト更新
  function onPokeChange(side){
    if(side==="a"){
      const nm=$("#k-a-poke").dataset.name;
      fillAbil($("#k-a-abil"), nm);
      fillMoves(nm);
      applyMoveSpecial($("#k-a-move").value||"");   // 技がリセットされたら特殊欄を隠す
    } else {
      fillAbil($("#k-d-abil"), $("#k-d-poke").dataset.name);
    }
    fillCalcBase(side);
    runForward();
  }
  function fillAbil(sel,name,preferred){ const abs=abilitiesOf(name); sel.innerHTML=`<option value="">特性なし</option>`+abs.map(a=>`<option>${esc(a)}</option>`).join(""); sel.value=(preferred&&abs.includes(preferred))?preferred:(topAbility(name)||""); }
  function fillMoves(name){
    const sel=$("#k-a-move");
    const pct=moveUsagePct(name);
    const atk=movesOf(name).filter(m=>{ const c=moveCatJp(m); return c && c!=="変化"; }); // 攻撃技のみ（変化技を除外）
    atk.sort((a,b)=>{ const pa=pct[a]||0,pb=pct[b]||0; if(pb!==pa)return pb-pa; const ia=moveByJp[a],ib=moveByJp[b]; return ((ib&&ib[1])||0)-((ia&&ia[1])||0); }); // 採用率が高い順
    sel.innerHTML=`<option value="">攻撃技を選択（採用率順）</option>`+atk.map(m=>{ const info=moveByJp[m]; const c=moveCatJp(m)==="物理"?"物":"特"; const p=pct[m]; return `<option value="${esc(m)}">${esc(m)}（${esc(info[2])}/${c} 威${info[1]||"-"}）${p?` ${p}%`:""}</option>`; }).join("");
  }
  $("#k-a-move").addEventListener("change",function(){
    const info=moveByJp[this.value]; if(info){ $("#k-a-power").value=info[1]||0; $("#k-a-type").value=info[2]; $("#k-a-cls").value=(info[3]==="変化"?"物理":info[3]); }
    applyMoveSpecial(this.value); runForward();
  });
  $("#k-a-hp").addEventListener("input",()=>{ const mv=$("#k-a-move").value; if(HP_MOVES.has(mv)) applyMoveSpecial(mv); runForward(); });
  ["k-a-spe","k-d-spe"].forEach(id=>$("#"+id).addEventListener("input",()=>{ const mv=$("#k-a-move").value; if(SPEED_MOVES.has(mv)) applyMoveSpecial(mv); runForward(); }));
  ["k-a-wt","k-d-wt"].forEach(id=>$("#"+id).addEventListener("input",()=>{ const mv=$("#k-a-move").value; if(WEIGHT_TGT.has(mv)||WEIGHT_RATIO.has(mv)) applyMoveSpecial(mv); runForward(); }));
  $("#k-hits").addEventListener("input",runForward);
  $("#calcBody").addEventListener("click",e=>{ const b=e.target.closest(".evq"); if(!b) return; const t=$("#"+b.dataset.t); t.value=b.dataset.v; t.dispatchEvent(new Event("input",{bubbles:true})); });
  refreshEVFields();   // 既定(32振り等)を入力欄へ反映

  // パーティ読込
  function applyLoad(side, val){
    if(!val) return; const [pi,si]=val.split(":").map(Number); const s=state.parties[pi]&&state.parties[pi].slots[si]; if(!s) return;
    const P=side==="a"?"k-a":"k-d"; const btn=$("#"+P+"-poke"); btn.dataset.name=s.name; renderCalcPokeBtn(btn,s.name); fillCalcBase(side);
    const evs=(s.evs&&s.evs.length===6)?s.evs.slice():[0,0,0,0,0,0];
    const cls=$("#k-a-cls").value;
    if(side==="a"){ fillAbil($("#k-a-abil"),s.name,s.ability); fillMoves(s.name); $("#k-a-item").value=s.item||""; $("#k-a-tera").value=s.tera||""; $("#k-a-nat").value=String(natMultFor(s.nature, cls==="物理"?1:3)); $("#k-a-stat").value=0; calcEV.a=evs; }
    else { fillAbil($("#k-d-abil"),s.name,s.ability); $("#k-d-item").value=s.item||""; $("#k-d-tera").value=s.tera||""; $("#k-d-nat").value=String(natMultFor(s.nature, cls==="物理"?2:4)); $("#k-d-hp").value=0; $("#k-d-def").value=0; calcEV.d=evs; }
    calcWire.refreshEVFields();
    runForward();
  }
  $("#k-a-load").addEventListener("change",function(){ applyLoad("a",this.value); });
  $("#k-d-load").addEventListener("change",function(){ applyLoad("d",this.value); });

  // 入力変化で再計算
  ["k-a-power","k-a-type","k-a-cls","k-a-abil","k-a-item","k-a-tera","k-a-rank","k-a-nat","k-a-ev","k-a-stat","k-a-fixed",
   "k-d-abil","k-d-item","k-d-tera","k-d-rank","k-d-nat","k-d-hpev","k-d-defev","k-d-hp","k-d-def",
   "k-weather","k-spread","k-crit","k-burn","k-terrain","k-screen","k-sr","k-spikes"].forEach(id=>{ const e=$("#"+id); if(e) e.addEventListener("input",runForward); });

  // 努力値フルスプレッド同期（入れ替えで各ポケの振りを保持するため）
  function clamp32(v){ return Math.max(0,Math.min(32,parseInt(v,10)||0)); }
  function clsIdx(){ const cls=$("#k-a-cls").value; return {A: cls==="物理"?1:3, D: cls==="物理"?2:4}; }
  function refreshEVFields(){ const {A,D}=clsIdx(); $("#k-a-ev").value=calcEV.a[A]||0; $("#k-d-hpev").value=calcEV.d[0]||0; $("#k-d-defev").value=calcEV.d[D]||0; }
  $("#k-a-ev").addEventListener("input",()=>{ calcEV.a[clsIdx().A]=clamp32($("#k-a-ev").value); });
  $("#k-d-hpev").addEventListener("input",()=>{ calcEV.d[0]=clamp32($("#k-d-hpev").value); });
  $("#k-d-defev").addEventListener("input",()=>{ calcEV.d[clsIdx().D]=clamp32($("#k-d-defev").value); });
  $("#k-a-cls").addEventListener("change",refreshEVFields);
  calcWire={applyLoadEV:(side,evs)=>{ calcEV[side]=(evs&&evs.length===6)?evs.slice():[0,0,0,0,0,0]; refreshEVFields(); }, refreshEVFields};

  // 攻守入れ替え
  $("#k-swap").addEventListener("click",()=>{
    const a=$("#k-a-poke"), d=$("#k-d-poke"), an=a.dataset.name, dn=d.dataset.name;
    const cap=id=>$(id).value;
    const v={aAbil:cap("#k-a-abil"),dAbil:cap("#k-d-abil"),aItem:cap("#k-a-item"),dItem:cap("#k-d-item"),
      aTera:cap("#k-a-tera"),dTera:cap("#k-d-tera"),aRank:cap("#k-a-rank"),dRank:cap("#k-d-rank"),aNat:cap("#k-a-nat"),dNat:cap("#k-d-nat")};
    a.dataset.name=dn; renderCalcPokeBtn(a,dn); d.dataset.name=an; renderCalcPokeBtn(d,an); fillCalcBase("a"); fillCalcBase("d");
    fillAbil($("#k-a-abil"),dn); fillMoves(dn); fillAbil($("#k-d-abil"),an);
    $("#k-a-abil").value=v.dAbil; $("#k-d-abil").value=v.aAbil;
    $("#k-a-item").value=v.dItem; $("#k-d-item").value=v.aItem;
    $("#k-a-tera").value=v.dTera; $("#k-d-tera").value=v.aTera;
    $("#k-a-rank").value=v.dRank; $("#k-d-rank").value=v.aRank;
    $("#k-a-nat").value=v.dNat;  $("#k-d-nat").value=v.aNat;
    const tmp=calcEV.a; calcEV.a=calcEV.d; calcEV.d=tmp;          // 努力値フルスプレッドを交換
    $("#k-a-move").value=""; $("#k-a-stat").value=0; $("#k-d-hp").value=0; $("#k-d-def").value=0; // 役割依存の値はクリア
    refreshEVFields(); runForward();
  });

  document.querySelectorAll(".calc-modes button").forEach(b=> b.addEventListener("click",()=>setCalcMode(b.dataset.m)));
  $("#k-solve").addEventListener("click",runSolve);
}
let calcWire=null;
function renderCalcPokeBtn(btn,name){ btn.innerHTML = name? `${pokeImgHTML(name,"width:34px;height:34px")}<span class="psn">${esc(name)}</span><span class="pst">${typePillsHTML(typesOf(name))}</span><span class="pch">変更 ▸</span>` : `<span class="ph">＋ ポケモンを選ぶ</span>`; }
const BS_KEYS=["H","A","B","C","D","S"];
function baseStatHTML(name){ const st=statsOf(name); if(!st) return ""; const tot=st.reduce((a,b)=>a+b,0); return st.map((v,i)=>`<span class="bs"><b>${BS_KEYS[i]}</b>${v}</span>`).join("")+`<span class="bst">合計${tot}</span>`; }
function fillCalcBase(side){ const name=$("#k-"+side+"-poke").dataset.name; const el=$("#k-"+side+"-base"); if(el) el.innerHTML=baseStatHTML(name);
  const st=statsOf(name), sp=$("#k-"+side+"-spe"); if(sp&&st) sp.value=calcStatReal(st[5],0,1,false);   // すばやさ実数値を無振り基準で自動入力（編集可）
  const wt=$("#k-"+side+"-wt"); if(wt) wt.value=weightOf(name); }                                        // 重さkgを自動入力（編集可）

function setCalcMode(m){
  calcMode=m;
  document.querySelectorAll(".calc-modes button").forEach(b=>b.classList.toggle("active",b.dataset.m===m));
  const atkH=$("#k-atk-h"), defH=$("#k-def-h"), hint=$("#k-hint"), sp=$("#k-solve-panel"), lbl=$("#k-obs-lbl");
  if(m==="normal"){ atkH.textContent="⚔ 攻撃側"; defH.textContent="🛡 防御側"; sp.classList.add("hidden"); hint.textContent="攻撃側・防御側を設定するとダメージが出ます。"; }
  else if(m==="take"){ atkH.textContent="⚔ 攻撃側＝相手（推定する）"; defH.textContent="🛡 防御側＝自分（実際の振りを入力）"; sp.classList.remove("hidden"); lbl.textContent="くらった実ダメージ（HP数値）"; hint.textContent="自分の耐久・相手の技を設定し、くらった実ダメージを入れると、相手の攻撃投資と持ち物（こだわりメガネ/いのちのたま等）を推定します。"; }
  else { atkH.textContent="⚔ 攻撃側＝自分（実際の振りを入力）"; defH.textContent="🛡 防御側＝相手（推定する）"; sp.classList.remove("hidden"); lbl.textContent="与えたダメージ（％）"; hint.textContent="自分の攻撃・相手のポケモンを設定し、与えたダメージ%を入れると、相手の耐久振りと とつげきチョッキ の可能性を判定します。"; }
  runForward();
}

// 入力を読み取り、通常計算の数値コンテキストを返す
function readCalc(){
  const aP=entryOf($("#k-a-poke").dataset.name), dP=entryOf($("#k-d-poke").dataset.name);
  const power=parseInt($("#k-a-power").value,10)||0;
  const cls=$("#k-a-cls").value;
  const mTypeBase=$("#k-a-type").value;
  const atkItem=$("#k-a-item").value.trim(), atkAbil=$("#k-a-abil").value, aTera=$("#k-a-tera").value, aRank=$("#k-a-rank").value;
  const moveName=$("#k-a-move").value.trim();
  const defItem=$("#k-d-item").value.trim(), defAbil=$("#k-d-abil").value, dTera=$("#k-d-tera").value, dRank=$("#k-d-rank").value;
  const weather=({boost:1.5,nerf:0.5})[$("#k-weather").value]||1;
  const spread=parseFloat($("#k-spread").value)||1;
  const crit=$("#k-crit").checked?1.5:1;
  const burn=($("#k-burn").checked&&cls==="物理")?0.5:1;
  if(!dP) return null;
  const {type:mType,skinMult}=resolveMoveType(mTypeBase,atkAbil,moveName,aTera);
  const defTypes=dTera?[dTera]:dP[3];
  let eff=effMulti(mType,defTypes);
  const dd=defDmgMult(defAbil,mType,cls,eff); if(dd.immune) eff=0;
  const stab=stabOf(aP?aP[3]:[],aTera,mType,atkAbil);
  const terrain=$("#k-terrain").value;
  // 壁（急所時は無視）: ダブル(全体技選択時)は0.667、それ以外0.5
  let screenM=1; const scr=$("#k-screen").value;
  if(scr && crit===1){ const base=(spread<1)?2732/4096:0.5;
    if((scr==="reflect"&&cls==="物理")||(scr==="light"&&cls==="特殊")||scr==="veil") screenM=base; }
  const other=atkDmgMult(atkItem,atkAbil,mType,cls,eff,power)*terrainMult(terrain,mType)*dd.m*skinMult*screenM;
  // 攻撃実数値
  const aStatIdx=cls==="物理"?1:3, baseA=aP?(cls==="物理"?aP[2][1]:aP[2][3]):0;
  function computeA(evSp,natName,item,abil){ let A=parseInt($("#k-a-stat").value,10)||0;
    if(A<=0){ if(!aP) return 0; A=calcStatReal(baseA,spToEv(evSp),parseFloat(natName)||1,false); }
    A=applyRank(A,aRank); A=Math.floor(A*atkStatMult(item,cls)*abilAtkStatX(abil,cls)); return A; }
  // 防御実数値・HP
  const dStatIdx=cls==="物理"?2:4, baseD=cls==="物理"?dP[2][2]:dP[2][4], baseHP=dP[2][0];
  function computeD(evSp,natName,item){ let D=parseInt($("#k-d-def").value,10)||0;
    if(D<=0){ D=calcStatReal(baseD,spToEv(evSp),parseFloat(natName)||1,false); }
    D=applyRank(D,dRank); D=Math.floor(D*defStatMult(item,cls)); return D; }
  function computeHP(evSp){ let H=parseInt($("#k-d-hp").value,10)||0; if(H<=0) H=calcStatReal(baseHP,spToEv(evSp),1,true); return H; }
  return {aP,dP,power,cls,mType,mTypeBase,skinMult,eff,stab,weather,spread,crit,burn,other,
    atkItem,atkAbil,aTera,aRank,defItem,defAbil,dTera,dRank,defTypes,
    baseA,aStatIdx,baseD,dStatIdx,baseHP, computeA,computeD,computeHP,
    rollsWith:(A,D)=>dmgRolls({power,A,D,stab,eff,weather,spread,crit,burn,other}) };
}

function runForward(){
  if(!calcBuilt) return;
  const out=$("#k-out"); const c=readCalc();
  if(!c){ out.innerHTML=`<div class="hint">防御側ポケモンを設定してください。</div>`; return; }
  const HP=c.computeHP(parseInt($("#k-d-hpev").value,10)||0);
  const fixed=$("#k-a-fixed").value;
  let mainHtml="";
  if(fixed){
    let fd=0; if(fixed==="seismic")fd=50; else if(fixed==="half")fd=Math.floor(HP/2); else if(fixed==="ohko")fd=HP;
    if(c.eff===0) fd=0;
    mainHtml=`<div class="co-top">固定/割合ダメージ${c.eff===0?' <b>（タイプ無効で0）</b>':''}</div>
      <div class="co-dmg"><b>${fd}</b> <span class="co-pct">(${(fd/HP*100).toFixed(1)}%)</span></div>
      <div class="co-ko">${fd>0?koText([fd,fd],HP):'ダメージなし'} <span class="hint">／ 相手HP ${HP}</span></div>`;
  } else if(c.power>0){
    const A=c.computeA(parseInt($("#k-a-ev").value,10)||0, $("#k-a-nat").value, c.atkItem, c.atkAbil);
    const D=c.computeD(parseInt($("#k-d-defev").value,10)||0, $("#k-d-nat").value, c.defItem);
    const baseRolls=c.rollsWith(A,D);
    const hits=Math.max(1,Math.min(10,parseInt($("#k-hits").value,10)||1));
    const rolls = hits>1 ? baseRolls.map(r=>r*hits) : baseRolls;
    const min=rolls[0],max=rolls[15];
    const effTxt = c.eff===0?"こうかなし":c.eff>=4?"×4":c.eff>=2?"×2":c.eff>1?`×${c.eff}`:c.eff===1?"等倍":c.eff<=0.25?"×0.25":"×0.5";
    mainHtml=`<div class="co-top">${typePillsHTML([c.mType])} → ${typePillsHTML(c.defTypes)} ＝ <b>${effTxt}</b>${c.stab>1?` <span class="hint">(一致×${c.stab})</span>`:""}${hits>1?` <span class="hint">×${hits}ヒット</span>`:""}</div>
     <div class="co-dmg"><b>${min}〜${max}</b> <span class="co-pct">(${(min/HP*100).toFixed(1)}〜${(max/HP*100).toFixed(1)}%)</span></div>
     <div class="co-ko">${koText(rolls,HP)} <span class="hint">／ 相手HP ${HP}・攻撃${A}・防御${D}${hits>1?`・1発${baseRolls[0]}〜${baseRolls[15]}`:""}</span></div>`;
  } else {
    mainHtml=`<div class="hint">技の威力・タイプを設定（または固定ダメージ技を選択）するとダメージが出ます。</div>`;
  }
  // 設置ダメージ（交代出し）
  let haz=0;
  if($("#k-sr").checked) haz+=Math.floor(HP*effMulti("いわ",c.defTypes)/8);
  const grounded=c.defTypes.indexOf("ひこう")<0 && c.defAbil!=="ふゆう";
  const spk=parseInt($("#k-spikes").value,10)||0;
  if(spk&&grounded) haz+=Math.floor(HP*(spk===1?1/8:spk===2?1/6:1/4));
  let hazHtml="";
  if(haz>0){ const rem=HP-haz; hazHtml=`<div class="haz">🪨 設置ダメージ(交代出し) 合計 <b>${haz}</b>（${(haz/HP*100).toFixed(1)}%）→ 残りHP ${Math.max(0,rem)}${rem<=0?' <b>（設置だけで瀕死）</b>':''}</div>`; }
  out.innerHTML=mainHtml+hazHtml;
}

function runSolve(){
  const c=readCalc(); const el=$("#k-solve-out");
  if(!c){ el.innerHTML=`<span class="err">先に攻撃側の技・防御側ポケモンを設定してください。</span>`; return; }
  const val=parseFloat($("#k-obs").value); if(!(val>0)){ el.innerHTML=`<span class="err">観測ダメージを入力してください。</span>`; return; }

  if(calcMode==="deal"){ // 与ダメ% → 相手の耐久 + チョッキ判定
    const A=c.computeA(parseInt($("#k-a-ev").value,10)||0, $("#k-a-nat").value, c.atkItem, c.atkAbil);
    const dLab=c.cls==="物理"?"B(防御)":"D(特防)";
    const items = c.cls==="特殊" ? ["", "とつげきチョッキ", "しんかのきせき"] : ["", "しんかのきせき"];
    const HpFor=h=>calcStatReal(c.baseHP,spToEv(h),1,true);
    const Dfor=(d,natM,item)=>Math.floor(applyRank(calcStatReal(c.baseD,spToEv(d),natM,false),c.dRank)*defStatMult(item,c.cls));
    const match=(h,d,natM,item)=>{ const HPh=HpFor(h),D=Dfor(d,natM,item),rr=c.rollsWith(A,D); const lo=rr[0]/HPh*100, hi=rr[15]/HPh*100; return val>=lo&&val<=hi; };
    const results=items.map(item=>{
      const hits=[];
      [1.1,1.0,0.9].forEach(nm=>{ for(let h=0;h<=32;h++)for(let d=0;d<=32;d++){ if(match(h,d,nm,item)) hits.push({h,d}); } });
      if(!hits.length) return {item,ok:false};
      let hMin=99,hMax=0,dMin=99,dMax=0; hits.forEach(x=>{hMin=Math.min(hMin,x.h);hMax=Math.max(hMax,x.h);dMin=Math.min(dMin,x.d);dMax=Math.max(dMax,x.d);});
      return {item,ok:true,hMin,hMax,dMin,dMax};
    });
    const okItems=results.filter(r=>r.ok);
    let verdict="";
    if(c.cls==="特殊"){
      const none=results.find(r=>r.item===""), vest=results.find(r=>r.item==="とつげきチョッキ");
      if(vest&&vest.ok&&(!none||!none.ok)) verdict=`<div class="verdict good">🦺 とつげきチョッキ の可能性が高い（チョッキ無しでは説明できない削れ方）</div>`;
      else if(vest&&vest.ok&&none&&none.ok) verdict=`<div class="verdict">チョッキ有/無どちらでも成立。耐久振り次第。</div>`;
      else if(none&&none.ok) verdict=`<div class="verdict">チョッキ無しで成立（チョッキの必要なし）。</div>`;
    }
    const rows=results.map(r=>{
      const lab=r.item?esc(r.item):"持ち物なし";
      if(!r.ok) return `<div class="srow bad">× ${lab}：この%にならない</div>`;
      return `<div class="srow good">✓ ${lab}：HP SP${r.hMin}〜${r.hMax}（努力値${spToEv(r.hMin)}〜${spToEv(r.hMax)}） / ${dLab} SP${r.dMin}〜${r.dMax}</div>`;
    }).join("");
    el.innerHTML=`<div class="sv-h">与ダメ ${val}% から相手の耐久（H＋${dLab}）と持ち物を推定</div>${verdict}${rows}
      <div class="hint">※%のみではHと${dLab}は一意に決まりません。相手のテラス/特性が分かれば精度が上がります。</div>`;
    return;
  }

  // take: くらった実ダメージ → 相手の攻撃投資 + 持ち物
  const D=c.computeD(parseInt($("#k-d-defev").value,10)||0, $("#k-d-nat").value, c.defItem);
  const HP=c.computeHP(parseInt($("#k-d-hpev").value,10)||0);
  if(!c.aP){ el.innerHTML=`<span class="err">攻撃側＝相手のポケモンを選んでください。</span>`; return; }
  const obs=Math.round(val);
  const statName=c.cls==="物理"?"攻撃":"特攻";
  // 候補持ち物（攻撃側）
  const items=["", (c.cls==="物理"?"こだわりハチマキ":"こだわりメガネ"), "いのちのたま", "たつじんのおび"];
  const AFor=(sp,natM,item)=>{ let A=calcStatReal(c.baseA,spToEv(sp),natM,false); A=applyRank(A,c.aRank); A=Math.floor(A*atkStatMult(item,c.cls)*abilAtkStatX(c.atkAbil,c.cls)); return A; };
  const otherFor=item=> atkDmgMult(item,c.atkAbil,c.mType,c.cls,c.eff,c.power)*terrainMult("",c.mType)*defDmgMult(c.defAbil,c.mType,c.cls,c.eff).m*c.skinMult;
  const rollsFor=(sp,natM,item)=>dmgRolls({power:c.power,A:AFor(sp,natM,item),D,stab:c.stab,eff:c.eff,weather:c.weather,spread:c.spread,crit:c.crit,burn:c.burn,other:otherFor(item)});
  // 全体の下限/上限
  const gMin=rollsFor(0,0.9,"")[0], gMax=rollsFor(32,1.1,"いのちのたま")[15];
  if(c.eff===0){ el.innerHTML=`<span class="err">このタイプは無効（ダメージ0）です。</span>`; return; }
  if(obs<gMin){ el.innerHTML=`<div class="sv-h">くらった ${obs} の逆算</div><span class="err">想定最小(${gMin})より小さい → 技の威力/タイプ相性/自分の耐久設定を確認。</span>`; return; }

  const results=items.map(item=>{
    const groups=[["↑",1.1],["無",1.0],["↓",0.9]].map(([lab,natM])=>{
      const hits=[]; for(let sp=0;sp<=32;sp++){ const rr=rollsFor(sp,natM,item); if(obs>=rr[0]&&obs<=rr[15]) hits.push(sp); }
      return {lab,hits};
    }).filter(g=>g.hits.length);
    return {item,groups};
  }).filter(r=>r.groups.length);

  if(!results.length){ el.innerHTML=`<div class="sv-h">くらった ${obs} の逆算</div><span class="err">一致する型なし（${obs} > 想定最大 ${gMax}）。急所・ランク上昇・天候・未対応の持ち物の可能性。</span>`; return; }

  const rows=results.map(r=>{
    const lab=r.item?esc(r.item):"持ち物なし";
    const gs=r.groups.map(g=>{ const f=g.hits[0],l=g.hits[g.hits.length-1]; const sp=f!==l?`SP${f}〜${l}`:`SP${f}`; const ev=f!==l?`努力値${spToEv(f)}〜${spToEv(l)}`:`努力値${spToEv(f)}`; return `${statName}${g.lab} ${sp}（${ev}）`; }).join(" ／ ");
    return `<div class="srow good">✓ <b>${lab}</b>：${gs}</div>`;
  }).join("");
  const itemGuess = results.length===1 ? `<div class="verdict good">→ 持ち物は「${results[0].item?esc(results[0].item):"なし"}」が有力</div>` :
    (results.every(r=>r.item!=="") ? `<div class="verdict good">→ 無補正/無投資では説明できず、持ち物（${results.map(r=>esc(r.item)).join("・")}）のいずれかが有力</div>` : "");
  el.innerHTML=`<div class="sv-h">くらった実ダメージ ${obs} の逆算</div>${itemGuess}${rows}
    <div class="hint">※自分の耐久・相手のタイプ/特性/テラス/場の条件が正しい前提。性格↑少なめ振り ≒ 無補正多め振り は同値になり得ます。</div>`;
}

/* ============ 図鑑・検索（種族値ランキング / 技で絞り込み） ============ */
let dexBuilt=false, dexActive=new Set();
function renderDex(){
  const body=$("#dexBody"); if(dexBuilt) return;
  body.innerHTML=`
    <div class="dex-controls">
      <input id="dex-search" class="picker-search" type="search" placeholder="名前で検索（ガブ / garchomp）">
      <div class="field"><label>覚える技で絞り込み</label><input id="dex-move" list="dl-move" type="text" placeholder="例: まもる / つるぎのまい / じしん"></div>
      <div class="field"><label>並び替え（種族値が高い順）</label><select id="dex-sort">
        <option value="total">合計</option><option value="0">HP</option><option value="1">こうげき A</option><option value="2">ぼうぎょ B</option><option value="3">とくこう C</option><option value="4">とくぼう D</option><option value="5">すばやさ S</option></select></div>
      <div class="picker-types" id="dex-types"></div>
      <div class="picker-count" id="dex-count"></div>
    </div>
    <div id="dex-list" class="dex-list"></div>`;
  const tb=$("#dex-types");
  TYPES.forEach(t=>{ const b=el("button",{class:"tfilter",type:"button",style:`--c:${TYPE_COLOR[t]}`},t);
    b.addEventListener("click",()=>{ if(dexActive.has(t)){dexActive.delete(t);b.classList.remove("on");}else{dexActive.add(t);b.classList.add("on");} applyDex(); }); tb.appendChild(b); });
  $("#dex-search").addEventListener("input",applyDex);
  $("#dex-move").addEventListener("input",applyDex);
  $("#dex-sort").addEventListener("change",applyDex);
  dexBuilt=true; applyDex();
}
function applyDex(){
  const raw=($("#dex-search").value||"").trim(), q=zen2han(raw), qe=raw.toLowerCase();
  const mv=($("#dex-move").value||"").trim();
  const statKey=$("#dex-sort").value, idx=statKey==="total"?-1:+statKey;
  let rows=CHAMP.filter(e=>{
    const name=e[0], types=e[3]||[];
    const okName=!raw || zen2han(name).indexOf(q)>=0 || (qe && (e[1]||"").toLowerCase().indexOf(qe)>=0);
    const okType=!dexActive.size || [...dexActive].every(t=>types.includes(t));
    const okMove=!mv || movesOf(name).some(m=>m.indexOf(mv)>=0);
    return okName&&okType&&okMove;
  });
  const val=e=> idx<0 ? e[2].reduce((a,b)=>a+b,0) : e[2][idx];
  rows.sort((a,b)=> val(b)-val(a));
  $("#dex-count").textContent=`${rows.length} 体`;
  $("#dex-list").innerHTML = rows.length ? rows.map((e,i)=>{
    const name=e[0], st=e[2], tot=st.reduce((a,b)=>a+b,0);
    const cells=BS_KEYS.map((K,j)=>`<span class="bs${j===idx?' hi':''}"><b>${K}</b>${st[j]}</span>`).join("");
    return `<div class="dex-row"><span class="rk">${i+1}</span>${pokeImgHTML(name,"width:40px;height:40px")}
      <div class="dx-main"><div class="nm">${esc(name)} ${typePillsHTML(e[3])}</div>
      <div class="base-line">${cells}<span class="bst${idx<0?' hi':''}">合計${tot}</span></div></div></div>`;
  }).join("") : `<div class="empty">該当なし</div>`;
}

/* ============ 設定モーダル ============ */
function settingsModal(){
  const box=el("div");
  const info=el("div",{class:"callout",html:
    `データ件数: パーティ ${state.parties.length} / 対戦 ${state.matches.length}<br>
     使用率データ: ${USAGE_LIST.length}体 (${esc(window.USAGE_SRC||"usage.js")})<br>
     使用可能ポケモン: ${ALL_NAMES.length}体 (champdata)`});
  box.appendChild(info);
  box.appendChild(field("データ書き出し(バックアップ)",
    el("button",{class:"ghost",style:"width:100%",onclick:()=>{
      const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
      const a=el("a",{href:URL.createObjectURL(blob),download:`pcl-backup-${todayISO()}.json`}); a.click();
    }},"JSONをダウンロード")));
  const fileIn=el("input",{type:"file",accept:"application/json"});
  fileIn.addEventListener("change",e=>{
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader(); r.onload=()=>{ try{ const d=JSON.parse(r.result);
      if(d.parties&&d.matches){ if(confirm("現在のデータを読み込んだ内容で置き換えますか？")){ state=d; state.settings=state.settings||{}; save(); closeModal(); showTab("matches"); } }
      else alert("形式が違います。"); }catch(err){ alert("読み込み失敗: "+err.message); } };
    r.readAsText(f);
  });
  box.appendChild(field("データ読み込み(復元)", fileIn));
  box.appendChild(el("button",{class:"danger",style:"width:100%;margin-top:6px",onclick:()=>{
    if(confirm("全データ(パーティ・対戦記録)を削除します。元に戻せません。よろしいですか？")){ state={parties:[],matches:[],settings:state.settings}; save(); closeModal(); showTab("matches"); }
  }},"全データを削除"));
  openModal("設定・データ", box);
}
$("#btnSettings").addEventListener("click", settingsModal);

/* ============ フォーム部品 ============ */
function field(label, node){ const f=el("div",{class:"field"},[ el("label",{},label), node ]); return f; }
function fieldRow(pairs){ const f=el("div",{class:"field row"}); pairs.forEach(([l,n])=> f.appendChild(el("div",{},[el("label",{},l),n]))); return f; }

/* ============ 起動 ============ */
function boot(){
  // ポケモン名の datalist（全タブ共通）
  if(!$("#dl-champ")){
    const dl=el("datalist",{id:"dl-champ"});
    ALL_NAMES.forEach(n=>dl.appendChild(el("option",{value:n})));
    document.body.appendChild(dl);
  }
  if(!$("#dl-item")){
    const di=el("datalist",{id:"dl-item"});
    ALL_ITEM_NAMES.forEach(n=>di.appendChild(el("option",{value:n})));
    document.body.appendChild(di);
  }
  if(!$("#dl-move")){
    const dm=el("datalist",{id:"dl-move"});
    Object.keys(moveByJp).forEach(n=>dm.appendChild(el("option",{value:n})));
    document.body.appendChild(dm);
  }
  $("#btnNewMatch").addEventListener("click", ()=>matchForm(null));
  $("#btnNewParty").addEventListener("click", ()=>partyEditor(null));
  $("#btnShare").addEventListener("click", shareApp);
  showTab("matches");
  // 自動アップデート（新バージョン配信を検知）
  checkUpdate(true);
  setInterval(()=>checkUpdate(false), 60000);
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) checkUpdate(false); });
  window.addEventListener("focus",()=>checkUpdate(false));
}

/* ============ 共有（LINE等） ============ */
const PUBLIC_URL="https://masaru-ai.github.io/pokemon-champions-log/";
function shareApp(){
  const data={ title:"ポケモンチャンピオンズ 対戦ログ", text:"対戦記録・ダメージ計算・AI構築提案アプリ", url:PUBLIC_URL };
  if(navigator.share){ navigator.share(data).catch(()=>{}); return; }
  // フォールバック：URLをコピーしてLINE共有ページを開く
  const u=encodeURIComponent(PUBLIC_URL);
  if(navigator.clipboard) navigator.clipboard.writeText(PUBLIC_URL).catch(()=>{});
  window.open("https://social-plugins.line.me/lineit/share?url="+u, "_blank");
  showToast("URLをコピーしました。LINE等に貼り付けて送れます");
}

/* ============ 自動アップデート ============ */
let _appVer=null;
async function checkUpdate(initial){
  try{
    const r=await fetch("version.json?t="+Date.now(),{cache:"no-store"}); if(!r.ok) return;
    const j=await r.json(); const v=j.v||"";
    if(initial){ _appVer=v; return; }
    if(_appVer && v && v!==_appVer){ onNewVersion(); }
  }catch(e){}
}
function onNewVersion(){
  // 入力中（モーダル/ピッカーが開いている）ならトースト通知、そうでなければ自動リロード
  const busy = $("#modal:not(.hidden)") || $("#pokePicker") || $("#movePicker") || $("#itemPicker");
  if(!busy){ location.reload(); return; }
  showToast("新しいバージョンがあります。タップで更新", ()=>location.reload());
}
function showToast(msg,onClick){
  let t=$("#toast"); if(!t){ t=el("div",{id:"toast",class:"toast"}); document.body.appendChild(t); }
  t.textContent=msg; t.classList.add("show");
  t.onclick=()=>{ t.classList.remove("show"); if(onClick) onClick(); };
}
boot();
