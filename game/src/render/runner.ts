import * as T from 'three'
import {C,PI,ball,bake,box,cyl,group,lathe,put,ring,tube} from './kit'
export const coats=[C.sky,C.orange,0x32dcbb,C.violet,0x4169df,0x29303c,C.yellow,C.red]
export function runner(i:number){
 const root=new T.Group(),body=group(root),m=new T.Group(),c=coats[i],skin=[C.skin,0x9b5529,0xffc59a,0xe88953][i%4]
 const hair=0x492530,cap=[C.yellow,0xd22017,0x299e7e,0x9222ab,C.cream,C.sky,C.red,0xff74b4][i]
 ball(m,c,0,.824,0,.638,.694,.478,14)
 cyl(m,c,0,.592,0,.276,.12,.25)
 ball(m,C.ink,0,.511,0,.537,.254,.387)
 ball(m,0x10569b,0,1,-.156,.692,.311,.453)
 ball(m,c,0,1.028,-.149,.69,.32,.459)
 ball(m,skin,0,1.284,.02,.714,.701,.651,18)
 ball(m,hair,0,1.365,-.101,.766,.578,.647,14)
 for(const j of [-1,1]){
  ball(m,skin,j*.345,1.271,0,.112,.152,.101)
  ball(m,C.white,j*.127,1.299,.321,.161,.188,.069)
  ball(m,C.eye,j*.124,1.299,.351,.092,.132,.045)
  ball(m,0xffffff,j*.122-.017,1.331,.375,.029)
  ball(m,hair,j*.127,1.405,.303,.161,.037,.044).rotation.z=.25*j
  tube(m,C.white,.012,[[j*.08,1.064,.17],[j*.096,.966,.209],[j*.129,.829,.235]])
  ball(m,hair,j*.302,1.394,.16,.166,.191,.17)
 }
 for(let j=0;j<6;j++)ball(m,hair,.294*Math.cos(j*.595),1.239,-.259*Math.sin(j*.595)-.04,.183,.224,.176)
 ball(m,C.eye,0,1.166,.332,.152,.092,.024);ball(m,C.white,0,1.186,.347,.128,.03,.013)
 ball(m,cap,0,1.514,-.015,.81,.371,.786,18)
 ball(m,cap,0,1.461,-.33,.703,.08,.599,16)
 ball(m,cap,0,1.701,0,.078,.052,.078)
 box(m,hair,0,1.464,.357,.195,.106,.03,.015)
 box(m,cap,0,1.433,.371,.213,.041,.02)
 if(i===4)box(m,C.cyan,0,1.32,.357,.471,.125,.048,.022)
 if(i===6){box(m,C.red,0,.823,-.31,.431,.412,.255,.066);box(m,C.yellow,0,.823,-.446,.065,.412,.04)}
 if(i===5)for(const j of [-1,1])ball(m,C.cyan,.39*j,.81,.094,.127)
 body.add(bake(m))
 const limbs=[-1,1].flatMap(j=>[false,true].map(leg=>{
  const pivot=group(body,j*(leg?.142:.328),leg?.548:.98,0)
  const part=new T.Group()
  if(leg){
   ball(part,C.ink,0,-.083,0,.259,.358,.286)
   cyl(part,skin,0,-.299,0,.083,.224);cyl(part,C.white,0,-.374,0,.087,.108)
   box(part,C.white,0,-.451,.062,.224,.168,.357,.067)
   box(part,i===7?C.red:C.lime,0,-.43,.035,.228,.054,.179,.018)
   box(part,0xd19c64,0,-.524,.057,.221,.042,.349,.018)
  }else{
   ball(part,c,0,-.158,0,.242,.498,.263)
   ball(part,c,0,-.292,.072,.218,.253,.342).rotation.x=.541
   ball(part,skin,0,-.297,.231,.195,.214,.201)
   ball(part,skin,-j*.077,-.254,.237,.088,.094,.095)
  }
  pivot.add(bake(part));return pivot
 }))
 return {root,pose(t:number,moving:number,jump:boolean){
  body.position.y=(.012+moving*.052)*Math.abs(Math.sin(t));body.rotation.x=moving*.16
  limbs.forEach((l,j)=>{l.rotation.x=(j===1||j===2?1:-1)*(jump?.9:Math.sin(t)*moving*.91);if(!(j%2))l.rotation.z=(j===0?-1:1)*(jump?1.19:.124)})
 }}
}
export function nana(){
 const p=new T.Group()
 ball(p,C.violet,0,.554,0,.68,.786,.522)
 for(const j of [-1,1]){
  ball(p,C.violet,j*.174,.266,0,.289,.376,.313)
  ball(p,C.cream,j*.177,.084,.059,.294,.172,.411)
  ball(p,C.violet,j*.334,.72,0,.291,.706,.29).rotation.z=-j*.827
  ball(p,C.skin,j*.553,.961,0,.224)
 }
 ball(p,C.silver,0,1.251,-.059,.919,.91,.846)
 ball(p,C.skin,0,1.118,.093,.853,.79,.701)
 ball(p,C.lime,0,1.652,0,.385,.16,.373)
 ball(p,C.silver,0,1.787,0,.46,.39,.45)
 for(const j of [-1,1]){
  ball(p,C.white,j*.15,1.228,.398,.221,.246,.139);ball(p,C.eye,j*.135,1.214,.467,.111,.148,.044)
  ball(p,C.silver,j*.159,1.364,.432,.327,.088,.071).rotation.z=.38*j
  ring(p,C.gold,j*.142,1.145,.503,.134,.016)
 }
 ball(p,C.berry,0,.987,.402,.262,.266,.108)
 lathe(p,C.red,-.477,.986,.058,[[0,0],[.077,.01],[.083,.238],[.226,.503],[.198,.521],[.062,.318],[0,.312]]).rotation.x=PI/2
 return bake(p)
}
