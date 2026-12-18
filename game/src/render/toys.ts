import * as T from 'three'
import {C,PI,ball,bake,box,cut,cyl,group,lathe,ring,shape,tube} from './kit'
const {red,berry,orange,lime,leaf,yellow,gold,honey,sky,blue,violet,plum,pink,rose,cream,white,ink,eye,silver,cyan}=C
const pair=[-1,1]
function face(p:T.Object3D,y:number,z:number,w:number,angry=true,style='grin'){
 const f=group(p,0,y,z);f.scale.setScalar(w)
 for(const j of pair){
  const x=j*.137,b=style==='goofy'&&j>0?.75:1
  ball(f,white,x,0,0,.26*b,.301*b,.149)
  ball(f,eye,x-j*.017,.005,.061,.156*b,.194*b,.069)
  ball(f,0xffffff,x-.032,.05,.094,.051,.056,.022,7)
  ball(f,0xffffff,x+.023,.019,.095,.023,.023,.014,6)
  if(angry)ball(f,style==='fang'?berry:eye,x,.128,.052,.30,.074,.077,8).rotation.z=j*.38
 }
 if(style==='smug'||style==='mad'){
  tube(f,eye,.016,[[-.115,-.17,.04],[0,style==='mad'?-.14:-.205,.052],[.12,-.15,.04]],5)
 }else if(style==='beak'){
  ball(f,orange,0,-.14,.077,.14,.1,.135)
 }else{
  const mouth=group(f,0,-.209,.024)
  mouth.scale.setScalar(style==='small'?.62:1)
  ball(mouth,0x67102b,0,0,0,style==='yell'?.18:.343,.204,.076)
  ball(mouth,pink,.014,-.045,.027,.16,.098,.038)
  if(style!=='yell')ball(mouth,white,0,.054,.034,.282,.076,.036)
  if(style==='goofy')for(const j of pair)box(mouth,white,.04*j,.025,.05,.078,.095,.048,.012)
  if(style==='fang')for(const j of pair)cyl(mouth,white,.092*j,.013,.05,.038,.11,.002,6)
 }
 return f
}
function shades(p:T.Object3D,y:number,z:number,w:number){
 for(const j of pair){
  const m=ball(p,ink,j*w*.14,y,z,w*.265,w*.117,.066,8);m.rotation.z=j*.19
  box(p,plum,j*.14*w,y+.041*w,z+.024,.29*w,.024,.03).rotation.z=j*.19
  ball(p,0xb69dfb,j*.14*w-.045,y+.015,z+.035,.044,.017,.01,6).rotation.z=.5
 }
 box(p,ink,0,y+.028,z,.064,.025,.025)
}
function boot(p:T.Object3D,x:number,y:number,z:number,c:number,jet=false){
 const g=group(p,x,y,z)
 if(jet){
  lathe(g,silver,0,0,0,[[0,0],[.135,.02],[.13,.15],[.082,.24],[0,.24]],12)
  for(const yy of [.04,.176])ring(g,yy>.1?gold:lime,0,yy,0,.122,.019,12).rotation.x=PI/2
  cut(g,sky,Math.sign(x)*.11,.1,-.04,[[0,0],[Math.sign(x)*.103,.07],[0,.099]],.04)
  tube(g,red,.034,[[0,.018,0],[0,-.07,-.05],[.03,-.09,-.21]])
 }else{
  box(g,white,0,.045,.04,.236,.083,.32,.035)
  ball(g,c,0,.109,.04,.248,.19,.332)
  for(const a of [0,.059])box(g,yellow,0,.195-a*.46,a+.074,.126,.018,.025)
 }
}
function helmet(p:T.Object3D,c:number,y:number){
 ball(p,c,0,y,0,.74,.44,.67)
 for(let j=-2;j<=2;j++)box(p,ink,j*.091,y+.064,.306-Math.abs(j)*.022,.043,.119,.018)
 ring(p,gold,0,y-.01,0,.362,.025).rotation.x=PI/2
 cyl(p,gold,0,y+.212,0,.08,.095)
 for(let j=0;j<3;j++)ball(p,red,.08+j*.063,y+.305,-.07*j,.18,.238,.32).rotation.z=.8
}
function gem(p:T.Object3D,x:number,y:number,z:number,r:number){
 return shape(p,new T.OctahedronGeometry(r),cyan,x,y,z)
}
function icing(p:T.Object3D,c:number,y:number,r:number){
 for(let i=0;i<7;i++){
  const x=(i-3)*r*.27
  ball(p,c,x,y-.026*(i%3),r*Math.cos(x/r),.10,.14+.048*(i%3),.10,7)
 }
}
function sprinkles(p:T.Object3D,y:number,r:number){
 for(let j=0;j<15;j++){
  const a=j*2.4,b=(j%4)*.22+.15
  ball(p,[red,lime,gold,sky,pink][j%5],Math.sin(a)*r*Math.cos(b),y+r*Math.sin(b),Math.cos(a)*r*Math.cos(b),.076,.026,.031,6).rotation.z=j*.9
 }
}
export function toy(k:number,edition=false){
 const p=new T.Group()
 switch(k){
 case 1:
  for(let i=-1;i<=1;i++)ball(p,red,i*.207,.628,0,.587,.69-.09*Math.abs(i),.7-.08*Math.abs(i),14)
  for(let j=0;j<6;j++){const a=j*PI/3;const g=group(p,0,.92,0);g.rotation.y=a;ball(g,lime,.14,.043,0,.42,.105,.153).rotation.z=-.29}
  tube(p,leaf,.037,[[0,.93,0],[0,1.08,0],[.093,1.134,0]])
  for(const j of pair){ball(p,red,j*.185,.36,0,.143,.29,.15);boot(p,j*.2,.11,j*.072,silver,true)}
  face(p,.705,.317,1.14);break
 case 2:{
  const b=group(p,-.17,.07,0);b.rotation.z=-.22
  lathe(b,0xe28a2a,0,0,0,[[0,-.04],[.11,0],[.1,.355],[.17,.48],[.31,.65],[.32,.8],[.235,.95],[0,.99]])
  for(let i=0;i<15;i++)ball(b,cream,Math.sin(i*4.1)*.09,.099+i*.028,.086+i*.003,.051,.018,.02,6).rotation.z=i
  for(let i=0;i<3;i++)ball(b,cream,.003,.21+i*.105,.109,.18,.034,.055,7).rotation.z=.47
  helmet(b,silver,.921);face(b,.76,.296,.906,false,'goofy');break}
 case 3:
  for(const j of pair){cyl(p,plum,j*.16,.295,0,.062,.218);boot(p,j*.16,0,.03,pink)}
  lathe(p,pink,0,0,0,[[0,.36],[.432,.407],[.4,.727],[.306,.925],[.12,1.042],[0,1.067]])
  for(let i=0;i<15;i++){const g=group(p);g.rotation.y=i*PI*2/15;tube(g,0xff94ca,.027,[[0,.57,.401],[.041,.733,.39],[-.023,.842,.342],[0,1.03,.144]],5)}
  cyl(p,rose,0,.527,0,.45,.266,.478,20)
  for(let j=0;j<17;j++)ball(p,pink,.08*Math.cos(j*2.4),1.104+.059*Math.sin(j),.07*Math.sin(j*2.4),.178,.179,.16,6)
  face(p,.561,.441,1,true,'small');break
 case 4:
  ball(p,lime,0,.546,0,1.07,1.07,.66,16);ring(p,0x8bc400,0,.54,0,.515,.032,26)
  cyl(p,lime,-.308,1.035,0,.119,.24,.07).rotation.z=.56
  face(p,.631,.295,1.1,true,'grin');shades(p,.576,.41,1.12)
  for(const j of pair)tube(p,eye,.054,[[0,.475,.431],[j*.192,.424,.448],[j*.344,.43,.412],[j*.362,.521,.401]])
  break
 case 5:
  for(const j of pair)ball(p,orange,j*.163,.067,.07,.212,.13,.266)
  for(let i=0;i<3;i++){ball(p,[pink,sky,0x6632a8][i],0,.276+.315*i,0,.72-i*.045,.55,.623);if(!i||i===2)sprinkles(p,.256+.315*i,.313)}
  for(const j of pair){ball(p,white,j*.085,.906,.233,.315,.328,.16);ball(p,ink,j*.233,.587,.214,.137,.405,.188).rotation.z=-j*.76}
  face(p,.92,.315,.732,false,'beak')
  cut(p,yellow,0,.51,.333,[[0,0],[-.149,.122],[-.121,.197],[-.067,.21],[0,.16],[.083,.21],[.14,.17],[.141,.116]],.048)
  if(edition){cyl(p,cyan,0,.17,0,.52,.32,.4);for(const j of pair){ball(p,sky,.36*j,.49,0,.28);face(p,.52,.15,.34,false,'beak').position.x=.36*j;box(p,cream,j*.411,.328,.28,.16,.17,.09,.03)}}
  break
 case 6:{
  const g=group(p);g.rotation.y=.82
  ball(g,yellow,0,.402,0,.426,.38,.86);ball(g,yellow,0,.63,.374,.588,.556,.515)
  for(const j of pair){
   ball(g,orange,j*.285,.598,.376,.209,.412,.265).rotation.z=j*.38
   for(const a of pair)ball(g,gold,j*.151,.192,a*.282,.16,.34,.202)
   for(let a=0;a<3;a++)ball(g,honey,j*.204,.413+(a%2)*.05,a*.162-.17,.041,.083,.086,7)
  }
  tube(g,yellow,.057,[[0,.4,-.32],[0,.731,-.55],[0,.78,-.449]])
  face(g,.671,.586,.878,false);ball(g,eye,0,.583,.692,.14,.094,.088)
  ball(g,pink,0,.397,.65,.111,.177,.046)
  if(edition){g.scale.z=1.35;for(const j of pair){tube(g,red,.015,[[j*.2,.76,-.4],[j*.2,.58,0],[j*.2,.76,.38]]);ball(g,white,0,.665,j*.12,.166);ball(g,blue,0,.763,j*.12,.136)}}
  break}
 case 7:
  for(const j of pair){ball(p,red,j*.16,.307,0,.121,.35,.125);boot(p,j*.188,0,0,violet)}
  for(let j=-1;j<=1;j++)ball(p,0xe82917,j*.218,.673,0,.45,.67-.038*Math.abs(j),.605)
  tube(p,leaf,.062,[[0,.94,0],[.025,1.104,0],[.152,1.145,0]])
  face(p,.749,.293,1,true,'smug');shades(p,.699,.41,1.07);break
 case 8:{
  cut(p,silver,0,.03,0,[[-.075,0],[.075,0],[.04,.54],[-.04,.54]],.07,.029)
  ball(p,red,0,.173,.076,.115,.22,.04)
  const pts=Array.from({length:28},(_,j)=>[.292*Math.sin(j*PI/14),.342*Math.cos(j*PI/14)])
  cut(p,silver,0,.852,-.014,pts,.065,.01,[[0,.238,.046],[-.204,.095,.044],[.204,.095,.044],[-.114,-.217,.041],[.114,-.217,.041]])
  face(p,.844,.065,.7,true,'smug');ring(p,gold,.106,.848,.151,.117,.012)
  tube(p,gold,.008,[[.215,.843,.16],[.205,.66,.14],[.165,.739,.13]])
  break}
 case 9:
  box(p,red,0,.198,0,.55,.393,.276,.069);box(p,berry,-.099,.425,0,.244,.08,.16,.021)
  cyl(p,lime,.161,.401,0,.086,.053)
  for(let j=0;j<3;j++)tube(p,[white,cream,0xffeca6][j],.043,Array.from({length:19},(_,i)=>[.149-i*.01+.013*i*Math.cos(.91*i+j*.51),.42+i*.041,.013*i*Math.sin(i*.91+j*.51)]),32)
  ball(p,cream,0,.913,0,.525,.462,.455);face(p,.974,.221,.83,true,'yell')
  for(const j of pair){tube(p,cream,.035,[[j*.184,.811,0],[j*.338,.778,0],[j*.424,.902,0]]);ball(p,white,j*.422,.916,0,.128)}
  cut(p,white,.432,.901,.02,[[-.086,.018],[.086,.018],[.09,-.22],[.047,-.187],[0,-.22],[-.045,-.18],[-.09,-.22]],.01,.002)
  break
 case 10:
  ball(p,violet,0,.622,0,.678,.643,.64,14);face(p,.644,.31,1.023,true,'yell')
  cyl(p,lime,0,.208,0,.153,.416,.27)
  for(const j of pair){
   ball(p,gold,j*.081,.286,.174,.057)
   for(let i=0;i<4;i++){
    const y=.187+i*.219
    tube(p,violet,.045,[[j*.124,.157+i*.149,-.04],[j*.405,y-.066,-.067],[j*.556,y+.061,-.012],[j*.622,y,.054]])
    for(let u=0;u<3;u++)ball(p,pink,j*(.385+.064*u),y-.096+.045*u,-.038,.048,.039,.028,6)
    const cup=group(p,j*.627,y,.083);cup.rotation.z=-j*.56
    cyl(cup,cream,0,0,0,.068,.132,.058,8);cyl(cup,honey,0,.067,0,.057,.008,.057,8);cyl(cup,red,0,-.049,0,.061,.038,.059,8)
   }
  }
  break
 case 11:{
  ball(p,0xdb7522,0,.47,0,.879,.874,.862,18);sprinkles(p,.442,.418)
  const g=group(p,0,.465,0);g.rotation.z=.27
  ring(g,white,0,0,0,.526,.093,26).rotation.x=PI/2
  for(let i=0;i<17;i++)ball(g,[pink,gold,lime,sky][i%4],.55*Math.cos(i*2.4),.074,.55*Math.sin(i*2.4),.084,.03,.052,6)
  face(p,.596,.39,1.04,false)
  for(const j of pair){gem(p,j*.125,.588,.502,.034);ball(p,white,j*.129,.979,0,.068,.238,.08).rotation.z=-j*.72;ball(p,blue,j*.06,.91,.097,.078)}
  ball(p,white,0,.957,0,.176,.215,.152);ball(p,white,0,1.126,0,.256);ball(p,ink,0,1.128,.09,.195,.176,.091);ring(p,gold,0,1.129,.107,.094,.014)
  break}
 case 12:
  for(const j of pair){boot(p,j*.159,0,0,gold);ball(p,gold,j*.249,.371,0,.211,.318,.192)}
  cyl(p,gold,0,.365,0,.22,.387,.301);gem(p,0,.387,.254,.121)
  ball(p,0xa74120,0,.708,0,.675,.643,.666,14);helmet(p,gold,.874);face(p,.714,.297,.97,true,'mad')
  cyl(p,gold,-.456,.531,.18,.026,.901)
  ball(p,gold,-.445,.462,.171,.169)
  for(const j of [-1,0,1])cyl(p,silver,-.456+.075*j,1.018,.18,.009,.278,.024,6)
  ball(p,silver,-.456,.893,.177,.203,.071,.057)
  ball(p,violet,.381,.421,.232,.473,.5,.094);ring(p,gold,.381,.421,.268,.23,.045);gem(p,.381,.415,.277,.149);break
 case 13:{
  const g=group(p);g.rotation.y=-.62
  for(let j=0;j<6;j++)box(g,[red,gold,cream][j%3],0,.165+j*.065,0,.816,.11,1.236,.047)
  for(let j=0;j<10;j++)for(const side of pair)ball(g,gold,.402*side,.476-j%3*.022,.544-.12*j,.092,.124+j%3*.038,.152,7)
  box(g,sky,0,.563,-.057,.688,.353,.668,.122);box(g,gold,0,.746,-.072,.731,.089,.613,.043)
  for(const j of pair){
   box(g,violet,.21*j,.54,-.547,.048,.27,.068)
   for(const b of pair){const wheel=group(g,.423*j,.204,b*.398);wheel.rotation.z=PI/2;cyl(wheel,ink,0,0,0,.198,.129);cyl(wheel,violet,0,-j*.068,0,.135,.027);cyl(wheel,lime,0,-j*.082,0,.064,.032)}
   ball(g,leaf,j*.067,.524,.467,.209,.056,.097).rotation.y=j*.45
  }
  box(g,yellow,0,.691,-.583,.89,.089,.168,.04)
  face(g,.592,.259,1.069,true,'smug');ball(g,eye,0,.298,.61,.404,.223,.088);ball(g,white,0,.35,.646,.339,.066,.034);ball(g,pink,0,.244,.643,.209,.069,.042)
  break}
 case 14:
  ball(p,0x202653,0,.419,0,1.009,.846,.778,14);ball(p,0x3676ce,0,.825,0,.996,.722,.806,16);ball(p,cream,0,.682,.153,.901,.426,.623)
  for(let j=-3;j<=3;j++)box(p,0x6677aa,.107*j,.297,.37-.019*Math.abs(j),.009,.43,.015)
  for(const j of pair){
   ball(p,blue,.473*j,.511,.265,.22,.43,.23).rotation.z=j*.84
   ball(p,silver,j*.196,1.012,.298,.236,.072,.06).rotation.z=j*.27
   ring(p,gold,j*.139,.875,.467,.124,.012)
   ball(p,blue,.585+.119*j,.84,-.292,.228,.394,.16).rotation.z=-j*.69
  }
  face(p,.882,.356,1.05,false,'smug')
  cyl(p,ink,.117,1.153,0,.235,.053);cyl(p,ink,.117,1.237,0,.159,.141);cyl(p,violet,.117,1.193,0,.165,.047)
  gem(p,0,.399,.402,.096).material=new T.MeshBasicMaterial({color:red})
  cyl(p,white,-.438,.678,.46,.089,.114,.061);cyl(p,honey,-.438,.738,.46,.079,.005)
  ball(p,gold,.564,.203,.361,.382);for(let j=-1;j<=1;j++)ring(p,cream,.564,.203,.361,.196,.013).rotation.y=j*.89;break
 case 15:{
  const path=(a:number)=>.33*Math.cos(a*PI*2)
  for(let j=0;j<18;j++){
   const a=j/18,b=(j+1)/18,z=(path(a)+path(b))/2,l=Math.hypot(.061,path(a)-path(b))
   const g=group(p,0,.072+1.08*(a+b)/2,z);g.rotation.x=Math.atan2(path(b)-path(a),.06)
   box(g,berry,0,0,0,.962,l+.025,.041)
   for(const i of pair){
    box(g,gold,.446*i,0,0,.064,l+.024,.057)
    box(g,j%2?sky:white,.387*i,0,0,.076,l+.012,.064)
   }
   if(j%3===1){box(g,gold,0,0,0,.191,.191,.063).rotation.z=PI/4;box(g,violet,0,0,0,.112,.112,.071).rotation.z=PI/4}
  }
  for(const y of [.035,1.185])for(let i=-7;i<=7;i++)ball(p,gold,i*.064,y,.338,.064,.138,.081,6)
  face(p,1.013,.321,1.14,true);break}
 case 16:
  ball(p,berry,0,.373,-.1,.953,.707,.464)
  for(const j of pair){
   tube(p,cream,.045,[[j*.186,.631,.038],[j*.361,.519,.074],[j*.484,.098,0]])
   tube(p,red,.054,[[j*.194,.521,.149],[j*.357,.392,.18],[j*.236,.306,.213]])
   ball(p,red,j*.223,.315,.223,.138)
  }
  lathe(p,red,0,0,0,[[0,0],[.43,.026],[.26,.112],[.246,.634],[.28,.931],[0,.931]])
  for(let i=0;i<10;i++)ball(p,red,.374*Math.cos(i*.628),.041,.364*Math.sin(i*.628),.201,.083,.203,7)
  icing(p,red,.883,.254);face(p,.736,.244,.912,true,'fang')
  cyl(p,red,0,.971,0,.028,.129);cyl(p,gold,0,1.054,0,.305,.129,.258)
  for(let i=-1;i<=1;i++){gem(p,i*.201,1.078,.28-.069*Math.abs(i),.044);ball(p,orange,i*.208,1.191,0,.139,.24-.06*Math.abs(i),.116);ball(p,yellow,i*.205,1.181,.046,.082,.148,.066)}
  gem(p,0,.439,.264,.076);break
 }
 const mesh=bake(p),g=mesh.geometry,b=g.boundingBox!,v=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3())
 g.translate(-v.x,-b.min.y,-v.z)
 const s=([13,14,15].includes(k)?1.55:1.2)/Math.max(size.x,size.y,size.z)
 g.scale(s,s,s);g.computeBoundingBox();return mesh
}
