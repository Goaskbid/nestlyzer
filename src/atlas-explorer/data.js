/* Atlas Explorer data adapter. Reuses the release decoder and scoring engine. No inferred observations. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.NZExplorerData=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const fin=Number.isFinite;
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const title=s=>String(s).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
// NZX-01: the same typed schema as the app decoder (src/js/00-core.js): these columns hold string-table positions, never measurements
const XTEXT=new Set('kg lake river port iport mport chem fin econ border metro land sea tz shore'.split(' '));
// NZX-02: stored in thousands of residents by build_reach.py; shown, filtered and exported as residents
const XSCALE={reach100k:1000,reach300k:1000};
const XLABEL={kg:'Climate zone',lake:'Nearest large lake',river:'Nearest river',port:'Nearest port',iport:'Nearest inland terminal',mport:'Nearest major seaport',chem:'Nearest chemical site',fin:'Nearest financial centre',border:'Nearest border',metro:'Metro centre',land:'Land',sea:'Sea',tz:'Time zone',shore:'Shore'};
const XINFO={alt:['Elevation','m','Geography'],relief:['Relief','m','Geography'],lake_km:['Distance to large lake','km','Nature'],river_km:['Distance to river','km','Nature'],rail_km:['Distance to railway','km','Mobility'],mway_km:['Distance to motorway','km','Mobility'],port_km:['Distance to port','km','Business'],cap_km:['Distance to capital','km','Mobility'],border_km:['Distance to border','km','Mobility'],metro_km:['Distance to metro centre','km','Mobility'],iport_km:['Distance to inland terminal','km','Business'],mport_km:['Distance to major seaport','km','Business'],chem_km:['Distance to chemical site','km','Business'],pop10:['Population within 10 km','residents','Demographics'],nb10:['Place neighbours within 10 km','places','Geography'],flat_pct:['Low-relief surroundings','%','Geography'],reach_pct:['Labour-market reach','%','Business'],uni_pct:['University reach','%','Education'],reach100k:['Residents within 100 km (straight line, place centres)','residents','Business'],reach300k:['Residents within 300 km (straight line, place centres)','residents','Business'],reach300_pct:['Wider reach','%','Business'],unitown_pct:['University-town reach','%','Education'],climate_s:['Climate proxy score','index','Climate'],climrisk_s:['Climate-risk proxy score','index','Climate'],dom150_pct:['Domestic catchment share','%','Business'],fin_s:['Finance role score','index','Business'],ins_s:['Insurance role score','index','Business'],fund_s:['Fund-management role score','index','Business'],com_s:['Commodity role score','index','Business'],cry_s:['Crypto role score','index','Business'],wlth_s:['Wealth-management role score','index','Business'],xb_s:['Cross-border role score','index','Business']};
async function json(url){
 const paths=/\.gz(?:\?|$)/.test(url)?[url]:[url.replace(/(\?|$)/,'.gz$1'),url];let error;
 for(const p of paths){try{const response=await fetch(p,{credentials:'same-origin'});if(!response.ok){error=new Error(p+' HTTP '+response.status);if(response.status===404)continue;throw error;}
 const b=await response.arrayBuffer(),a=new Uint8Array(b);let text;
 if(a[0]===31&&a[1]===139){if(typeof DecompressionStream==='function')text=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();else if(typeof nzGunzipText==='function')text=await nzGunzipText(b);else throw Error('This browser cannot decompress the data.');}else text=new TextDecoder().decode(b);
 return JSON.parse(text);}catch(e){error=e;if(!String(e.message).includes('404'))break;}}
 throw error||new Error('Data unavailable: '+url);
}
function distance(a,b){if(![a.lat,a.lon,b.lat,b.lon].every(fin))return null;const p=Math.PI/180,h=Math.sin((b.lat-a.lat)*p/2)**2+Math.cos(a.lat*p)*Math.cos(b.lat*p)*Math.sin((b.lon-a.lon)*p/2)**2;return 12742*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
function finiteRange(vals){const a=vals.filter(fin).sort((a,b)=>a-b);return a.length?{lo:a[0],hi:a[a.length-1],count:a.length,median:a[Math.floor(a.length/2)]}:null;}
function provenance(meta,f,cc,r){
 const o=f.by_country?.[cc]||{},sid=o.source_id||f.source_id,s=meta.sources?.[sid]||{};
 const lv=r?.factorLevel?.[f.id];const gran=lv===0?'place':lv===9?'national':lv===1?'large region':lv===2?'region':lv===3?(cc==='CH'?'canton':'district or county'):f.granularity||s.granularity||'support unresolved';
 const urls=[o.source_url,o.url,(!o.source_name||o.source_name===f.source_name)?f.source_url:null,(!o.source_name||o.source_name===f.source_name||o.source_id)?s.url:null].filter(Boolean).flatMap(x=>String(x).split(/\s+(?=https?:\/\/)/)).filter(u=>/^https?:\/\/[^\s]+$/.test(u));
 return {name:o.source_name||s.name||f.source_name||sid||'Source not specified',period:o.period||o.source_period||f.source_period||s.period||'Period not specified',level:gran,estimated:!!r?.factorEst?.[f.id],urls:[...new Set(urls)],method:o.methodology_note||f.methodology_note||'',description:o.dataset||f.description||''};
}
function hydrate(sh,x,decoder){
 const all=decoder.hydrate(sh);if(!x||!x.cols||!Array.isArray(x.strs))throw Error('Missing country supplement');
 for(const [k,v]of Object.entries(x.cols))if(!Array.isArray(v)||v.length!==all.length)throw Error('Misaligned supplement: '+k);
 const whole=new Set((sh.world?.whole||[]).map(String));
 all.forEach((r,i)=>{r.x={};for(const k in x.cols){const v=x.cols[k][i];if(v!=null)r.x[k]=XTEXT.has(k)?(typeof v==='number'?x.strs[v]:v):fin(v)&&XSCALE[k]?v*XSCALE[k]:v;}decoder.fixShore(r);r.whole=whole.has(String(r.oid));});
 return all.filter(r=>!r.superseded);
}
function contextFor(ctx,r){
 if(!ctx)return [];
 const geo=new Set((ctx.places?.[String(r.oid)]||[]).map(a=>a[0]));
 for(const [g,b]of Object.entries(ctx.regions||{}))if(Array.isArray(b)&&String(r[b[0]]||'')===String(b[1]))geo.add(g);
 return (ctx.records||[]).filter(o=>geo.has(o.source_geo_id)||o.source_geo_id==='ISO2:'+r.country);
}
function contextKey(o){return o.indicator_id+'|'+JSON.stringify(o.dimensions||{})+'|'+(o.reference_period||o.period||'')+'|'+(o.source_geo_level||'');}
// Context layers preserve source geography, unit, date and complete dimensions.
// Only explicit release bindings are accepted. Conflicting values for one place stay missing.
function contextLayers(ctx,records){
 if(!ctx?.records?.length)return [];
 const byOid=new Map(records.map(r=>[String(r.oid),r])),bound=new Map(),index=new Map(),groups=new Map();
 const bind=(g,r)=>{if(!bound.has(g))bound.set(g,new Map());bound.get(g).set(r.id,r);};
 for(const [oid,rel]of Object.entries(ctx.places||{})){const r=byOid.get(oid);if(r)for(const b of rel)bind(b[0],r);}
 for(const [g,b]of Object.entries(ctx.regions||{})){if(!Array.isArray(b))continue;const k=b[0];if(!index.has(k)){const m=new Map();for(const r of records){const v=String(r[k]??'');if(!m.has(v))m.set(v,[]);m.get(v).push(r);}index.set(k,m);}for(const r of index.get(k).get(String(b[1]))||[])bind(g,r);}
 if(records.length)for(const r of records)bind('ISO2:'+r.country,r);
 function sig(x){const sorted={};for(const k of Object.keys(x||{}).sort())sorted[k]=x[k];return JSON.stringify(sorted);}
 function hash(t){let a=2166136261,b=2246822519;for(let i=0;i<t.length;i++){a=Math.imul(a^t.charCodeAt(i),16777619);b=Math.imul(b^t.charCodeAt(i),3266489917);}return(a>>>0).toString(36)+(b>>>0).toString(36);}
 for(const o of ctx.records){if(!fin(o.value)||!bound.has(o.source_geo_id))continue;const dims=sig(o.dimensions),period=o.reference_period||o.period||'',scope=o.source_geo_level||'unspecified',key=[o.indicator_id,o.unit,period,scope,o.source_id,o.statistic,dims].join('|');let g=groups.get(key);if(!g){g={key,id:'context:'+hash(key),o,values:new Map(),observations:new Map(),conflicts:new Set()};groups.set(key,g);}
 for(const [id,r]of bound.get(o.source_geo_id)){if(g.values.has(id)&&g.values.get(id)!==o.value){g.conflicts.add(id);g.values.delete(id);g.observations.delete(id);}else if(!g.conflicts.has(id)){g.values.set(id,o.value);g.observations.set(id,o);}}}
 const ids=new Set(),out=[];for(const g of groups.values()){if(!g.values.size)continue;if(ids.has(g.id))throw Error('Context identifier collision');ids.add(g.id);const o=g.o,dim=Object.entries(o.dimensions||{}).filter(([k])=>!['classification_detail','employment_universe','vintage','occupation_key'].includes(k)).map(([k,v])=>title(k)+': '+v).join('; ');
 const label=(o.label||title(o.indicator_id))+(dim?' · '+dim:'')+' · '+(o.reference_period||o.period||'undated');out.push({id:g.id,label,group:'Source context · '+title(o.source_geo_level||'unspecified'),unit:o.unit||'not specified',context:true,get:r=>g.values.get(r.id),range:finiteRange([...g.values.values()]),count:g.values.size,conflicts:g.conflicts.size,source:r=>{const q=g.observations.get(r.id)||o;return{name:q.source_id||'Retained context source',period:q.reference_period||q.period||'Not specified',level:q.source_geo_level||'unspecified',estimated:(q.quality_flags||[]).some(x=>/estimate|proxy|model/i.test(x)),urls:q.source_url?[q.source_url]:[],description:q.label||q.indicator_id,method:'Published source area: '+(q.area_label||q.source_geo_id)+'. Dimensions: '+JSON.stringify(q.dimensions||{})+'. Context layer, never an input to scoring.'};}});}
 return out;
}
function catalogue(meta,records,x){
 const defs=[{id:'base:population',label:'Resident population',group:'People',unit:'residents',get:r=>fin(r.popNow)?r.popNow:r.population,source:r=>({name:'Release population series',period:r.popYear||'Reference year varies; see place page',level:'place',urls:[]})},
 {id:'base:density',label:'Population density',group:'People',unit:'residents/km²',get:r=>r.density,source:r=>({name:'Release density, with source geography',period:'See underlying population and area periods',level:'place',urls:[]})},
 {id:'base:area',label:'Administrative area',group:'Geography',unit:'km²',get:r=>r.area_km2,source:r=>({name:'Release municipal area',period:'Boundary vintage varies',level:'place',urls:[]})}];
 const keys=new Set(records.flatMap(r=>Object.keys(r.factorRaw||{})));
 for(const f of meta.factors){if(!keys.has(f.id))continue;defs.push({id:'factor:'+f.id,label:f.name,group:meta.categoryLabels?.[f.category]||title(f.category),unit:f.unit||'',factor:f,get:r=>r.factorRaw[f.id],score:r=>r.factorScores[f.id],source:r=>provenance(meta,f,r.country,r)});keys.delete(f.id);}
 for(const k of keys)defs.push({id:'factor:'+k,label:title(k),group:'Additional inputs',unit:'not specified',get:r=>r.factorRaw[k],source:()=>({name:'Additional release input; metadata not registered',period:'Not specified',level:'not specified',urls:[]})});
 for(const k of Object.keys(x.cols||{})){if(XTEXT.has(k)||!x.cols[k].some(fin))continue;const inf=XINFO[k]||[title(k),k.endsWith('_km')?'km':k.endsWith('_pct')?'%':'not specified','Additional context'];defs.push({id:'extra:'+k,label:inf[0],unit:inf[1],group:inf[2],get:r=>r.x[k],source:()=>({name:'Existing Nestlyzer geographic/context input',period:'Not specified in supplement',level:k.endsWith('_s')?'modelled proxy':'point-derived or contextual',urls:[],method:'Context only. A distance does not establish access, safety or travel time.'})});}
 // r26: Nature access, the app's display index (src/js/00-core.js natureAccess), never part of a Fit Score
 defs.push({id:'derived:nature',label:'Nature access (display index)',group:'Nature',unit:'index 0-100',get:r=>natureAccess(r)?.score,source:()=>({name:'Nestlyzer display index: water distance, green and open land share, relief',period:'Inputs keep their own periods',level:'place',urls:['/method/#nature-access'],method:'Mean of available parts (at least two); straight-line distances'})});
 defs.push(...contextLayers(x.ctx,records));
 for(const d of defs){if(d.range)continue;const values=records.map(d.get);d.range=finiteRange(values);d.count=d.range?.count||0;}
 return defs.filter(d=>d.count>0);
}
function encodeView(s){const out={v:1,country:s.country||'WORLD',field:s.field||'terrain',mode:s.mode==='score'?'score':'raw',profile:s.profile||'',panel:s.panel||'',selection:s.selection||null,pins:(s.pins||[]).slice(0,4),filters:s.filters||{},map:s.map||'',evidence:s.evidence||'all',category:s.category||''};return 'v='+encodeURIComponent(JSON.stringify(out));}
function decodeView(h){if(String(h).length>32000)throw Error('View link too long');let q=new URLSearchParams(String(h).replace(/^#/,''));if(!q.has('v'))return null;const s=JSON.parse(q.get('v'));if(s.v!==1||!s||typeof s!=='object')throw Error('Unsupported Atlas view');if(!/^(WORLD|[A-Z]{2})$/.test(s.country))throw Error('Invalid country');if(s.pins&&!Array.isArray(s.pins))throw Error('Invalid pins');return s;}
function csvCell(v){let s=v==null?'':String(v);if(/^[=+@\t\r]/.test(s)||(/^\D*-/.test(s)&&!Number.isFinite(Number(s))))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function dataCSV(records,field,meta,mode='raw'){return [['id','place','country','latitude','longitude','field','value','unit','scope','period','source','estimated','aggregate_parent'].map(csvCell).join(','),...records.map(r=>{const p=field.source(r),v=mode==='score'&&field.score?field.score(r):field.get(r);return [r.id,r.name,r.country,r.lat,r.lon,field.label,fin(v)?v:null,mode==='score'?'0-100 within country':field.unit,p.level,p.period,p.name,p.estimated?'yes':'no',r.whole?'yes':'no'].map(csvCell).join(',');})].join('\r\n');}
// a typed dossier value: names as text, structured records as short readable text, never as a measure
function textValue(k,v){if(Array.isArray(v))return v.join(', ');if(typeof v==='string'&&/^[\[{]/.test(v)){try{const o=JSON.parse(v);return Array.isArray(o)?o.map(x=>typeof x==='object'?Object.values(x).join(' '):x).join(', '):Object.entries(o).map(([a,b])=>a.replace(/_/g,' ')+': '+(typeof b==='object'?JSON.stringify(b):b)).join('; ');}catch{return v;}}return String(v);}
function natureAccess(r){const x=r.x||{},f=r.factorRaw||{},parts=[];const w=[f.geo_coast_km,x.lake_km,x.river_km].filter(fin);if(w.length){const wk=Math.min(...w),B=[[0,100],[2,95],[5,80],[10,60],[25,30],[50,10],[80,0]];let ws=0;for(let i=1;i<B.length;i++)if(wk<=B[i][0]){ws=B[i-1][1]+(B[i][1]-B[i-1][1])*(wk-B[i-1][0])/(B[i][0]-B[i-1][0]);break;}parts.push(ws);}if(fin(f.green_open_land_share))parts.push(Math.max(0,Math.min(100,f.green_open_land_share)));if(fin(x.relief))parts.push(Math.max(0,Math.min(100,x.relief/8)));return parts.length<2?null:{score:Math.round(parts.reduce((a,b)=>a+b,0)/parts.length)};}
return Object.freeze({natureAccess,XTEXT,XSCALE,XLABEL,textValue,json,hydrate,catalogue,contextLayers,provenance,contextFor,contextKey,finiteRange,distance,escape,normalize,title,encodeView,decodeView,csvCell,dataCSV});
});
