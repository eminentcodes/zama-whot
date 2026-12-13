import * as THREE from 'three';

export function aperture() {
  const material = new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 }, opening: { value: 0 } },
    vertexShader: `varying vec2 point;
      void main(){point=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec2 point; uniform float clock; uniform float opening;
      void main(){
        float distanceToEye=length(point), angle=atan(point.y,point.x);
        float depth=-log(max(.015,distanceToEye));
        float thread=0.5+0.5*cos(7.0*angle+13.0*depth-clock*3.1+1.1*sin(3.0*angle-depth));
        float rings=0.5+0.5*cos(28.0*depth-clock*4.2+1.4*sin(4.0*angle));
        float mist=pow(thread,3.4)*(.32+.68*rings);
        vec3 color=mix(vec3(.012,.06,.09),vec3(.01,.49,.42),mist);
        color+=vec3(.24,.85,.69)*pow(thread*rings,5.0);
        color+=vec3(.8,1.0,.8)*exp(-distanceToEye*(16.0-opening*5.0));
        color*=1.0-smoothstep(.68,1.3,distanceToEye);
        gl_FragColor=vec4(color,1.0);
        #include <colorspace_fragment>
      }`,
  });
  return material;
}
