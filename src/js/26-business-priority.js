/* Pure business-priority contract. Works in Node tests and the browser. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.NZBusinessPriority=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
/* r38 (owner: "allow for bespoke b2b profile generator"): a bespoke base (profiles with 'bespoke') also takes the visitor's
   own must-haves, each from the base's mustOptions list, with a value inside that option's range. */
function mustFrom(base,must){
 if(must==null)return base.bespoke?[]:null;
 if(!base.bespoke)throw Error('Must-haves can only be chosen on a bespoke site profile');
 if(!Array.isArray(must)||must.length>9)throw Error('Invalid must-haves');
 const opts=base.mustOptions||[],seen=new Set();
 return must.map(m=>{const o=opts.find(x=>x.k===m.k);const v=Number(m.v);
  if(!o||seen.has(m.k)||!Number.isFinite(v)||v<o.min||v>o.max)throw Error('Invalid must-have: '+m.k);seen.add(m.k);
  return {k:o.k,op:o.op,v:v,label:o.label.replace('{v}',v.toLocaleString('en-GB')),unit:o.unit};});
}
function create(profiles,baseId,weights,must){
 const base=profiles[baseId];
 if(!/^biz_/.test(baseId)||baseId==='biz_custom_fit'||!base||!base.business)throw Error('Select a standard business profile');
 if(!weights||typeof weights!=='object'||Array.isArray(weights))throw Error('Weights object required');
 const allowed=Object.keys(base.weights||{}),out=Object.create(null);let total=0;
 for(const [k,v] of Object.entries(weights)){
  if(!allowed.includes(k)||!Number.isFinite(v)||v<0||v>100)throw Error('Unknown or invalid business priority: '+k);
  out[k]=v;total+=v;
 }
 if(!(total>0)||!Number.isFinite(total))throw Error('At least one business priority must be positive');
 for(const k of allowed)if(!(k in out))out[k]=0;
 const p=clone(base);
 delete p.weightsV1;
 p.name='My business priorities';p.business=true;p.weights=Object.assign({},out);p.custom=true;p.baseProfile=baseId;
 const mu=mustFrom(base,must);
 if(base.bespoke){p.name='My bespoke site profile';p.must=mu;p.desc='A bespoke '+base.name.replace(/^Bespoke /,'')+' profile: your own weights'+(mu.length?' and must-haves: '+mu.map(m=>m.label).join('; '):'; no must-haves chosen')+'.';}
 else p.desc='User-selected priorities based on '+base.name+'. Standard site requirements remain in force.';
 p.intro=p.desc;
 const res={version:1,baseProfile:baseId,weights:Object.assign({},out),profile:p};if(mu)res.must=mu.map(m=>({k:m.k,v:m.v}));return res;
}
function encode(x){const o={version:1,baseProfile:x.baseProfile,weights:x.weights};if(x.must)o.must=x.must;return JSON.stringify(o);}
function decode(profiles,s){
 if(typeof s!=='string'||s.length>8000)throw Error('Invalid shared business scenario');
 const x=JSON.parse(s);if(x.version!==1)throw Error('Unsupported scenario version');
 return create(profiles,x.baseProfile,x.weights,x.must);
}
return {create,encode,decode};
});
