const $ = (selector, root = document) => root.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const safeUrl = value => {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? escapeHtml(url.href) : ''; } catch { return ''; }
};
const definitions = {
  exams: { title:'考試科目', values:{'NCP-AII':'NCP-AII','NCP-ARI':'NCP-ARI','NCP-GENL':'NCP-GENL'} },
  types: { title:'內容類型', values:{hardware:'硬體',software:'軟體',concept:'概念／方法',protocol:'協定／標準',tool:'指令／工具',operations:'部署／維運'} },
  topics: { title:'技術主題', values:{gpu:'GPU 架構',memory:'記憶體',networking:'網路互連',storage:'儲存',power:'電力',cooling:'散熱',cluster:'叢集管理',training:'模型訓練',finetuning:'微調',inference:'推論',rag:'檢索生成'} },
  products: {title:'產品／架構', advanced:true, values:{blackwell:'Blackwell Ultra',gb300:'GB300 NVL72',connectx:'ConnectX',tensorrt:'TensorRT'}},
  kind:{title:'內容來源類別',advanced:true,values:{exam:'認證詞彙',extra:'補充詞彙',extension:'技術延伸'}},
  review:{title:'審核狀態',advanced:true,values:{pending:'待核對',verified:'已核對'}}
};
// These proposals are isolated from the live Sheet until the review gate is approved.
const proposals = {
  'X-222': {types:['hardware'],topics:['gpu','networking','cooling'],products:['blackwell','gb300'],figure:'gb300.svg',label:'系統圖解',shortZh:'以 Blackwell Ultra GPU 與 Grace CPU 組成的液冷機櫃級系統，透過 NVLink 連結多顆 GPU。',shortEn:'A liquid-cooled, rack-scale system combining Blackwell Ultra GPUs, Grace CPUs and NVLink.'},
  'GENL-T141': {exams:['NCP-GENL','NCP-AII'],types:['hardware','protocol'],topics:['networking','gpu'],figure:'nvlink.svg',label:'互連圖解',shortZh:'NVLink 提供高速 GPU 互連；NVSwitch 交換晶片讓多顆 GPU 在同一 fabric 中互通。',shortEn:'NVLink connects GPUs at high bandwidth. NVSwitch connects multiple NVLinks into a GPU communication fabric.'},
  'GENL-T099': {types:['concept'],topics:['memory','inference'],figure:'kv-cache.svg',label:'流程圖解',shortZh:'保存先前 token 的 Key 與 Value，讓模型生成後續文字時重用已算過的狀態，減少重複運算。',shortEn:'Stores previous tokens’ keys and values so later decoding steps can reuse them instead of recomputing them.'},
  'X-001': {types:['protocol'],topics:['networking']},
  'X-014': {types:['hardware'],topics:['gpu','memory']},
  'X-018': {types:['hardware'],topics:['memory']},
  'X-021': {types:['software'],topics:['gpu']},
  'X-024': {types:['software','tool'],topics:['inference'],products:['tensorrt']},
  'X-055': {types:['concept'],topics:['training','inference']},
  'X-088': {types:['hardware','operations'],topics:['cooling']},
  'X-224': {types:['hardware'],topics:['networking'],products:['connectx','gb300']},
  'ARI-T001': {types:['hardware'],topics:['power']},
  'GENL-T168': {types:['concept'],topics:['memory','inference']}
};
let terms = [], currentTerm = null, searchTimer, scrollPosition = 0;
const defaults = () => ({q:'',letter:'',sort:'featured',view:'grid',page:1,size:24,language:'both',exams:[],types:[],topics:[],products:[],kind:[],review:[]});
let state = defaults();
const facets = Object.keys(definitions);
const labelFor = (dimension, key) => definitions[dimension]?.values[key] || key;
const termValues = (term, dimension) => dimension === 'kind' ? [term.kind] : dimension === 'review' ? [term.status] : term[dimension] || [];
const normalize = text => String(text).normalize('NFKC').toLocaleLowerCase().trim();
const initial = term => /^[a-z]/i.test(term.term) ? term.term[0].toUpperCase() : '#';
const isEnglish = () => state.language === 'en';
const shortMeaning = term => isEnglish() ? term.shortEn || term.meaningEn || term.meaningZh : term.shortZh || term.meaningZh || term.meaningEn;
const tagPairs = term => ['exams','types','topics','products'].flatMap(dimension => termValues(term,dimension).map(key => ({dimension,key,label:labelFor(dimension,key)})));
const indexHash = () => `#/${serialize() ? '?' + serialize() : ''}`;
const termHash = id => `#/term/${encodeURIComponent(id)}${serialize() ? '?' + serialize() : ''}`;

function serialize() {
  const params = new URLSearchParams();
  for (const [key,value] of Object.entries(state)) {
    const standard = defaults()[key];
    if (Array.isArray(value)) { if (value.length) params.set(key,value.join(',')); }
    else if (value !== standard) params.set(key,String(value));
  }
  return params.toString();
}
function readRoute() {
  const hash = location.hash.slice(1) || '/';
  const [path,query] = hash.split('?');
  const params = new URLSearchParams(query || '');
  state = defaults();
  state.q = (params.get('q') || '').slice(0,200);
  state.letter = /^[A-Z#]$/.test(params.get('letter') || '') ? params.get('letter') : '';
  state.sort = ['featured','az','updated'].includes(params.get('sort')) ? params.get('sort') : 'featured';
  state.view = params.get('view') === 'list' ? 'list' : 'grid';
  state.language = params.get('language') === 'en' ? 'en' : 'both';
  state.page = Math.max(1,Math.min(1000,Number.parseInt(params.get('page'),10) || 1));
  state.size = params.get('size') === '48' ? 48 : 24;
  for (const dimension of facets) state[dimension] = [...new Set((params.get(dimension)||'').split(',').filter(key => Object.hasOwn(definitions[dimension].values,key)))];
  let id = '';
  try { id = path.startsWith('/term/') ? decodeURIComponent(path.slice(6)) : ''; } catch { id = ''; }
  return id;
}
function searchScore(term) {
  const query = normalize(state.q);
  if (!query) return 0;
  const names = [term.term,term.termEn,term.keywordZh,...term.aliases].filter(Boolean).map(normalize);
  if (names.some(name => name === query)) return 100;
  if (names.some(name => name.startsWith(query))) return 80;
  if (names.some(name => name.includes(query))) return 60;
  return term.searchText.includes(query) ? 20 : -1;
}
function matches(term, omit = '') {
  if (searchScore(term) < 0) return false;
  if (omit !== 'letter' && state.letter && initial(term) !== state.letter) return false;
  return facets.every(dimension => dimension === omit || !state[dimension].length || state[dimension].some(key => termValues(term,dimension).includes(key)));
}
function selectedCount() { return facets.reduce((n,key) => n+state[key].length,0) + Boolean(state.letter); }
function sortedMatches() {
  return terms.filter(term => matches(term)).sort((a,b) => {
    if (state.q) { const rank = searchScore(b)-searchScore(a); if (rank) return rank; }
    if (state.sort === 'featured') { const rank = a.featured-b.featured; if (rank) return rank; }
    if (state.sort === 'updated') { const rank = (Date.parse(b.updatedAt)||0)-(Date.parse(a.updatedAt)||0); if (rank) return rank; }
    return a.term.localeCompare(b.term,'en',{sensitivity:'base',numeric:true});
  });
}
function updateUrl() { history.replaceState(null,'',currentTerm ? termHash(currentTerm) : indexHash()); }

function facetMarkup(prefix) {
  const letters = ['#',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const alphaTerms = terms.filter(term => matches(term,'letter'));
  const alphabet = `<section class="facet"><h3>A–Z 索引</h3><div class="alphabet" role="group" aria-label="依首字母篩選">${letters.map(letter => `<button type="button" data-letter="${letter}" aria-label="${letter === '#' ? '數字與特殊字元' : letter} 開頭" aria-pressed="${state.letter===letter}" ${!alphaTerms.some(term=>initial(term)===letter)&&state.letter!==letter?'disabled':''}>${letter}</button>`).join('')}</div></section>`;
  return alphabet + facets.map(dimension => {
    const definition = definitions[dimension];
    const possible = terms.filter(term => matches(term,dimension));
    const choices = Object.entries(definition.values).map(([key,label]) => {
      const count = possible.filter(term => termValues(term,dimension).includes(key)).length;
      const checked = state[dimension].includes(key);
      return `<label class="facet-option"><input id="${prefix}-${dimension}-${key}" type="checkbox" data-dimension="${dimension}" value="${key}" ${checked?'checked':''} ${!count&&!checked?'disabled':''}><span>${escapeHtml(label)}</span><span class="facet-count">${count}</span></label>`;
    }).join('');
    return definition.advanced ? `<details class="facet" data-facet="${dimension}" ${state[dimension].length?'open':''}><summary>${definition.title}</summary><div class="facet-options">${choices}</div></details>` : `<section class="facet"><h3>${definition.title}</h3><div class="facet-options">${choices}</div></section>`;
  }).join('');
}
function renderFacets() {
  const focusId = document.activeElement?.id;
  for (const [id,prefix] of [['desktop-facets','d'],['mobile-facets','m']]) {
    const open = [...document.querySelectorAll(`#${id} details[open]`)].map(el=>el.dataset.facet);
    $(`#${id}`).innerHTML = facetMarkup(prefix);
    for (const dimension of open) $(`#${id} details[data-facet="${dimension}"]`).open = true;
  }
  if (focusId && document.getElementById(focusId)) document.getElementById(focusId).focus({preventScroll:true});
  $('#filter-count').textContent = selectedCount() || '';
}
function cardMarkup(term) {
  const tags = tagPairs(term);
  const category = tags.length ? tags.slice(0,3).map(tag=>escapeHtml(tag.label)).join(' / ') + (tags.length>3?` <span class="tag-extra">＋${tags.length-3}</span>`:'') : escapeHtml(labelFor('kind',term.kind));
  return `<article class="term-card">${term.figure?`<div class="card-figure"><img src="assets/${term.figure}" width="720" height="400" alt="" loading="lazy"><span class="figure-label">${term.label} ↗</span></div>`:''}<div class="card-body"><p class="card-category">${category}</p><h3><a class="card-title" href="${escapeHtml(termHash(term.id))}">${escapeHtml(term.term)}</a></h3>${!isEnglish()?`<p class="card-zh">${escapeHtml(term.keywordZh)}</p>`:''}<p class="card-description">${escapeHtml(shortMeaning(term))}</p><div class="card-foot"><span>${term.status==='verified'?'已核對':'待核對'}${term.figure?' · 圖文示範':''}</span><span class="arrow" aria-hidden="true">↗</span></div></div></article>`;
}
function renderResults() {
  const results = sortedMatches(), pages = Math.max(1,Math.ceil(results.length/state.size));
  state.page = Math.min(state.page,pages);
  const start = (state.page-1)*state.size;
  $('#total-count').textContent = terms.length;
  $('#result-count').textContent = `${results.length} 個詞彙`;
  $('#apply-filters').textContent = `顯示 ${results.length} 個詞彙`;
  $('#results').className = `term-grid${state.view==='list'?' list-view':''}`;
  $('#results').innerHTML = results.length ? results.slice(start,start+state.size).map(cardMarkup).join('') : `<div class="empty-state"><h3>沒有符合條件的詞彙</h3><p>試試其他關鍵字，或移除部分篩選條件。</p><button class="primary-button reset-all" type="button">清除所有條件</button></div>`;
  const chips = facets.flatMap(dimension => state[dimension].map(key=>({dimension,key,label:labelFor(dimension,key)})));
  if (state.letter) chips.unshift({dimension:'letter',key:state.letter,label:`首字母 ${state.letter}`});
  if (state.q) chips.unshift({dimension:'q',key:state.q,label:`搜尋：${state.q}`});
  $('#selected-filters').innerHTML = chips.map(chip=>`<button class="filter-chip" data-remove="${chip.dimension}" data-key="${escapeHtml(chip.key)}" type="button" aria-label="移除${escapeHtml(chip.label)}">${escapeHtml(chip.label)}<span aria-hidden="true">×</span></button>`).join('')+(chips.length?'<button class="text-button reset-all" type="button">清除全部</button>':'');
  document.querySelectorAll('[data-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===state.view)));
  const buttons = [];
  for (let page=1;page<=pages;page++) if (page===1 || page===pages || Math.abs(page-state.page)<=1) buttons.push(page);
  let last = 0;
  const pageButtons = buttons.map(page=>{const gap=page-last>1?'<span class="ellipsis" aria-hidden="true">…</span>':'';last=page;return `${gap}<button type="button" data-page="${page}" aria-label="第 ${page} 頁" ${page===state.page?'aria-current="page"':''}>${page}</button>`;}).join('');
  $('#pagination').innerHTML = `<div class="page-info"><label>每頁 <select id="page-size"><option value="24" ${state.size===24?'selected':''}>24</option><option value="48" ${state.size===48?'selected':''}>48</option></select></label><span>${results.length?start+1:0}–${Math.min(start+state.size,results.length)} / ${results.length}</span></div><nav class="page-buttons" aria-label="詞彙分頁"><button type="button" data-page="${state.page-1}" aria-label="上一頁" ${state.page===1?'disabled':''}>←</button>${pageButtons}<button type="button" data-page="${state.page+1}" aria-label="下一頁" ${state.page===pages?'disabled':''}>→</button></nav>`;
  updateUrl();
}
function refresh() {
  for (const input of [$('#search'),$('#mobile-search')]) if (input.value!==state.q) input.value=state.q;
  $('#sort').value=state.sort; $('#language').value=state.language;
  renderFacets(); renderResults();
}
const section = (id,title,content) => ({id,title,content});
const sourceLink = (url,label) => `<a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ↗</a>`;
function figure(src,title,caption,official=false) {
  return `<figure class="article-figure${official?' official-figure':''}"><button type="button" class="figure-button" data-image="${escapeHtml(src)}" data-title="${escapeHtml(title)}" data-caption="${escapeHtml(caption.replace(/<[^>]*>/g,''))}" aria-label="放大：${escapeHtml(title)}"><img src="${escapeHtml(src)}" alt="${escapeHtml(title)}" loading="lazy"><span class="zoom-label">放大檢視 ↗</span></button><figcaption>${caption}</figcaption></figure>`;
}
function articleFor(term) {
  const docs='https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html';
  const gbProduct='https://www.nvidia.com/en-us/data-center/gb300-nvl72/';
  const nvProduct='https://www.nvidia.com/en-us/data-center/nvlink/';
  const kvBlog='https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/';
  if (term.id==='X-222') return {
    scope:'GB300 NVL72 · NVIDIA Enterprise Reference Architecture',
    sections:[
      section('overview','什麼是 GB300 NVL72？',`<p class="definition-callout">將 GPU、CPU 與高速互連整合到機櫃尺度，為大型 AI 工作負載提供運算平台。</p><p>這個液冷系統結合 72 顆 Blackwell Ultra GPU 與 36 顆 Grace CPU。閱讀硬體圖時，先區分「整座機櫃」與其中的「compute tray」。</p><div class="fact-strip"><div><strong>72</strong><span>Blackwell Ultra GPU</span></div><div><strong>36</strong><span>Grace CPU</span></div><div><strong>NVLink 5</strong><span>GPU 互連世代</span></div></div>`),
      section('diagram','從系統到 compute tray',figure('assets/gb300.svg','GB300 NVL72：機櫃、compute tray 與 GPU 的層級示意','自製層級示意，依 NVIDIA 參考架構整理；非實體位置、佈線或尺寸圖。')+`<p>下圖是官方 compute tray 的邏輯設計。CPU、GPU、網路與儲存連接都在同一張圖呈現；它描述連接關係，不代表元件在主機板上的實際位置。</p>`+figure('assets/gb300-compute-tray-official.png','NVIDIA 官方 GB300 compute tray 邏輯圖：GPU、CPU、ConnectX-8、DPU 與儲存的連接','來源：'+sourceLink(docs+'#id3','NVIDIA · System Hardware & Components，Figure 3')+'。官方原圖；適用該文件的參考配置，檢視日期 2026-11-18。',true)),
      section('understand','閱讀圖解時，先分清層級',`<ul><li><strong>Rack：</strong>整座機櫃的系統範圍。</li><li><strong>Compute tray：</strong>參考架構中的單個運算 tray 含 4 顆 GPU 與 2 顆 CPU。</li><li><strong>Logical diagram：</strong>用來理解連接；實際拆裝或佈線應查對應 OEM 文件。</li></ul><p>正式內容將再補特定型號的機櫃正面配置與 tray 俯視圖，各自標示來源與版本。</p>`),
      section('learning','學習時可以問自己',`<div class="learning-note"><h3>先看系統，再看元件</h3><p>你看到的圖是在描述機櫃、tray，還是元件之間的邏輯連接？圖上的線代表哪一種介面？</p><p>本例尚未新增考試科目標籤；待考綱與內容關聯核對後設定。</p></div>`)
    ], related:['GENL-T141','X-224','X-088'], sources:[[gbProduct,'NVIDIA GB300 NVL72 · 產品概覽'],[docs,'NVIDIA Enterprise Reference Architecture · System Hardware & Components']]
  };
  if (term.id==='GENL-T141') return {
    scope:'NVLink 與 NVSwitch · 概念示意，不指定實體拓撲',
    sections:[
      section('overview','什麼是 NVLink 與 NVSwitch？',`<p class="definition-callout">讓多顆 GPU 高速交換資料的互連與交換技術。</p><p>NVLink 是高速 GPU 互連技術；NVSwitch 交換晶片連接多條 NVLink，形成多 GPU 通訊 fabric。</p>`),
      section('diagram','從連線到交換網路',figure('assets/nvlink.svg','四顆示意 GPU 經過 NVSwitch fabric 相連','自製概念圖，依 '+sourceLink(nvProduct,'NVIDIA NVLink 官方說明')+' 整理。線條不表示實際 link 數量；不是特定設備的佈線圖。')),
      section('understand','為什麼要分清互連世代？',`<p>不同世代與平台的連線速率、規模及配置不同。閱讀規格時，要同時確認 NVLink 世代、GPU 型號，以及數字指的是單顆 GPU 還是整個系統。</p><p>GB300 NVL72 與目前官方頁面介紹的其他平台不能直接共用同一組規格。</p>`),
      section('learning','學習時可以問自己',`<div class="learning-note"><h3>NVLink 與 NVSwitch 分別做什麼？</h3><p>試著用「互連」與「交換 fabric」解釋兩者的角色，再說明為什麼不能把某一代的頻寬當成通用數字。</p></div>`)
    ],related:['X-222','X-001','X-018'],sources:[[nvProduct,'NVIDIA NVLink and NVLink Switch · 概念與世代規格'],[docs,'GB300 NVL72 · 平台適用範圍']]
  };
  if (term.id==='GENL-T099') return {
    scope:'自迴歸 LLM 推論 · KV Cache 概念',
    sections:[
      section('overview','什麼是 KV Cache？',`<p class="definition-callout">把已處理 token 的 Key 與 Value 留下來，供後續生成步驟重用。</p><p>Prefill 處理輸入 token；decode 逐步生成後續 token。快取歷史 K/V 可減少重複計算，但也會占用記憶體。</p>`),
      section('diagram','一邊生成，一邊累積快取',figure('assets/kv-cache.svg','Prefill 建立歷史 K/V，decode 重用快取並加入新 token 的 K/V','自製流程示意，依 '+sourceLink(kvBlog,'NVIDIA · Inference Optimization')+' 整理；以概念流程說明，非特定引擎的記憶體配置。')),
      section('understand','速度與記憶體的取捨',`<p>較長的序列與較大的 batch 會增加 KV Cache 的記憶體需求。因此推論最佳化除了看運算速度，也要考慮可容納的上下文與請求數。</p><p>KV Cache 與跨請求重用前綴的 Prefix Caching 是相關但不同的概念。</p>`),
      section('learning','學習時可以問自己',`<div class="learning-note"><h3>快取省下什麼，又付出什麼？</h3><p>說明重用歷史 K/V 的目的，並解釋為什麼上下文變長會影響記憶體需求。</p></div>`)
    ],related:['GENL-T168','X-018','X-055'],sources:[[kvBlog,'NVIDIA Technical Blog · Mastering LLM Techniques: Inference Optimization']]
  };
  return {scope:term.termEn || term.term,sections:[section('overview','詞彙說明',`<p class="definition-callout">${escapeHtml(shortMeaning(term))}</p>${term.note?`<p>${escapeHtml(term.note)}</p>`:''}<p class="basic-note">此詞目前使用現有短定義。圖文模板確認後，會依學習需求逐批補充詳解。</p>`)],related:[],sources:term.officialUrl?[[term.officialUrl,'現有詞條參考來源（內容待核對）']]:[]};
}
function showDetail(id) {
  const term = terms.find(item=>item.id===id);
  $('#index-page').hidden=true; $('#detail-page').hidden=false;
  if (!term) {
    $('#detail-page').innerHTML=`<div class="wrap load-error"><h1>找不到這個詞彙</h1><p>此 ID 可能已停用或不在目前資料中。</p><a class="primary-button back-index" href="${escapeHtml(indexHash())}">返回詞彙庫</a></div>`;
    document.title='找不到詞彙 · NCP Learning'; return;
  }
  const article=articleFor(term), tags=tagPairs(term);
  const sections=[...article.sections,section('related','相關詞彙',''),section('sources','參考來源','')].filter(item=>item.id!=='related'||article.related.some(related=>terms.some(t=>t.id===related)));
  const toc=sections.map(item=>`<a href="#section-${item.id}" data-section="${item.id}">${item.title}</a>`).join('');
  const html=sections.map(item=>{
    let content=item.content;
    if (item.id==='related') content=`<div class="related-links">${article.related.map(related=>terms.find(t=>t.id===related)).filter(Boolean).map(t=>`<a href="${escapeHtml(termHash(t.id))}">${escapeHtml(t.term)} <span>${escapeHtml(t.keywordZh)} ↗</span></a>`).join('')}</div>`;
    if (item.id==='sources') content=article.sources.length?`<ol class="source-list">${article.sources.map(([url,label])=>`<li>${sourceLink(url,label)}</li>`).join('')}</ol><p class="scope-line">來源檢視日期：2026-11-18。示範長文尚未完成正式逐詞審核。</p>`:'<p class="basic-note">目前沒有已收錄的參考來源。</p>';
    return `<section id="section-${item.id}" aria-labelledby="heading-${item.id}"><h2 id="heading-${item.id}">${item.title}</h2>${content}</section>`;
  }).join('');
  $('#detail-page').innerHTML=`<div class="breadcrumbs wrap"><a class="back-index" href="${escapeHtml(indexHash())}">專業詞彙庫</a><span aria-hidden="true">/</span><span>${escapeHtml(term.term)}</span></div><header class="detail-heading"><div class="wrap"><div><p class="eyebrow">${term.figure?'ILLUSTRATED GLOSSARY':'TECHNICAL GLOSSARY'}</p><h1 tabindex="-1">${escapeHtml(term.term)}</h1><p class="detail-zh">${escapeHtml(isEnglish()?term.termEn:term.keywordZh)}</p><p class="detail-summary">${escapeHtml(shortMeaning(term))}</p><div class="detail-tags">${tags.map(tag=>`<button type="button" data-tag-dimension="${tag.dimension}" data-tag-key="${tag.key}" aria-label="查看${escapeHtml(tag.label)}相關詞彙">${escapeHtml(tag.label)}</button>`).join('')}</div><p class="detail-meta">${term.status==='verified'?'已核對':'待核對'} · ${escapeHtml(labelFor('kind',term.kind))} · ${escapeHtml(term.id)}${term.aliases.length?' · 別名：'+escapeHtml(term.aliases.join('、')):''}</p></div><div class="detail-actions"><label><span class="sr-only">顯示語言</span><select id="detail-language"><option value="both" ${!isEnglish()?'selected':''}>中英對照</option><option value="en" ${isEnglish()?'selected':''}>English</option></select></label><button type="button" id="copy-link">複製連結</button></div></div></header><div class="article-layout wrap"><aside class="article-toc" aria-label="文章目錄"><p>本頁內容</p><nav>${toc}</nav><a class="toc-back back-index" href="${escapeHtml(indexHash())}">← 返回詞彙庫</a></aside><article class="article-content"><div class="article-notice">${term.figure?'圖文版型示範':'基本詞條預覽'} · ${escapeHtml(article.scope)}<br>新增分類為提案；此頁未改變正式詞條的審核狀態。${isEnglish()?' 此示範詳解目前提供繁體中文，英文摘要如上。':''}</div><details class="article-mobile-toc"><summary>本頁內容</summary><nav>${toc}</nav></details>${!isEnglish()&&term.meaningEn?`<details><summary>閱讀英文摘要 · English summary</summary><p lang="en">${escapeHtml(term.shortEn||term.meaningEn)}</p></details>`:''}${html}</article></div>`;
  document.title=`${term.term} · 專業詞彙庫`;
}
function route() {
  const previous=currentTerm;
  currentTerm=readRoute();
  if (currentTerm) showDetail(currentTerm);
  else { $('#detail-page').hidden=true;$('#index-page').hidden=false;refresh();document.title='專業詞彙庫 · NCP Learning'; }
  if (currentTerm || previous) requestAnimationFrame(()=>{
    if(currentTerm){window.scrollTo(0,0);$('#detail-page h1')?.focus({preventScroll:true});}
    else window.scrollTo(0,scrollPosition);
  });
}
function reset() { const language=state.language,view=state.view;state=defaults();state.language=language;state.view=view;refresh(); }

document.addEventListener('input',event=>{
  if (!['search','mobile-search'].includes(event.target.id)) return;
  clearTimeout(searchTimer);
  state.q=event.target.value;state.page=1;
  searchTimer=setTimeout(refresh,120);
});
document.addEventListener('change',event=>{
  clearTimeout(searchTimer);
  const element=event.target;
  if (element.dataset.dimension) {
    const dimension=element.dataset.dimension;
    state[dimension]=element.checked?[...state[dimension],element.value]:state[dimension].filter(key=>key!==element.value);
    state.page=1;refresh();
  } else if (element.id==='sort') {state.sort=element.value;state.page=1;refresh();}
  else if (element.id==='page-size') {state.size=Number(element.value);state.page=1;refresh();}
  else if (['language','detail-language'].includes(element.id)) {state.language=element.value;updateUrl();currentTerm?showDetail(currentTerm):refresh();}
});
document.addEventListener('click',event=>{
  const button=event.target.closest('button'), link=event.target.closest('a');
  if (link?.classList.contains('card-title')) scrollPosition=window.scrollY;
  if (link?.dataset.section) {event.preventDefault();const target=$(`#section-${link.dataset.section}`);target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});const heading=$('h2',target);heading.tabIndex=-1;heading.focus({preventScroll:true});}
  if (!button) return;
  clearTimeout(searchTimer);
  if (button.dataset.close) document.getElementById(button.dataset.close).close();
  else if (button.classList.contains('mapping-open')) $('#mapping-dialog').showModal();
  else if (button.id==='open-filters') $('#filter-dialog').showModal();
  else if (button.classList.contains('reset-all')) reset();
  else if (button.dataset.view) {state.view=button.dataset.view;renderResults();}
  else if (button.dataset.letter) {state.letter=state.letter===button.dataset.letter?'':button.dataset.letter;state.page=1;refresh();}
  else if (button.dataset.remove) {const dimension=button.dataset.remove;if(['q','letter'].includes(dimension)) state[dimension]='';else state[dimension]=state[dimension].filter(key=>key!==button.dataset.key);state.page=1;refresh();}
  else if (button.dataset.page) {state.page=Number(button.dataset.page);renderResults();$('#explore').scrollIntoView({behavior:'instant'});}
  else if (button.dataset.tagDimension) {const language=state.language;state=defaults();state.language=language;state[button.dataset.tagDimension]=[button.dataset.tagKey];scrollPosition=0;location.hash=indexHash();}
  else if (button.dataset.image) {$('#image-title').textContent=button.dataset.title;$('#image-caption').textContent=button.dataset.caption;$('#enlarged-image').src=button.dataset.image;$('#enlarged-image').alt=button.dataset.title;$('#image-dialog').showModal();}
  else if (button.id==='copy-link') {
    navigator.clipboard.writeText(location.href).then(()=>{button.textContent='連結已複製';setTimeout(()=>button.textContent='複製連結',1800);}).catch(()=>{button.textContent='請複製瀏覽器網址';});
  }
});
window.addEventListener('hashchange',()=>{clearTimeout(searchTimer);route();});

try {
  const response=await fetch('../../data/terminology.json',{cache:'no-cache'});
  if(!response.ok) throw new Error(`HTTP ${response.status}`);
  const data=await response.json();
  if(!Array.isArray(data.items)) throw new Error('詞彙資料格式不符');
  const featured=['X-222','GENL-T141','GENL-T099',...Object.keys(proposals).filter(id=>!['X-222','GENL-T141','GENL-T099'].includes(id))];
  terms=data.items.filter(term=>term.status!=='retired'&&term.subjectEnabled!==false).map(term=>{
    const proposal=proposals[term.id]||{};
    const item={...term,aliases:term.aliases||[],exams:term.track?[`NCP-${term.track}`]:[],types:[],topics:[],products:[],...proposal,featured:featured.includes(term.id)?featured.indexOf(term.id):1000};
    item.searchText=normalize([term.term,term.termEn,term.keywordZh,term.meaningEn,term.meaningZh,proposal.shortZh,proposal.shortEn,...item.aliases,...tagPairs(item).map(tag=>tag.label)].join(' '));
    return item;
  });
  route();
} catch(error) {
  $('#index-page').hidden=true;$('#load-error').hidden=false;
  $('#load-error').innerHTML=`<h1>詞彙資料暫時無法載入</h1><p>請確認本機網站服務與 terminology.json 可用，再重新整理。</p><p>${escapeHtml(error.message)}</p>`;
  console.error('Glossary preview:',error);
}
