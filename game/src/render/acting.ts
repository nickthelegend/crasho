import * as T from 'three'
import { enamel } from './medals'
// A per-part pivot, cue and travel vector survive baking and LOD. Each toy costs
// one draw, even when it has several moving characters or a separate prop.
export enum Cue {
  Fixed,
  Blink,
  Swing,
  Jump,
  Fall,
  Pop,
  Spin,
  Flutter,
  Fire,
  Bounce,
  Tick,
  Flex,
  Split,
  Orbit,
  Wheel,
  Spill,
  Wobble,
  Pulse,
  Tilt,
  Stutter,
  Plunge,
  Steam,
  Stride,
  Counter,
  Vanish,
  Flash,
  Chomp,
  Axle,
  Melt,
  Type,
  Reply,
  Trail,
  Run,
  Ghost,
  Poof,
  Lens,
}
export const stageTime = { value: 0 }
// One entry per sculpt, in roster order. X/Y are pump/dump tempo. Z/W
// control the stroke of each sculpt's own gag, not the whole avatar.
const timing = [
  [1, 1, 1, 1],
  // Common
  [2, 0.56, 1.2, 0.52],
  [1.52, 0.77, 1.57, 0.42],
  [1.38, 0.34, 1.8, 0.09],
  [1.62, 0.81, 1.18, 1.2],
  [1.4, 0.51, 1.54, 0.32],
  [2, 0, 1.26, 0],
  [2.2, 0.68, 1.15, 0.57],
  [1.35, 0.55, 1.63, 0.38],
  [1.31, 1.84, 1.45, 0.37],
  [1.6, 0.21, 1.48, 0.11],
  [1.76, 0.65, 1.35, 0.69],
  [1.78, 0.36, 1.19, 0.3],
  [1.57, 0.38, 1.61, 0.32],
  [2.4, 0.58, 1.21, 0.56],
  // Rare
  [1.87, 0.54, 1.29, 0.21],
  [2, 0.44, 1.57, 0.24],
  [3, 0.35, 1.09, 0.16],
  [1.78, 0.17, 1.38, 0.38],
  [1.93, 0.37, 1.4, 0.16],
  [1.7, 0.41, 1.23, 0.37],
  [1.93, 0.06, 1.43, 0.13],
  [2.2, 0.48, 1.46, 0.32],
  [1.84, 0.36, 1.36, 0.29],
  [1.99, 0.49, 1, 0.61],
  [1.51, 0.4, 1.54, 0.21],
  [2, 0.43, 1.4, 0.31],
  // Epic
  [1.74, 0.44, 1.31, 0.19],
  [1.74, 0.51, 1.31, 0.29],
  [1.32, 0.6, 1.55, 1.17],
  [1.7, 0.28, 1.3, 0.17],
  [2.38, 0.36, 1.5, 0.33],
  [1.89, 0.41, 1.46, 1.31],
  [1.81, 0.69, 1.31, 0.59],
  [2, 0.31, 1.36, 0.08],
  [1.24, 0.44, 1.19, 0.63],
  [2, 0.39, 1.66, 0.21],
  [1.38, 0.59, 1.38, 0.09],
  // Legendary
  [1.59, 0.52, 1.51, 0.12],
  [1.98, 0, 1.3, 0.04],
  [1.72, 0.34, 1.4, 0.36],
  [1.49, 0.39, 1.56, 0.32],
  [1.52, 0.53, 1.67, 0.08],
  [1.8, 0.71, 1.41, 0.42],
  [2, 0.71, 1.36, 0.6],
  [2.23, 0.33, 1.36, 0.46],
  [1.62, 0.63, 1.25, 0.54],
  // Mythic
  [1.67, 0.59, 1.26, 0.44],
  [1.31, 0.5, 1.46, 0.18],
  [1.44, 0.45, 1.28, 0.16],
  [1.82, 0.29, 1.21, 0.24],
  [1.77, 0.57, 1.48, 0.05],
  [1.31, 0.44, 1.33, 0.39],
  [1.44, 0.61, 1.56, 0.39],
  // Whale, Insider, Genesis
  [2.22, 0.05, 1.1, 0.02],
  [1.44, 0.69, 1.49, 0.13],
  [1.66, 1.79, 1.29, 1.42],
  [1.52, 0.54, 1.52, 0.33],
  [2.18, 0.29, 1.21, 0.31],
  [2.37, 0.07, 1.42, 0.07],
  [1.8, 0.51, 1.27, 0.47],
  [1.63, 0.41, 1.35, 0.22],
  [1.5, 0.82, 1.37, 1.19],
  [1.8, 0.33, 1, 1],
  [1.93, 0.31, 1.3, 0.38],
].map((v) => new T.Vector4(...v))

export function perform(material: T.MeshStandardMaterial) {
  const m = material.clone()
  m.onBeforeCompile = (shader) => {
    shader.uniforms.stageTime = stageTime
    shader.uniforms.timing = { value: timing }
    shader.vertexShader =
      'uniform vec4 timing[65]; uniform float stageTime; attribute vec3 act; attribute vec4 pivot; attribute vec4 travel;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    float cue=pivot.w;
    float mood=act.z;
    float id=act.x;
    vec4 profile=timing[int(id)];
    float tempo=mood>0.?profile.x:mood<0.?profile.y:1.;
    float clock=(stageTime+act.y)*tempo;
    float age=fract(clock*.48);
    float angle=age*6.2831853;
    float beat=sin(angle);
    float pulse=.5-.5*cos(angle);
    float drive=mood>0.?profile.z:mood<0.?profile.w:1.;
    if(cue==1. || cue==35.) {
      float blink=smoothstep(.003,.061,abs(mod(clock,3.72)-.064));
      transformed.y=pivot.y+(position.y-pivot.y)*(.12+.88*blink);
    }else if(cue>1.){
      float a=beat;
      float size=1.;
      if(cue==3.) a=abs(beat);
      if(cue==4.) a=age*age;
      if(cue==5.) {a=sin(3.14159*age);size=smoothstep(.01,.25,a);}
      if(cue==6.) a=angle;
      if(cue==7.) a=sin(3.*angle);
      if(cue==8.) {a=sin(4.*angle);size=(.65+.35*pulse)*drive;}
      if(cue==9.) a=pulse*pulse;
      if(cue==10.) a=step(.333,age);
      if(cue==11.) a=pulse;
      if(cue==12.) a=smoothstep(.35,.78,pulse);
      if(cue==13.) {float v=angle+travel.w;transformed.xy+=vec2(cos(v)-cos(travel.w),sin(v)-sin(travel.w))*travel.xy;}
      if(cue==14.) a=angle*2.;
      if(cue==15.) {a=age;size=sin(age*3.14159);}
      if(cue==16.) a=sin(angle+position.y*3.)*position.y;
      if(cue==17.) {a=0.;size=1.+travel.w*pulse*drive;}
      if(cue==18.) a=beat+.65*mood;
      if(cue==19.) a=sin(5.*angle)*step(.42,age);
      if(cue==20.) a=1.-pow(1.-pulse,5.);
      if(cue==21.) {
        a=id==13.?fract(age+travel.x*7.):age;
        size=1.-a*a;
        if(id==13. && mood<0. && travel.x>0.) size=0.;
      }
      if(cue==22.) a=max(0.,beat*sign(travel.x));
      if(cue==23.) size=step(.333,mood<0.?1.-age:age);
      if(cue==24.) size=1.-step(.333,mood<0.?1.-age:age);
      if(cue==25.) {a=pulse;size=.15+1.1*pulse;}
      if(cue==26.) a=pow(pulse,5.);
      if(cue==27.) {
        // Rotate the wheel spokes around the car's tilted axle.
        vec3 axis=vec3(cos(travel.w),0.,-sin(travel.w));
        vec3 v=position-pivot.xyz;
        float turn=angle*2.;
        transformed=pivot.xyz+v*cos(turn)+cross(axis,v)*sin(turn)+axis*dot(axis,v)*(1.-cos(turn));
      }
      if(cue==28.) {
        float drip=.5-.5*cos(angle+pivot.x*12.+pivot.z*8.);
        transformed.y+=travel.y*drip*drive*smoothstep(-.018,.045,pivot.y-position.y);
      }
      if(cue==29.) a=sin(5.*angle+sign(travel.x)*1.4+sign(travel.w)*.7);
      if(cue==30.) {
        a=fract(age*2.+sign(travel.x)*.19);
        size=smoothstep(.02,.18,a)*(1.-smoothstep(.84,1.,a));
        if(mood<0.) size*=travel.x<0.?0.:.76;
      }
      if(cue==31.) size=(.95+.1*sin(3.*angle+pivot.y*42.))*min(1.2,drive+.15);
      if(cue==32.) {
        // Legs pass on different depth planes. Keep the hip fixed and
        // lift the trailing shoe as it passes the grounded shoe.
        float swing=sin(3.*angle);
        a=swing;
        if(travel.z!=0.){
          float stride=.5+.5*swing*min(drive,1.);
          float weight=smoothstep(.01,.21,pivot.y-position.y);
          float lift=max(0.,sign(travel.z)*cos(3.*angle));
          transformed.xy+=weight*(travel.xy*stride+vec2(0.,.079*lift*drive));
          a=0.;
        }
      }
      if(cue==33.) {
        float bloom=smoothstep(.02,.19,age)*(1.-smoothstep(.8,.97,age));
        if(mood<0.) bloom*=1.-smoothstep(.39,.59,age);
        float spin=angle-3.14159265;
        vec3 orbit=vec3(travel.x*cos(spin),travel.y*cos(spin)+travel.x*.76*sin(spin),travel.x*.56*sin(spin));
        transformed=pivot.xyz-travel.xyz+((position-pivot.xyz)+orbit*min(drive,1.08))*bloom;
      }
      if(cue==34.) {a=fract(age+.09);size=1.-smoothstep(.02,.29,a);}
      if(mood!=0.) {
        if(cue==18. && (id==4. || id==28. || id==49. || id==52.)) a=beat*.48+mood;
        if(id==35.) a=beat*.27-mood;
        if(id==51.) a=mood<0.?0.:-pulse;
        if(id==50. && cue==20. && mood<0.) a=1./drive;
        if(id==44. && cue==5. && mood<0.) a=-a;
        if(id==64. && cue==20. && mood<0.) a=floor(pulse*4.)*.25;
        if(mood<0. && (id==14. || id==23. || id==33. || id==45. || id==58.))a+=1.2;
      }
      if(cue!=13. && cue!=27. && cue!=28. && cue!=33. && !(cue==32. && travel.z!=0.)){
        a*=cue==6.||cue==14.||cue==10.?1.:drive;
        float z=a*travel.w;
        vec3 local=(position-pivot.xyz)*size;
        local.xy=mat2(cos(z),sin(z),-sin(z),cos(z))*local.xy;
        transformed=pivot.xyz+local+travel.xyz*a;
      }
    }
    if(mood<0. && (id==2. || id==5. || id==8. || id==16. || id==20. || id==26. || id==27. || id==40. || id==43. || id==55. || id==61.)){
      transformed.y*=.84+.033*beat;
      transformed.x*=1.052;
    }
    `,
      )
  }
  return m
}
export const acting = perform(enamel)
const glass = perform(enamel)
glass.transparent = true
glass.forceSinglePass = true
export function animate(
  mesh: T.Mesh,
  material: T.Material = mesh.geometry.attributes.color.itemSize === 4 ? glass : acting,
) {
  const attr = new T.InstancedBufferAttribute(
    new Float32Array((mesh instanceof T.InstancedMesh ? mesh.instanceMatrix.count : 1) * 3),
    3,
  )
  mesh.geometry.setAttribute('act', attr)
  mesh.material = material
  return attr
}
