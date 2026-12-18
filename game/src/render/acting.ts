import * as T from 'three'
import { enamel } from './medals'
// The artist's pivots are encoded before merging, so independent performances batch by species.
export const acting = enamel.clone()
export const stageTime = { value: 0 }
acting.onBeforeCompile = (shader) => {
  shader.uniforms.stageTime = stageTime
  shader.vertexShader =
    'uniform float stageTime; attribute vec3 act; attribute vec2 pivot;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
  #include <begin_vertex>
  float clock = stageTime + act.y;
  float species = act.x;
  float mood = act.z;
  float beat = sin(clock * 3.49);
  float fizz = 0.5 + 0.5*sin(clock * 2.0944);
  float blink = smoothstep(0.,0.055,abs(mod(clock,3.76)-.055));
  if(pivot.x==1.) {
    transformed.y = pivot.y+(position.y-pivot.y)*(.11+.89*blink);
  }
  if(species==163. && position.x>.07 && position.y>.55)transformed.y+=.055*beat;
  if(species==164. && abs(position.x)>.3) transformed.y+=.067*sin(clock*4.+position.y*6.);
  if((species==150.||species==156.) && abs(position.x)>.31)transformed.z+=.072*sin(5.*position.y+clock*4.);
  if(species==152. && position.y<.32)transformed.x+=.08*sin(position.y*9.+clock*3.);
  if (species==1. && position.y < .33) transformed.z += sign(position.x)*beat*.065;
  if (species==2. && position.y>.86) transformed.x += .065*sin(clock*5.)*(position.y-.86)*3.;
  if (species==3.) {
    if(position.y<.34)transformed.y+=max(0.,sin(clock*6.5)*sign(position.x))*.087;
    if(position.y>.85)transformed.x+=.045*beat;
    if(mood<0. && pivot.x==1.) transformed.z-=.4*fizz;
  }
  if (species==4.) transformed.z *= 1.+beat*.07;
  if (species==5. && position.y<.75) transformed.x*=1.-.08*fizz;
  if (species==6. && position.y<.25) transformed.y+=.09*max(0.,beat*sign(position.x));
  if (species==7. && pivot.x==2.) transformed.y-=(mood<0.?.45:.018)*fizz;
  if (species==8. && pivot.x==3.) transformed.x+=.027*beat;
  if (species==9. && position.y>.43) transformed.x+=.045*sin(position.y*9.+clock*3.);
  if (species==10.) transformed.y+=smoothstep(.22,.53,abs(position.x))*.052*sin(position.y*13.+clock*(mood>0.?12.:5.));
  if (species==11. && pivot.x==4.) {
    float a=clock*(mood>0.?3.:.58);
    transformed.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz;
  }
  if (species==12. && position.x<-.33) transformed.y+=.095*pow(fizz,6.);
  if (species==13. && position.y>.35) transformed.y+=.019*abs(sin(clock*12.));
  if (species==14. && pivot.x==5.) {transformed.y+=.077*fizz;transformed.x+=.146*fizz;}
  if (species==15.) transformed.z+=.079*sin(clock*3.+position.y*5.);
  if (species==16. && position.y>.864) transformed.y+=.035*beat;
 `,
    )
}
export function animate(mesh: T.InstancedMesh) {
  const attr = new T.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3)
  mesh.geometry.setAttribute('act', attr)
  mesh.material = acting
  return attr
}
