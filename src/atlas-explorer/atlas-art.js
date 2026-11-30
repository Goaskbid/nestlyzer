/* Nestlyzer Atlas Art v1.0. Original vector primitives, no network, no fonts, no inferred geography.
 * Decorative material classes consume existing renderer classes only. They are not land-cover observations.
 * UMD for the existing browser bundle and dependency-free Node asset export/tests. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory();else root.NZAtlasArt=factory(); })(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
var PALETTE=['#d5d0af','#b7c5a1','#99b49a','#b6c3a5','#a8b0a3','#dfe5e2','#d3c49e','#c4c3a2','#7b9e8d','#93aaa0','#bccac1','#a1bbb0','#c9ccbf','#e1e9e6','#a8bca0'];
function rng(seed){var a=(seed|0)^0x6d2b79f5;return function(){a|=0;a=a+0x6d2b79f5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function poly(c,pts,fill,stroke,w){c.beginPath();pts.forEach(function(p,i){i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]);});c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=w||1;c.stroke();}}
function line(c,pts,color,w){c.beginPath();pts.forEach(function(p,i){i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]);});c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function ellipse(c,x,y,rx,ry,col){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=col;c.fill();}
function hex(c,r){c.beginPath();for(var j=0;j<6;j++){var a=(60*j-30)*Math.PI/180;var x=Math.cos(a)*r,y=Math.sin(a)*r;j?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();}
/* Soft engraved contours and variable stippling, not clip-art forests repeated in every hex. */
function material(c,type,seed,detail){
 var R=rng(seed),mount=type===3||type===4||type===5,cold=type===5||type===9||type===10||type===13,dry=type===6||type===7;
 c.save();c.lineCap='round';c.lineJoin='round';
 // Tiny pigment marks give texture without becoming pixels at high zoom.
 var n=detail===false?9:30;
 for(var i=0;i<n;i++){var x=(R()-.5)*150,y=(R()-.5)*160,rr=.35+R()*.65;ellipse(c,x,y,rr,rr*.75, i%3?'rgba(29,58,49,0.09)':'rgba(255,253,233,0.24)');}
 if(type===12){c.restore();return;}
 if(mount){
  var bx=(R()-.5)*16,by=(R()-.5)*12;
  // Topographic contour idiom. No invented summit, road, river or building footprint.
  for(var k=0;k<5;k++){var d=10+k*9;c.beginPath();c.moveTo(-66+bx,34+d*.20+by);c.bezierCurveTo(-33+bx,27-d*.55+by,-37+bx,-41-d*.18+by,-6+bx,-37-d*.32+by);c.bezierCurveTo(15+bx,-47-d*.05+by,33+bx,-d*.15+by,65+bx,-2+d*.4+by);c.strokeStyle=k%2?'rgba(249,246,231,0.46)':'rgba(64,75,65,0.22)';c.lineWidth=k%2?1.15:.8;c.stroke();}
  for(var j=0;j<7;j++){var xx=-25+j*8;line(c,[[xx,-20+j*2],[xx-5,4+j*3]],'rgba(60,69,66,.12)',.9);}
 }else if(dry){
  for(var k2=0;k2<4;k2++){var yy=-30+k2*22+(R()-.5)*10;c.beginPath();c.moveTo(-74,yy+8);c.bezierCurveTo(-40,yy-14,-12,yy+16,15,yy+1);c.bezierCurveTo(38,yy-12,52,yy-8,76,yy-4);c.strokeStyle=k2%2?'rgba(255,247,220,.36)':'rgba(112,94,61,.20)';c.lineWidth=1.2;c.stroke();}
 }else if(cold){
  for(var k3=0;k3<5;k3++){var xx=(R()-.5)*130,yy=(R()-.5)*130;line(c,[[xx-10,yy+2],[xx-3,yy-2],[xx+12,yy]],'rgba(251,253,248,.40)',1.3);}
 }else{
  // Organic fine hatching and clustered pigment suggest a material, not measured trees or farmland.
  var groups=type===8?6:4;
  for(var g=0;g<groups;g++){var cx=(R()-.5)*115,cy=(R()-.5)*120;
   for(var j2=0;j2<5;j2++){var px=cx+(R()-.5)*19,py=cy+(R()-.5)*15;ellipse(c,px,py,1+R()*1.6,.8+R()*1.3,'rgba(35,76,61,.17)');}
   c.beginPath();c.moveTo(cx-13,cy+8);c.quadraticCurveTo(cx,cy+2,cx+15,cy+7);c.strokeStyle='rgba(245,244,218,.22)';c.lineWidth=1.1;c.stroke();
  }
  if(type===0||type===11){for(var w=0;w<3;w++){var yy2=-18+w*17;c.beginPath();c.moveTo(-48,yy2);c.bezierCurveTo(-16,yy2-6,10,yy2+6,48,yy2);c.strokeStyle='rgba(52,100,108,.20)';c.lineWidth=1.1;c.stroke();}}
 }
 c.restore();
}
function block(c,x,y,w,h,roof,style){
 // Small aerial urban blocks with one consistent northwest light source.
 poly(c,[[x+2,y+3],[x+w+3,y+2],[x+w+3,y+h+4],[x+2,y+h+5]],'rgba(25,45,48,.16)');
 poly(c,[[x,y],[x+w,y-1],[x+w,y+h],[x,y+h+1]],'#f0ead8','#58675d',.65);
 poly(c,[[x+1,y],[x+w-1,y-1],[x+w-1,y+h-2],[x+1,y+h-1]],roof);
 if(style){line(c,[[x+2,y+h*.5],[x+w-2,y+h*.5]],'rgba(255,245,218,.6)',.8);}
}
function settlement(c,tier,variant){
 var R=rng(5933+variant*101+tier*911),counts=[4,7,12,18,25],n=counts[tier]||4;
 c.save();c.lineCap='round';c.lineJoin='round';
 // Informational symbol only: an abstract urban cluster, not a map of the place's streets.
 ellipse(c,0,5,55,37,'rgba(245,243,224,.18)');
 var roofs=['#a86d50','#c4aa7d','#708b8d','#b9ae8c','#8e9d8a'];
 var spots=[[-29,-25],[-7,-28],[19,-24],[35,-4],[15,17],[-11,22],[-34,9],[-46,-10],[-7,-7],[13,-4],[-27,-6],[37,19],[-45,28],[0,40],[41,-27],[55,9],[-52,-29],[23,37],[-19,-42],[3,-44],[-60,5],[48,32],[-29,35],[25,-43],[0,8]];
 for(var i=0;i<n;i++){var p=spots[(i+variant%3)%spots.length],x=p[0]+(R()-.5)*3,y=p[1]+(R()-.5)*3,w=11+R()*5,h=8+R()*5;
  if(tier>=3&&i%5===0){w=15;h=12;}block(c,x-w/2,y-h/2,w,h,roofs[(i+variant)%roofs.length],i%3===0);
 }
 // Small negative-space square strengthens silhouette without fanciful skyscrapers.
 if(tier>=2){ellipse(c,2,9,5,4,'#e7ddbd');ellipse(c,2,9,1.2,1,'#75948e');}
 for(var q=0;q<5;q++){var a=q*1.256+variant*.43,xx=Math.cos(a)*53,yy=Math.sin(a)*35;ellipse(c,xx+1,yy+2,4,3,'rgba(24,58,41,.14)');ellipse(c,xx,yy,3.6,3.5,'#627e66');ellipse(c,xx-1,yy-1,2.1,2,'#8ca181');}
 c.restore();
}
function tierFor(pop,density){if(!Number.isFinite(pop)||pop<0)return 0;return pop>=500000?4:pop>=100000?3:pop>=20000?2:pop>=2000?1:0;}
function drawSettlement(c,x,y,size,pop,density,seed){
 var tier=tierFor(pop,density);c.save();c.translate(x,y);
 // Compact zoom-dependent silhouettes: visual tier is ordinal, not building counts.
 if(size<10){ellipse(c,0,0,Math.max(1.6,size*.23),Math.max(1.6,size*.23),'#f3edd9');c.beginPath();c.arc(0,0,Math.max(1.6,size*.23),0,Math.PI*2);c.strokeStyle='#4d675e';c.lineWidth=.8;c.stroke();}
 else{var span=Math.min(98,Math.max(17,size*(1.45+tier*.08)));c.scale(span/150,span/150);settlement(c,tier,Math.floor(seed*65535)%8);}
 c.restore();
}
function drawMaterial(c,x,y,r,type,seed){if(r<10)return;c.save();c.translate(x,y);c.scale(r/100,r/100);hex(c,99);c.clip();material(c,type,Math.floor(seed*65535),r>26);c.restore();}
return Object.freeze({version:'1.0.0',palette:PALETTE,random:rng,hex:hex,material:material,settlement:settlement,tierFor:tierFor,drawMaterial:drawMaterial,drawSettlement:drawSettlement});
});
