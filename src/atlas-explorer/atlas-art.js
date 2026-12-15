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
/* r26 (owner: "more beautiful hexagon textures, more variety per type"): each landscape class has four hand-drawn motifs,
   chosen per cell. Every motif is drawn once into a small sprite and reused, so the richer map costs no frame time.
   They stay decorative: drawn from the map style class, never from measured land cover. */
function crown(c,x,y,r,col,hi){ellipse(c,x+r*.2,y+r*.25,r,r*.9,'rgba(20,45,35,.22)');ellipse(c,x,y,r,r*.9,col);ellipse(c,x-r*.3,y-r*.3,r*.45,r*.4,hi);}
function conifer(c,x,y,h,col){poly(c,[[x,y-h],[x+h*.45,y+h*.25],[x-h*.45,y+h*.25]],col);poly(c,[[x,y-h*.5],[x+h*.55,y+h*.62],[x-h*.55,y+h*.62]],col);line(c,[[x,y+h*.6],[x,y+h*.9]],'rgba(80,58,40,.6)',h*.12);}
function tuft(c,x,y,h,col,w){w=w||h*.16;line(c,[[x-h*.45,y],[x-h*.12,y-h]],col,w);line(c,[[x,y],[x,y-h*1.15]],col,w);line(c,[[x+h*.45,y],[x+h*.12,y-h]],col,w);}
function ridge(c,x,y,w,h,snow){poly(c,[[x-w,y+h*.2],[x-w*.15,y-h],[x+w*.3,y-h*.4],[x+w,y+h*.2]],'rgba(84,88,78,.30)');poly(c,[[x-w*.15,y-h],[x+w*.3,y-h*.4],[x+w,y+h*.2],[x+w*.1,y+h*.2]],'rgba(255,252,238,.42)');line(c,[[x-w,y+h*.2],[x-w*.15,y-h],[x+w*.3,y-h*.4],[x+w,y+h*.2]],'rgba(52,58,52,.55)',2.4);if(snow)poly(c,[[x-w*.15,y-h],[x-w*.42,y-h*.46],[x-w*.22,y-h*.56],[x-w*.04,y-h*.42],[x+w*.12,y-h*.66]],'rgba(255,255,255,.95)');}
function waves(c,y,amp,col,w){c.beginPath();c.moveTo(-100,y);for(var x=-100;x<=100;x+=16)c.quadraticCurveTo(x+8,y-amp,x+16,y);c.strokeStyle=col;c.lineWidth=w;c.stroke();}
var G='rgba(40,90,64,.72)',GH='rgba(226,238,206,.62)';
function motif(c,type,R,v){
 var i,x,y;
 switch(type){
 case 0: if(v<2){for(i=0;i<4;i++)waves(c,-54+i*34+(R()-.5)*8,7,i%2?'rgba(255,250,232,.8)':'rgba(120,100,66,.38)',2.6);}else{for(i=0;i<9;i++)tuft(c,(R()-.5)*150,(R()-.5)*150,13+R()*6,'rgba(84,108,70,.7)');for(i=0;i<10;i++)ellipse(c,(R()-.5)*150,(R()-.5)*150,3,2.4,'rgba(255,252,240,.85)');}break;
 case 1: case 2: c.rotate((R()-.5)*1.1);var T=['rgba(220,200,130,.45)','rgba(146,178,104,.45)','rgba(192,172,116,.40)','rgba(118,156,100,.42)'];for(var a=-2;a<=1;a++)for(var b=-2;b<=1;b++){if(R()<.22)continue;var x0=a*50+(R()-.5)*8,y0=b*44+(R()-.5)*8,w0=44+R()*8,h0=38+R()*6;poly(c,[[x0,y0],[x0+w0,y0],[x0+w0,y0+h0],[x0,y0+h0]],T[(a+b+6+v)%4],'rgba(86,108,72,.5)',2);if((a+b+v)%2===0)for(var f=1;f<4;f++)line(c,[[x0+3,y0+f*h0/4],[x0+w0-3,y0+f*h0/4]],'rgba(110,96,58,.38)',1.6);}c.rotate(0);if(type===1){for(i=0;i<5;i++)crown(c,(R()-.5)*140,(R()-.5)*140,8,G,GH);}else{for(var o=0;o<2;o++){var ox=(R()-.5)*90,oy=(R()-.5)*90;for(var oi=0;oi<3;oi++)for(var oj=0;oj<2;oj++)crown(c,ox+oi*16,oy+oj*16,5.5,'rgba(60,112,70,.75)',GH);}}break;
 case 3: for(i=0;i<3;i++){y=-40+i*40+(R()-.5)*10;c.beginPath();c.moveTo(-100,y+16);c.bezierCurveTo(-55,y-22,-15,y-18,12,y+4);c.bezierCurveTo(40,y+22,62,y-20,100,y);c.strokeStyle=i%2?'rgba(255,250,232,.7)':'rgba(66,86,60,.45)';c.lineWidth=2.6;c.stroke();}for(i=0;i<3+v;i++)crown(c,(R()-.5)*130,(R()-.5)*130,8+R()*3,G,GH);break;
 case 4: case 5: var n=1+v%2;for(var m=0;m<n;m++)ridge(c,(m-(n-1)/2)*70+(R()-.5)*14,14+(R()-.5)*14,44+R()*14,50+R()*16+(type===5?16:0),type===5||v===3);if(type===4)for(i=0;i<4;i++)conifer(c,(R()-.5)*130,48+R()*28,15,'rgba(42,82,62,.8)');break;
 case 6: for(i=0;i<3+v%2;i++){x=(R()-.5)*110;y=(R()-.5)*110;var dw=26+R()*16;c.beginPath();c.moveTo(x-dw,y+6);c.quadraticCurveTo(x,y-dw*.8,x+dw,y+6);c.quadraticCurveTo(x,y-dw*.25,x-dw,y+6);c.fillStyle='rgba(150,108,58,.40)';c.fill();c.beginPath();c.moveTo(x-dw,y+6);c.quadraticCurveTo(x,y-dw*.8,x+dw,y+6);c.strokeStyle='rgba(255,244,214,.85)';c.lineWidth=2.2;c.stroke();}break;
 case 7: for(i=0;i<12+v*3;i++)tuft(c,(R()-.5)*150,(R()-.5)*150,10+R()*6,'rgba(122,118,64,.7)');break;
 case 8: for(i=0;i<6+v;i++){x=(R()-.5)*130;y=(R()-.5)*130;if(v%2){for(var pl=0;pl<6;pl++){var aa=pl*1.05;line(c,[[x,y],[x+Math.cos(aa)*16,y+Math.sin(aa)*10-3]],'rgba(36,104,62,.82)',3);}line(c,[[x,y],[x+2,y+18]],'rgba(98,74,46,.7)',2.2);}else crown(c,x,y,11+R()*3,'rgba(30,98,60,.78)','rgba(190,228,168,.6)');}break;
 case 9: for(var cg=0;cg<2+v%2;cg++){var gx=(R()-.5)*100,gy=(R()-.5)*100;for(i=0;i<4;i++)conifer(c,gx+(R()-.5)*34,gy+(R()-.5)*24,14+R()*6,'rgba(34,74,58,.82)');}break;
 case 10: for(i=0;i<16;i++)ellipse(c,(R()-.5)*150,(R()-.5)*150,4+R()*2,3,'rgba(104,116,92,.55)');for(i=0;i<1+v%3;i++)ellipse(c,(R()-.5)*100,(R()-.5)*100,16+R()*10,9+R()*4,'rgba(146,186,200,.75)');break;
 case 11: for(i=0;i<1+v%2;i++){x=(R()-.5)*80;y=(R()-.5)*80;var lw=24+R()*16;ellipse(c,x,y,lw,lw*.6,'rgba(120,168,198,.75)');c.beginPath();c.ellipse(x,y,lw,lw*.6,0,0,Math.PI*2);c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=2;c.stroke();for(var rd=0;rd<3;rd++)tuft(c,x-lw+R()*lw*2,y+lw*.62,11,'rgba(66,98,60,.75)');}for(i=0;i<3;i++)crown(c,(R()-.5)*140,(R()-.5)*140,7,G,GH);break;
 case 13: for(i=0;i<5;i++){x=(R()-.5)*120;y=(R()-.5)*120;line(c,[[x-22,y],[x-6,y-6],[x+8,y+2],[x+24,y-4]],'rgba(110,146,170,.65)',2.2);}break;
 case 14: for(i=0;i<4+v*2;i++)crown(c,(R()-.5)*130,(R()-.5)*130,8+R()*4,'rgba(56,110,68,.75)',GH);for(i=0;i<6;i++)tuft(c,(R()-.5)*150,(R()-.5)*150,10,'rgba(92,128,76,.55)');break;
 }
}
/* r41 (owner 14 Dec: "the hex maps are boring and should have more tile variety"): eight variants per landscape class
   instead of four. Variants 4 to 7 mirror the motif and add one small accent of the same class (hay bales, orchards,
   hedgerows, boulders, flocks, reeds, meadow flowers). Still decorative: drawn from the map style class, never from
   measured land cover, and no roads, rivers or buildings are invented. */
function accent(c,type,R,v){
 var i,x,y;
 switch(type){
 case 0: for(i=0;i<5;i++){x=(R()-.5)*120;y=(R()-.5)*110;line(c,[[x-7,y],[x-2,y-4],[x,y-1],[x+2,y-4],[x+7,y]],'rgba(60,72,80,.55)',1.8);}break;
 case 1: case 2: if(v%2){for(i=0;i<5;i++){x=(R()-.5)*110;y=(R()-.5)*100;ellipse(c,x+2,y+3,8,5,'rgba(70,58,30,.22)');ellipse(c,x,y,8,6,'rgba(226,196,112,.92)');c.beginPath();c.ellipse(x,y,5,3.6,0,0,7);c.strokeStyle='rgba(150,118,52,.7)';c.lineWidth=1.4;c.stroke();}}else{for(var a=-1;a<=1;a++)for(var b=-1;b<=1;b++)crown(c,a*34+(R()-.5)*6,b*30+(R()-.5)*6,7,'rgba(70,120,60,.8)','rgba(236,214,120,.7)');}break;
 case 3: c.beginPath();c.moveTo(-80,(R()-.5)*40);c.bezierCurveTo(-30,-40,20,40,80,(R()-.5)*40);c.setLineDash([2,9]);c.strokeStyle='rgba(44,86,58,.75)';c.lineWidth=7;c.stroke();c.setLineDash([]);break;
 case 4: case 5: for(i=0;i<4+v%3;i++){x=(R()-.5)*120;y=20+(R()-.5)*90;ellipse(c,x+2,y+3,7,4,'rgba(30,36,34,.2)');ellipse(c,x,y,7,5,'rgba(150,152,140,.85)');ellipse(c,x-2,y-2,3,2,'rgba(240,240,228,.7)');}break;
 case 6: for(i=0;i<3+v%2;i++){x=(R()-.5)*110;y=(R()-.5)*100;line(c,[[x,y+10],[x,y-10]],'rgba(70,120,70,.85)',5);line(c,[[x-6,y],[x-6,y-6]],'rgba(70,120,70,.85)',3.4);line(c,[[x-6,y],[x,y]],'rgba(70,120,70,.85)',3.4);line(c,[[x+6,y-3],[x+6,y-9]],'rgba(70,120,70,.85)',3.4);line(c,[[x+6,y-3],[x,y-3]],'rgba(70,120,70,.85)',3.4);}break;
 case 7: for(i=0;i<7+v;i++){x=(R()-.5)*120;y=(R()-.5)*110;ellipse(c,x,y,5,3.6,'rgba(250,248,238,.95)');ellipse(c,x+4.5,y-1,1.8,1.6,'rgba(50,46,40,.85)');}break;
 case 8: for(i=0;i<5;i++){x=(R()-.5)*120;y=(R()-.5)*120;for(var k=0;k<5;k++){var g=k*1.26;line(c,[[x,y],[x+Math.cos(g)*12,y+Math.sin(g)*9]],'rgba(30,110,70,.75)',2.4);}}break;
 case 9: for(i=0;i<6;i++)conifer(c,(R()-.5)*130,(R()-.5)*120,10+R()*4,'rgba(70,104,80,.8)');break;
 case 10: case 11: case 13: for(i=0;i<8;i++)tuft(c,(R()-.5)*130,(R()-.5)*120,12,'rgba(98,120,70,.75)');break;
 case 14: for(i=0;i<22;i++)ellipse(c,(R()-.5)*150,(R()-.5)*150,2.2,2.2,['rgba(244,210,90,.9)','rgba(250,250,250,.9)','rgba(214,120,160,.85)'][i%3]);break;
 }
}
var SPR={},SPN=0;
function sprite(type,v,px){var k=type+'|'+v+'|'+px;if(SPR[k])return SPR[k];if(SPN>400){SPR={};SPN=0;}var cv=typeof OffscreenCanvas==='function'?new OffscreenCanvas(px,px):(typeof document!=='undefined'?Object.assign(document.createElement('canvas'),{width:px,height:px}):null);if(!cv)return null;var c=cv.getContext('2d');c.translate(px/2,px/2);c.scale(px/200,px/200);hex(c,99);c.clip();c.save();material(c,type,type*31+v*977,px>=96);c.restore();if(type!==12){var R=rng(type*7919+v*104729+11),s=px<=64?1.25:1;c.save();c.scale(v>=4?-s:s,s);motif(c,type,R,v%4);c.restore();if(v>=4){c.save();c.scale(s,s);accent(c,type,rng(type*131+v*7),v);c.restore();}}SPR[k]=cv;SPN++;return cv;}
function drawMaterial(c,x,y,r,type,seed){if(r<10)return;var v=Math.floor(seed*4096)%8,px=r<22?64:r<48?128:256,sp=sprite(type,v,px);if(sp){c.drawImage(sp,x-r,y-r,2*r,2*r);return;}c.save();c.translate(x,y);c.scale(r/100,r/100);hex(c,99);c.clip();material(c,type,Math.floor(seed*65535),r>26);c.restore();}

return Object.freeze({version:'1.2.0',motif:motif,palette:PALETTE,random:rng,hex:hex,material:material,settlement:settlement,tierFor:tierFor,drawMaterial:drawMaterial,drawSettlement:drawSettlement});
});
