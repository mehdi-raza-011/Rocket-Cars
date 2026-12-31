/* Boost trails. createBoost(kind, scene) returns { update(dt, now, firing, thrusters, lift), dispose() };
   update returns true while anything is still visible.
   Each kind mixes three pre-allocated layers: strips (jets, ribbons, arcs shaped in the vertex shader),
   soft camera-facing sprites, and small lit solids. Colours are written as premultiplied sRGB; glowing parts
   also write some alpha, so they screen over the page behind the transparent canvas and never leave dark boxes. */
import * as THREE from '../../vendor/three.min.js';

const TAU = Math.PI * 2, MAXN = 4, rnd = (a, b) => a + Math.random() * (b - a), sat = (x) => Math.min(1, Math.max(0, x));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), pal = (s) => s.split(' ').map((h) => rgb('#' + h));

/* ---------- shaders ---------- */
const LIB = `
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.54+ns(p*2.1+7.)*.29+ns(p*4.3+3.)*.17;}
vec4 lit(vec3 c,float a){c*=max(a,0.);return vec4(c,min(1.,max(c.r,max(c.g,c.b))*.85));}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec3 heat(vec3 a,vec3 b,vec3 c,vec3 d,float k){return k<.33?mix(d,c,k*3.):k<.66?mix(c,b,k*3.-1.):mix(b,a,min(1.,k*3.-2.));}
`;
const base = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, ...o });

/* Strips run from the nozzle (u=0) backwards. `path` sets c (offset), w (half width) and, if it likes, sd (fixed side).
   H and K are the head and the tail of the visible part, so a trail shoots out and later detaches and flies off. */
function strip({ n = 1, seg = 40, path, frag, tube, torus }) {
  const src = torus ? new THREE.TorusGeometry(1, torus, 8, 48) : new THREE.PlaneGeometry(1, 1, tube ? 48 : seg, tube ? 24 : 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = src.index; geo.attributes.position = src.attributes.position; geo.attributes.uv = src.attributes.uv;
  const noz = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * n * 4), 4), id = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * n * 2), 2); noz.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < MAXN * n; i++) id.setXY(i, Math.floor(i / MAXN), i % MAXN);
  geo.setAttribute('aN', noz); geo.setAttribute('aI', id);
  const mat = base({
    uniforms: { T: { value: 0 }, P: { value: 0 }, H: { value: 0 }, K: { value: -0.3 }, D: { value: 1 } },
    vertexShader: `attribute vec4 aN;attribute vec2 aI;uniform float T,P,H,K,D;varying float vU,vV;varying vec2 vI;varying float vX;${LIB}
      ${path}
      void main(){float r=aN.w;vI=aI;vX=1.;vec3 c,sd=vec3(0),q;float w;
      ${torus ? `float u=fract(T*1.05+aI.x/${n}.);vU=u;vV=uv.y;path(u,r,c,w,sd);q=aN.xyz+c+vec3(position.z,position.y,position.x)*vec3(.5+w,w,w);`
    : `float u=uv.x;vU=u;vV=uv.y*2.-1.;path(u,r,c,w,sd);
      ${tube ? `float a=uv.y*${TAU};q=aN.xyz+c+vec3(0,cos(a),sin(a))*w;`
      : `if(dot(sd,sd)<.01){vec3 c2,s2;float w2;path(u+.009,r,c2,w2,s2);vec3 c3;float x3=vX;path(u-.009,r,c3,w2,s2);vX=x3;vec3 tn=normalize(c2-c3);vec3 g=aN.xyz+c;sd=normalize(cross(tn,normalize(cameraPosition-g))+vec3(0,1e-4,0));}q=aN.xyz+c+sd*w*vV;`}`}
      q.y=max(q.y,.03);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `uniform float T,P,H,K,D;varying float vU,vV;varying vec2 vI;varying float vX;${LIB}
      ${frag}
      void main(){float s=smoothstep(H,H-.22,vU)*smoothstep(K-.02,K+.24,vU);if(s<.002)discard;gl_FragColor=shade(vU,vV,vI.x,vI.y)*s;}`
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5; m.userData.n = n; return m;
}

/* Soft sprites: glow, puff, streak, star, bubble, snowflake, ring, pixel, ember */
const GLOW = 0, PUFF = 1, STREAK = 2, STAR = 3, BUBBLE = 4, FLAKE = 5, RING = 6;
function sprites(max) {
  const q = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(); geo.index = q.index; geo.attributes.position = q.attributes.position;
  const at = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a.array; };
  const P = at('aP', 3), S = at('aS', 3), C = at('aC', 4), F = at('aF', 3), V = at('aV', 3);
  const mat = base({
    vertexShader: `attribute vec3 aP,aS,aF,aV;attribute vec4 aC;varying vec2 vP;varying vec4 vC;varying vec3 vF;varying float vY;
      void main(){vP=position.xy;vC=aC;vF=aF;vec4 m=viewMatrix*vec4(aP,1.);vec2 d=vec2(cos(aS.z),sin(aS.z));float sx=aS.x;
      if(aF.x==2.){vec3 v=(viewMatrix*vec4(aV,0.)).xyz;float l=length(v.xy);d=l>1e-4?v.xy/l:vec2(1,0);sx=max(aS.y,sx*l/max(length(v),1e-4));}
      vec2 of=d*position.x*sx+vec2(-d.y,d.x)*position.y*aS.y;m.xy+=of;vY=aF.x<1.5?aP.y+dot(viewMatrix[1].xy,of):9.;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 vP;varying vec4 vC;varying vec3 vF;varying float vY;${LIB}
      void main(){vec2 p=vP;float d=length(p),a=0.,k=vF.x;vec3 c=vC.rgb;
      if(k<.5){a=max(0.,1.-d);a*=a;}
      else if(k<1.5){float n=fbm(p*1.7+vF.z*17.);a=smoothstep(1.,.15,d+(n-.5)*1.1)*smoothstep(1.,.8,d);c*=.72+.6*n;}
      else if(k<2.5){float t=p.x*.5+.5,y=abs(p.y)/(.15+.85*t);a=max(0.,1.-y)*t*smoothstep(1.,.86,p.x);c=mix(c,vec3(1),a*a*.8);}
      else if(k<3.5){float x=abs(p.x*p.y);a=max(0.,1.-d)*(.012/(x+.012))+smoothstep(.22,0.,d);c=mix(c,vec3(1),smoothstep(.35,0.,d));}
      else if(k<4.5){float e=fwidth(d)*1.5,in1=smoothstep(1.,1.-e,d),an=atan(p.y,p.x);vec3 ir=.62+.38*cos(6.28*(d*1.1+vF.z+.16*sin(an*2.+vF.z*9.))+vec3(0,2.1,4.2));
        float rim=smoothstep(.55,.97,d);float hi=smoothstep(.2,.1,length((p-vec2(-.42,.46))*vec2(1.,1.5)*mat2(.8,.6,-.6,.8)))+.7*smoothstep(.09,.04,length(p-vec2(.45,-.5)))+.55*smoothstep(.08,.02,abs(d-.78))*smoothstep(.5,.9,dot(p/max(d,.01),vec2(.7,-.71)));
        c=mix(ir,vec3(1),clamp(hi,0.,1.));a=in1*clamp(.13+rim*.8+hi,0.,1.);}
      else if(k<5.5){float an=atan(p.y,p.x),s=mod(an,1.0472)-.5236;vec2 q=d*vec2(cos(s),abs(sin(s)));float t=.03+fwidth(p.x)*.9;
        a=smoothstep(t,t*.4,q.y)*step(q.x,.95);float b=min(abs(q.y-(q.x-.38)*.9),abs(q.y-(q.x-.62)*.9));a=max(a,smoothstep(t*1.1,t*.4,b)*step(q.y,q.x>.62&&q.y<(q.x-.5)*.9?.2:.3)*step(.38,q.x)*step(q.x,.92));a+=.12*max(0.,1.-d);}
      else{float r=abs(d-.82);a=smoothstep(.16,0.,r);}
      a*=vC.a*smoothstep(0.,.4,vY);gl_FragColor=mix(vec4(c*a,a),lit(c,a),vF.y);}`
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 6; geo.instanceCount = 0; let n = 0;
  return {
    mesh: m, begin() { n = 0; },
    push(p, o, add) {
      if (n >= max) return; const i = n * 3, j = n * 4; n++;
      P[i] = p.x; P[i + 1] = p.y; P[i + 2] = p.z; S[i] = o.sx; S[i + 1] = o.sy; S[i + 2] = o.rz; C[j] = o.c[0]; C[j + 1] = o.c[1]; C[j + 2] = o.c[2]; C[j + 3] = o.a;
      F[i] = o.id; F[i + 1] = add; F[i + 2] = p.r; V[i] = p.vx; V[i + 1] = p.vy; V[i + 2] = p.vz;
    },
    end() { geo.instanceCount = n; m.visible = n > 0; for (const k in geo.attributes) if (k !== 'position') geo.attributes[k].needsUpdate = true; }
  };
}

/* Small solid pieces with their own simple studio light, so they stay bright and never need shadows */
function solids(geo, max, look) {
  const mat = base({ transparent: false, depthWrite: true,
    vertexShader: `varying vec3 vN,vW,vC;varying vec2 vUv;void main(){vUv=uv;vC=instanceColor;vec4 w=instanceMatrix*vec4(position,1.);vN=mat3(instanceMatrix)*normal;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vN,vW,vC;varying vec2 vUv;void main(){vec3 v=normalize(cameraPosition-vW),n=normalize(vN);if(dot(n,v)<0.)n=-n;
      float l=.62+.42*dot(n,normalize(vec3(-.25,.85,.4))),s=pow(max(0.,dot(n,normalize(v+vec3(.2,.9,.4)))),28.),f=pow(1.-max(0.,dot(n,v)),2.5);vec3 c=vC;${look}
      gl_FragColor=vec4(min(c,1.),1.);}` });
  const m = new THREE.InstancedMesh(geo, mat, max); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; let n = 0;
  return {
    mesh: m, begin() { n = 0; },
    push(p, o) { if (n >= max) return; d3.position.set(p.x, p.y, p.z); d3.rotation.set(o.rx, o.ry, o.rz); d3.scale.set(o.sx, o.sy, o.sz); d3.updateMatrix(); m.setMatrixAt(n, d3.matrix); m.instanceColor.setXYZ(n, o.c[0], o.c[1], o.c[2]); n++; },
    end() { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  };
}
const d3 = new THREE.Object3D();
/* Bends a flat grid into a shape: f(u, v) -> [x, y, z] */
function bend(nx, ny, f) { const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(uv.getX(i), uv.getY(i))); g.computeVertexNormals(); return g; }
const petalGeo = () => bend(6, 6, (u, v) => { const w = 0.52 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.06 + v * 0.86)), 0.75), x = (u - 0.5) * 2; return [x * w, v - 0.5 - 0.13 * (1 - Math.abs(x)) * Math.pow(v, 8), x * x * 0.24 + (v - 0.5) * (v - 0.5) * 0.5]; });
const paperGeo = () => bend(4, 1, (u, v) => [u - 0.5, (v - 0.5) * 0.62, (u - 0.5) * (u - 0.5) * 0.7]);
const curlGeo = () => bend(44, 1, (u, v) => { const a = u * TAU * 2.6, r = 0.1 + 0.05 * u; return [(u - 0.5) + (v - 0.5) * 0.12, Math.cos(a) * r, Math.sin(a) * r]; });
const shardGeo = () => new THREE.OctahedronGeometry(1, 0);
const cubeGeo = () => new THREE.BoxGeometry(1, 1, 1);

/* ---------- jet bodies ---------- */
const PATH = (len, w, c) => `void path(float u,float r,out vec3 c,out float w,out vec3 sd){sd=vec3(0);c=vec3(-u*${len},${c || '0.,0.'});w=${w};}`;
const JET = {
  /* roaring fire: a fat, eroded flame with a white-hot root */
  flame: { path: PATH('3.5*(.45+.55*P)', 'r*(.85+2.1*sin(3.14*pow(u,.72)))', 'u*u*.22,0.'), frag: `vec4 shade(float u,float v,float a,float b){float wv=ns(vec2(u*5.-T*5.,v*2.+b*3.))*1.2,n=fbm(vec2(u*4.6-T*6.5+wv,v*1.7+b*9.+wv*.7)),m=fbm(vec2(u*7.-T*10.+v*1.3,v*3.8+b*5.+wv));
    float y=abs(v)*(1.+.25*u),f=1.-y*y*1.05-pow(u,1.1)*1.12+(n-.52)*(.35+1.35*u)+(m-.5)*.6*u;f*=smoothstep(1.,.7,u);float k=smoothstep(0.,.95,f);float core=exp(-pow(v*(2.3+1.5*u),2.))*smoothstep(.6,.05,u);
    return lit(heat(vec3(1,.97,.8),vec3(1,.72,.2),vec3(1,.32,.05),vec3(.55,.05,.03),k*(1.-.35*u))+core*vec3(.5,.55,.6),smoothstep(0.,.3,f)*(.55+.45*k)*smoothstep(1.,.8,abs(v)));}` },
  /* tight plasma lance with shock diamonds */
  ion: { path: PATH('4.1*(.6+.4*P)', 'r*(1.9-1.1*u)'), frag: `vec4 shade(float u,float v,float a,float b){float y=abs(v),x=u*9.+.12*sin(T*9.),q=abs(fract(x)-.5)*2.,fade=smoothstep(1.,.35,u);
    float env=.13+.33*q*(1.-.5*u);float dia=smoothstep(env+.05,env-.12,y)*(.25+.75*pow(1.-q,1.2)+.0)*smoothstep(.95,.2,u);float node=exp(-pow((1.-q)*4.2,2.)-y*y*36.)*smoothstep(1.,.4,u);
    float core=exp(-y*y*190.),sheath=smoothstep(.07,0.,abs(y-env-.05))*.55,halo=exp(-y*y*7.)*.42*smoothstep(1.,.7,y);float n=.75+.5*ns(vec2(u*24.-T*30.,v*3.));
    return lit(vec3(.12,.42,1.)*halo*n+vec3(.25,.75,1.)*(dia*.8+sheath*n)+vec3(.9,1.,1.)*(core*1.1+node*1.3),fade);}` },
  /* pale foam that the bubbles are blown from */
  bubbles: { path: PATH('1.15', 'r*(1.+1.5*u)', '.1*u*u,0.'), frag: `vec4 shade(float u,float v,float a,float b){float n=fbm(vec2(u*4.-T*3.,v*2.+b));float k=smoothstep(.1,.7,1.-v*v-u+(n-.5)*.9);vec3 c=.72+.28*cos(6.28*(u*1.2+v*.4-T*.4)+vec3(0,2.1,4.2));return vec4(c,1.)*k*.6;}` },
  /* warm muzzle blast in spikes, like a party cannon */
  confetti: { path: PATH('1.1*(.35+.65*P)', 'r*(1.+3.4*u)'), frag: `vec4 shade(float u,float v,float a,float b){float ray=.5+.5*sin(v*17.+ns(vec2(T*5.,v*3.))*5.);float k=smoothstep(0.,.9,1.-v*v-u*1.05+(ray-.6)*.8*u);return lit(mix(vec3(1.,.45,.55),vec3(1.,.95,.7),k),k*.95);}` },
  /* long violet tongues that lick upwards and split */
  embers: { n: 5, path: `void path(float u,float r,out vec3 c,out float w,out vec3 sd){sd=vec3(0);float i=aI.x,g=6.28*i/5.;c=vec3(-u*(2.5+.55*sin(i*4.)+.35*sin(T*2.6+i*2.)),u*u*(.25+.22*i)+r*.5*cos(g)+.17*u*sin(u*6.-T*8.+i*1.9),r*.5*sin(g)+.3*u*sin(g*2.+1.)+.15*u*sin(u*5.-T*6.5+i*2.7));w=r*(.75+1.35*sin(3.14*pow(u,.6)));}`,
    frag: `vec4 shade(float u,float v,float a,float b){float n=fbm(vec2(u*3.6-T*4.6+a*7.,v*1.3+a*3.+b)),y=abs(v),f=1.-y*1.05-u*.92+(n-.5)*(.5+1.2*u);float k=smoothstep(0.,1.,f),e=smoothstep(.0,.16,f)*smoothstep(.5,.12,f);
    return lit(mix(mix(vec3(.3,.06,.85),vec3(.86,.2,1.),k),vec3(1.,.88,1.),pow(k,2.2))+e*vec3(.35,.1,.5),smoothstep(0.,.2,f)*(.42+.5*k)*smoothstep(1.,.75,y));}` },
  /* two winding breezes that carry the petals */
  petals: { n: 3, seg: 90, path: `void path(float u,float r,out vec3 c,out float w,out vec3 sd){sd=vec3(0);float g=u*10.5-T*7.+aI.x*2.094,R=r*.5+(D*.62-r*.5)*smoothstep(0.,.7,u);c=vec3(-u*3.9,R*cos(g)+.1*u,R*sin(g));w=.025+.1*sin(3.14*min(1.,u*1.05));}`,
    frag: `vec4 shade(float u,float v,float a,float b){float n=ns(vec2(u*14.-T*7.,v*2.+a*5.));float k=(1.-v*v)*smoothstep(1.,.5,u)*(.35+.65*n);return lit(mix(vec3(1.,.5,.72),vec3(1.,.93,.96),k*k),k*.62);}` },
  /* wide cone of cold vapour */
  frost: { path: PATH('3.3*(.5+.5*P)', 'r*(.9+5.2*pow(u,.85))', '-.12*u*u,0.'), frag: `vec4 shade(float u,float v,float a,float b){float n=fbm(vec2(u*3.4-T*3.4,v*(1.+2.2*u)+b*4.)),m=ns(vec2(v*13.+b*3.,u*1.5-T*2.5));float k=smoothstep(.05,.8,1.-v*v-pow(u,1.5)+(n-.55)*1.25*(.35+u))*(1.-.45*u);
    float c=exp(-v*v*22.)*smoothstep(.6,0.,u);return over(lit(vec3(.75,.95,1.),c),vec4(mix(vec3(.5,.78,.96),vec3(.95,.99,1.),n+.25*m),1.)*k*(.42+.35*m)*smoothstep(1.,.65,u)*smoothstep(1.,.7,abs(v)));}` },
  /* a stepped 8-bit flame */
  pixels: { path: PATH('2.1', 'r*2.4'), frag: `vec4 shade(float u,float v,float a,float b){vec2 g=vec2(floor(u*17.),floor(v*3.5+.5)),q=vec2(fract(u*17.),fract(v*3.5+.5));float t=floor(T*3.),U=(g.x+.5)/17.,V=abs(g.y)/3.6;float f=1.12-V*(.55+.5*U)-U*1.05-step(.2,V)*step(U,.06)-step(.5,V)*step(U,.14)-step(.8,V)*step(U,.26)+(h2(vec2(g.x-t,g.y+b*7.))-.5)*(.25+1.1*U);if(f<.16)return vec4(0);
    vec3 c=f>.8?vec3(1.,1.,.85):f>.56?vec3(1.,.87,.15):f>.36?vec3(1.,.38,.3):vec3(.85,.15,.75);float e=step(.09,q.x)*step(.09,q.y);return vec4(c*(.72+.28*e),1.);}` },
  /* a flowing silk ribbon with seven soft bands */
  rainbow: { seg: 80, path: `void path(float u,float r,out vec3 c,out float w,out vec3 sd){float e=smoothstep(0.,.5,u),k=T*4.2;c=vec3(-u*4.2,e*(.2*sin(u*7.5-k)+.12)+.06*u,e*.2*sin(u*5.-k*.8+1.));float g=(.42*sin(u*5.5-k*.7)+.3)*e;sd=vec3(0,cos(g),sin(g));w=mix(r*.8,D*.44,smoothstep(0.,.32,u));}`,
    frag: `vec3 band(float k){return clamp(vec3(abs(k*6.-3.)-1.,2.-abs(k*6.-2.),2.-abs(k*6.-4.)),0.,1.);}
    vec4 shade(float u,float v,float a,float b){float x=(1.-v)*3.5,i=floor(x),f=fract(x),e=fwidth(x);float k=(i+smoothstep(1.-max(.25,e),1.,f))/7.;vec3 c=mix(band(k*.83),vec3(1),.12);float sh=.5+.5*sin(u*7.5-T*4.2+1.2+v*.4);c=c*(.78+.3*sh)+pow(sh,7.)*.24+smoothstep(.2,0.,u)*.55;
    float rag=ns(vec2(i*3.7+b*9.,u*3.-T*2.6)),t=smoothstep(1.,.62,u+rag*.34),d=smoothstep(1.,1.-fwidth(v)*2.-.03,abs(v));return vec4(min(c,1.),1.)*t*d*.96;}` },
  /* arcs that fade in and out one after another; each parent has branches of its own and they never blink fast */
  lightning: { n: 7, seg: 90, path: `float zg(float x,float s){float i=floor(x);return mix(h2(vec2(i,s)),h2(vec2(i+1.,s)),fract(x))-.5;}
    vec2 jag(float u,float s){float e=smoothstep(0.,.12,u)*(.5+.75*u);return e*vec2(zg(u*8.,s)*1.05+zg(u*21.,s+3.)*.34+zg(u*47.,s+9.)*.12,zg(u*8.,s+5.)*1.05+zg(u*21.,s+7.)*.34);}
    void path(float u,float r,out vec3 c,out float w,out vec3 sd){sd=vec3(0);float i=aI.x,p=mod(i,2.),t=T*.8+p*.5,s=mod(floor(t),37.)*2.3+p*11.+aI.y*5.1,L=3.9,e=fract(t);vX=smoothstep(0.,.14,e)*(1.-smoothstep(.45,1.,e));
    if(i<2.){c=vec3(-u*L,jag(u,s));w=.18-.07*u;}else{float b=.12+.16*(i-2.)*.5+.12*h2(vec2(s,i)),l=.32-.02*i,q=b+u*l;vec2 j=jag(b,s);float g=6.28*h2(vec2(i,s+2.));if(i<4.)g=3.5;c=vec3(-q*L,j+(jag(q,s+i*3.)-jag(b,s+i*3.))*.6+vec2(cos(g),sin(g))*u*(.45+.4*b));w=.13*(1.-.75*u);}}`,
    frag: `vec4 shade(float u,float v,float a,float b){float y=abs(v),g=exp(-y*y*6.)*smoothstep(1.,.6,y),c=smoothstep(.14,.04,y);float f=a<2.?smoothstep(1.,.7,u):smoothstep(1.,.6,u);return lit(vec3(.42,.34,1.)*g*.95+vec3(.95,.97,1.)*c,vX*f);}` },
  /* swirling tunnel wall; the dark inside gives it depth */
  wormhole: { tube: 1, path: `void path(float u,float r,out vec3 c,out float w,out vec3 sd){sd=vec3(0);c=vec3(-u*3.6,.07*u*sin(u*4.-T*3.),.07*u*cos(u*4.-T*3.));w=mix(r*.9,D*.72,pow(u,.75));}`,
    frag: `vec4 shade(float u,float v,float a,float b){float g=v*3.14159,z=g*2.+log(u+.12)*5.+T*5.;vec2 q=vec2(cos(z*.5),sin(z*.5));float n=fbm(q*1.6+vec2(u*2.5+T*.9,b*3.));float s=pow(.5+.5*sin(z*1.),3.),t=pow(.5+.5*sin(z*2.+n*3.),6.),f=smoothstep(1.,.45,u);
    vec3 c=mix(vec3(.16,.95,.85),vec3(.95,.25,.95),smoothstep(.1,.9,u+(n-.5)*.7));return over(lit(c,(s*.55*n*1.5+t*.5)*f+smoothstep(.16,0.,u)*.6),vec4(.045,.01,.13,1.)*.42*f);}` }
};
const RINGS = { n: 5, torus: 0.036, path: `void path(float u,float r,out vec3 c,out float w,out vec3 sd){sd=vec3(0);c=vec3(-u*3.6,.07*u*sin(u*4.-T*3.),.07*u*cos(u*4.-T*3.));w=mix(r,D*.86,pow(u,.7));}`,
  frag: `vec4 shade(float u,float v,float a,float b){vec3 c=mix(vec3(.75,1.,.95),mix(vec3(.2,.9,1.),vec3(1.,.35,.95),smoothstep(.3,.8,u)),smoothstep(0.,.3,u));return vec4(c,1.)*smoothstep(1.,.6,u)*smoothstep(0.,.06,u);}` };

/* ---------- kinds ----------
   types: rate per second, burst on ignition, add (glows) or solid (index into kind.solids).
   make(p, t, r) sets up a new particle at the nozzle; draw(p, t, k, o) sets its look at life k (0..1). */
const ramp = (o, c, k) => { const f = sat(k) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(f)), t = f - i; for (let j = 0; j < 3; j++) o.c[j] = c[i][j] + (c[i + 1][j] - c[i][j]) * t; };
const tint = (o, c, w = 0) => { for (let j = 0; j < 3; j++) o.c[j] = c[j] + (1 - c[j]) * w; };
const sq = (o, id, s, a) => { o.id = id; o.sx = o.sy = s; o.a = a; };
const go = (p, x, s, l) => { p.vx = -x; p.vy = rnd(-s, s); p.vz = rnd(-s, s); p.l = l; };
const spin = (p, o, w) => { o.rx = p.r * 9 + p.a * w * (p.r - 0.3); o.ry = p.r * 23 + p.a * w * 0.7; o.rz = p.r * 41 + p.a * w * 0.4; };
const FIRE = pal('fff4c4 ffc043 ff6a16 b81f0c 3a0a08'), PARTY = pal('ffd136 f0559f 49b4ea 8fce1c ff7a2e a86bff fff6e8'), VIO = pal('ffffff f0b0ff b04dff 5a1fd0'), PETAL = pal('ffc4d8 ff9dbf ffdfe9 f77fae fff2f6'), ICE = pal('ffffff bfeaff 7fc8f5'), ARC = pal('ff3f6e ffc61a 2fd3ff 7bea3a b45cff ff8a2a'), BOW = pal('ff5a5a ffb03a fff06a 6af08a 5ac8ff b48aff');

const KINDS = {
  flame: { glow: ['#ff7a22', 1], types: [{ rate: 105, add: 1 }, { rate: 34, burst: 14, add: 1 }, { rate: 13 }],
    make(p, t) { if (t === 0) { go(p, rnd(5.4, 8.4), 0.6, rnd(0.3, 0.66)); p.d = 1.3; p.g = 1.2; p.s = rnd(0.08, 0.17); } else if (t === 1) { go(p, rnd(5, 9), 1.5, rnd(0.35, 0.75)); p.d = 1.6; p.g = -2.5; p.s = rnd(0.014, 0.026); } else { go(p, rnd(3, 4), 0.3, rnd(0.7, 1.15)); p.x -= 1.7; p.d = 1.6; p.g = 0.9; p.s = rnd(0.16, 0.26); } },
    draw(p, t, k, o) { if (t === 0) { ramp(o, FIRE, 0.2 + k * 0.8); sq(o, PUFF, p.s * (0.45 + 1.8 * k), 0.6 * Math.min(1, k * 8) * (1 - k * k)); o.rz = p.r * 6 + p.a * 3; } else if (t === 1) { ramp(o, FIRE, k * 0.6); o.id = STREAK; o.sx = p.s * 7; o.sy = p.s; o.a = 1 - k * k; } else { tint(o, SMOKE); sq(o, PUFF, p.s * (0.8 + 1.7 * k), 0.34 * Math.sin(Math.PI * Math.sqrt(k))); o.rz = p.r * 6 + p.a; } } },
  ion: { glow: ['#2f8bff', 0.95], types: [{ rate: 85, add: 1 }, { rate: 26, add: 1 }],
    make(p, t, r) { const a = rnd(0, TAU); p.y += Math.cos(a) * r * 0.8; p.z += Math.sin(a) * r * 0.8; go(p, rnd(9, 13), 0.08, t ? rnd(0.2, 0.34) : rnd(0.24, 0.4)); p.s = t ? rnd(0.03, 0.055) : rnd(0.008, 0.016); if (t) p.vx *= 0.8; },
    draw(p, t, k, o) { tint(o, BLUE, 0.35 * (1 - k)); if (t) { sq(o, STAR, p.s * (1.6 - k), 1 - k); o.rz = 0; } else { o.id = STREAK; o.sx = 0.24; o.sy = p.s; o.a = (1 - k) * Math.min(1, k * 9); } } },
  bubbles: { glow: ['#8fe6ff', 0.4], types: [{ rate: 46, burst: 8 }, { rate: 34 }, {}, {}],
    make(p, t, r, from) {
      if (t < 2) { const big = t === 0; p.y += rnd(-r, r) * 0.7; go(p, big ? rnd(2, 5.8) : rnd(2.6, 6.4), big ? 0.55 : 0.75, big ? rnd(0.7, 1.45) : rnd(0.4, 1)); p.d = 0.8; p.g = 0.55; p.s = big ? rnd(0.08, 0.2) * (Math.random() < 0.15 ? 1.4 : 1) : rnd(0.025, 0.055); p.pop = 1; }
      else if (t === 2) { p.l = 0.24; p.s = from.s; } else { go(p, 0, 1.3, rnd(0.18, 0.3)); p.vx = rnd(-1.3, 1.3); p.g = -4; p.s = 0.014; } },
    draw(p, t, k, o) { if (t < 2) { const w = Math.sin(p.a * 7 + p.r * 9), g = Math.min(1, p.a * 5) * (1 + 0.12 * k); p.vy += Math.cos(p.a * 4 + p.r * 20) * 0.012; p.vz += Math.sin(p.a * 3.4 + p.r * 30) * 0.012; o.id = BUBBLE; o.sx = p.s * g * (1 + 0.06 * w); o.sy = p.s * g * (1 - 0.06 * w); o.a = 0.95; o.rz = 0; } else if (t === 2) { tint(o, ICE[1], 0.3); sq(o, RING, p.s * (1 + 0.7 * k), (1 - k) * 0.8); } else { tint(o, ICE[1], 0.5); o.id = STREAK; o.sx = 0.05; o.sy = p.s; o.a = 1 - k; } },
    die(p, t, add) { if (t === 0 && p.s > 0.1) { add(2, p); add(3, p); add(3, p); add(3, p); } } },
  confetti: { glow: ['#ffc65a', 0.55], solids: [() => [paperGeo(), 230, 'c=c*l+s*.55;'], () => [curlGeo(), 34, 'c=c*(l*.95+.08)+s*.4;']], types: [{ rate: 120, burst: 55, solid: 0 }, { rate: 14, burst: 7, solid: 1 }, { rate: 5, burst: 12 }, { rate: 16, burst: 8, add: 1 }],
    make(p, t) { if (t === 0) { go(p, rnd(3.5, 9.5), 1.7, rnd(0.8, 1.5)); p.vy += 0.9; p.d = 2.1; p.g = -1.9; p.s = rnd(0.07, 0.125); } else if (t === 1) { go(p, rnd(5, 9), 1.2, rnd(0.9, 1.5)); p.vy += 1; p.d = 2.2; p.g = -1.5; p.s = rnd(0.36, 0.6); } else if (t === 2) { go(p, rnd(1.5, 4), 0.8, rnd(0.4, 0.75)); p.d = 3; p.g = 0.4; p.s = rnd(0.13, 0.24); } else { go(p, rnd(4, 8), 1.6, rnd(0.35, 0.7)); p.d = 2; p.g = -1; p.s = rnd(0.05, 0.09); } p.c = Math.floor(rnd(0, 7)); },
    draw(p, t, k, o) { const e = Math.min(1, p.a * 9, (1 - k) * 6); if (t === 0) { tint(o, PARTY[p.c]); o.sx = o.sy = o.sz = p.s * e; spin(p, o, 13); p.vz += Math.sin(p.a * 9 + p.r * 40) * 0.035; } else if (t === 1) { tint(o, PARTY[p.c]); o.sx = p.s * e * Math.min(1, 0.3 + p.a * 2.4); o.sy = o.sz = p.s * e * 0.8; o.rx = p.a * 8 * (p.r > 0.5 ? 1 : -1); o.ry = Math.sin(p.r * 30) * 0.7; o.rz = Math.sin(p.a * 2.4 + p.r * 20) * 0.7; } else if (t === 2) { tint(o, PARTY[6]); sq(o, PUFF, p.s * (0.7 + 1.4 * k), 0.5 * (1 - k)); o.rz = p.r * 6; } else { tint(o, PARTY[0], 0.3); sq(o, STAR, p.s, 1 - k); o.rz = p.r; } } },
  embers: { glow: ['#a02bff', 1], types: [{ rate: 95, burst: 20, add: 1 }, { rate: 40, add: 1 }, { rate: 14 }],
    make(p, t) { if (t === 0) { go(p, rnd(2, 7), 0.55, rnd(0.6, 1.35)); p.d = 1.2; p.g = 1.7; p.s = rnd(0.016, 0.034); } else if (t === 1) { go(p, rnd(3, 5), 0.4, rnd(0.35, 0.65)); p.d = 1.5; p.g = 2.4; p.s = rnd(0.12, 0.2); } else { go(p, rnd(2, 3.4), 0.3, rnd(0.7, 1.1)); p.x -= 0.7; p.y += 0.15; p.d = 1.2; p.g = 1.3; p.s = rnd(0.14, 0.24); } },
    draw(p, t, k, o) { if (t === 0) { p.vy += Math.sin(p.a * 8 + p.r * 40) * 0.05; p.vz += Math.cos(p.a * 7 + p.r * 60) * 0.05; ramp(o, VIO, k * 0.9); sq(o, GLOW, p.s * 2.6, (1 - k * k) * 1.6); } else if (t === 1) { ramp(o, VIO, 0.35 + k * 0.65); sq(o, PUFF, p.s * (0.7 + k), 0.5 * (1 - k) * Math.min(1, k * 6)); o.rz = p.r * 6 - p.a * 2; } else { tint(o, DUSK); sq(o, PUFF, p.s * (0.8 + 1.4 * k), 0.3 * Math.sin(Math.PI * k)); o.rz = p.r * 6; } } },
  petals: { glow: ['#ff8fb8', 0.5], solids: [() => [petalGeo(), 200, 'c=mix(c*vec3(.93,.62,.75),mix(c,vec3(1),.25),smoothstep(0.,.75,vUv.y))*(l*.8+.26)+s*.12;']], types: [{ rate: 105, burst: 14, solid: 0 }, { rate: 26, add: 1 }],
    make(p, t) { p.l = t ? rnd(0.5, 0.9) : rnd(0.9, 1.5); p.w = Math.floor(rnd(0, 3)) * TAU / 3 + rnd(-0.45, 0.45); p.s = t ? rnd(0.03, 0.06) : rnd(0.1, 0.19); p.v = rnd(0.75, 1.15); p.q = rnd(0.75, 1.25); p.c = Math.floor(rnd(0, 5)); },
    /* the petals ride the same helix as the breeze, then flutter down */
    draw(p, t, k, o, dt, D) { const u = Math.min(1.1, 1.02 * p.v * p.a * (1.15 - 0.3 * k)), g = p.w - p.a * (t ? 6 : 5.4), R = (0.05 + (D * 0.62 - 0.05) * Math.min(1, u * 1.7)) * p.q, f = Math.max(0, k - 0.55); p.x = p.ox - u * 3.9; p.y = Math.max(0.05, p.oy + Math.cos(g) * R + 0.1 * u - f * f * 2.4); p.z = p.oz + Math.sin(g) * R; const e = Math.min(1, p.a * 7, (1 - k) * 5); if (t) { tint(o, PETAL[3], 0.4); sq(o, STAR, p.s, 1 - k); o.rz = 0.4; } else { tint(o, PETAL[p.c]); o.sx = o.sy = o.sz = p.s * e; spin(p, o, 7); } } },
  frost: { glow: ['#8fdcff', 0.6], solids: [() => [shardGeo(), 90, 'c=c*(l*.75+.2)+s*.9+f*vec3(.35,.5,.55);']], types: [{ rate: 48 }, { rate: 34, burst: 6 }, { rate: 74, burst: 22, solid: 0 }, { rate: 26, add: 1 }],
    make(p, t) { if (t === 0) { go(p, rnd(3.4, 6), 0.8, rnd(0.55, 1.05)); p.d = 1.1; p.g = -0.45; p.s = rnd(0.16, 0.27); } else if (t === 1) { go(p, rnd(3, 6.4), 0.95, rnd(0.75, 1.4)); p.d = 1.1; p.g = -0.35; p.s = rnd(0.07, 0.16); } else if (t === 2) { go(p, rnd(5, 9), 1.25, rnd(0.4, 0.8)); p.d = 1; p.g = -1.8; p.s = rnd(0.06, 0.15); } else { go(p, rnd(2, 5), 0.9, rnd(0.4, 0.8)); p.s = rnd(0.04, 0.07); } p.c = Math.floor(rnd(0, 3)); },
    draw(p, t, k, o) { if (t === 0) { ramp(o, ICE, k); sq(o, PUFF, p.s * (0.6 + 1.9 * k), 0.3 * Math.min(1, k * 7) * (1 - k)); o.rz = p.r * 6 + p.a; } else if (t === 1) { p.vz += Math.sin(p.a * 5 + p.r * 30) * 0.02; tint(o, ICE[1], 0.7); sq(o, FLAKE, p.s * Math.min(1, p.a * 6), Math.min(1, (1 - k) * 3)); o.rz = p.r * 6 + p.a * (p.r - 0.5) * 5; } else if (t === 2) { const e = Math.min(1, p.a * 12, (1 - k) * 4); tint(o, ICE[1 + p.c % 2], 0.1); o.sx = p.s * 1.5 * e; o.sy = o.sz = p.s * 0.42 * e; o.rx = p.a * 8 + p.r * 9; o.ry = Math.atan2(p.vz, -p.vx) + (p.r - 0.5); o.rz = Math.atan2(p.vy, p.vx) + (p.r - 0.5) * 0.6; } else { tint(o, ICE[0]); sq(o, STAR, p.s * Math.sin(Math.PI * k), 1); o.rz = 0; } } },
  pixels: { glow: ['#ff5a9a', 0.55], solids: [() => [cubeGeo(), 330, 'vec2 e=abs(vUv-.5);float b=max(e.x,e.y);c=c*(l*.95+.12)*(b>.4?1.12:.94)+(b>.4?.1:0.);']], types: [{ rate: 74, burst: 26, solid: 0 }, { solid: 0 }],
    make(p, t, r, from) { if (t === 0) { go(p, rnd(2.4, 7.4), 1.1, rnd(0.35, 0.72)); p.vy += 0.9; p.d = 0.9; p.g = -3; p.s = rnd(0.1, 0.19); p.c = Math.floor(rnd(0, 6)); } else { p.vx = from.vx * 0.55 + rnd(-1.3, 1.3); p.vy = rnd(0.6, 2.6); p.vz = rnd(-1.5, 1.5); p.x += rnd(-0.05, 0.05); p.l = rnd(0.45, 0.85); p.g = -7.5; p.s = from.s * rnd(0.36, 0.52); p.c = Math.random() < 0.7 ? from.c : Math.floor(rnd(0, 6)); } p.b = 1; },
    draw(p, t, k, o) { const e = Math.min(1, p.a * 14, t ? Math.ceil((1 - k) * 5) / 4 : 1); tint(o, ARC[p.c], 0.7 * sat(1 - p.a * 6) + (t ? 0 : 0.6 * sat(k * 6 - 5))); o.sx = o.sy = o.sz = p.s * e; const q = t ? 0 : 1; o.rx = q * p.r * p.a * 5; o.ry = q * p.a * 3 * (p.r - 0.5); o.rz = q * p.a * 4; },
    die(p, t, add) { if (t === 0) for (let i = 0; i < 5; i++) add(1, p); } },
  rainbow: { glow: ['#ffd0f0', 0.5], types: [{ rate: 70, burst: 12, add: 1 }, { rate: 26, add: 1 }],
    make(p, t) { go(p, rnd(2.6, 5.6), 0.42, rnd(0.4, 0.95)); p.x -= rnd(0, 0.5); p.d = 0.7; p.g = t ? 0.2 : -0.5; p.s = t ? rnd(0.02, 0.035) : rnd(0.05, 0.12); p.c = Math.floor(rnd(0, 6)); },
    draw(p, t, k, o) { tint(o, BOW[p.c], 0.25); if (t) sq(o, GLOW, p.s * 2, 1 - k); else { sq(o, STAR, p.s * (0.35 + 0.65 * Math.abs(Math.sin(p.a * 5 + p.r * 9))) * Math.min(1, (1 - k) * 3), 1); o.rz = 0.15; } } },
  lightning: { glow: ['#6a5cff', 0.95], types: [{ rate: 46, burst: 16, add: 1 }, { rate: 26, add: 1 }],
    make(p, t) { if (t === 0) { go(p, rnd(2, 6), 2.1, rnd(0.2, 0.5)); p.x -= rnd(0, 1.8); p.d = 2.4; p.g = -3; p.s = rnd(0.01, 0.02); } else { go(p, rnd(5, 8), 0.4, rnd(0.3, 0.5)); p.s = rnd(0.14, 0.26); } },
    draw(p, t, k, o) { if (t === 0) { tint(o, VOLT, 0.4 * (1 - k)); o.id = STREAK; o.sx = 0.1; o.sy = p.s; o.a = 1 - k; } else { tint(o, VOLT2); sq(o, PUFF, p.s * (0.8 + k), 0.3 * Math.sin(Math.PI * k)); o.rz = p.r * 6 + p.a * 2; } } },
  wormhole: { glow: ['#46e6d0', 0.8], rings: 1, types: [{ rate: 95, burst: 20, add: 1 }, { rate: 34, burst: 8, add: 1 }],
    make(p, t) { p.l = rnd(0.55, 1); p.w = rnd(0, TAU); p.q = t ? rnd(0.5, 1) : rnd(0.7, 1.7); p.s = t ? rnd(0.06, 0.12) : rnd(0.012, 0.022); p.v = rnd(2.5, 4); p.c = Math.random(); },
    /* stars start far behind and spiral into the nozzle, faster as they get close */
    draw(p, t, k, o, dt, D) { const f = 1 - k * k, u = f * p.v, g = p.w + 3.6 * k * k, R = 0.03 + D * 0.72 * p.q * Math.pow(f, 0.8), y = p.oy + Math.cos(g) * R, z = p.oz + Math.sin(g) * R, x = p.ox - u; if (dt > 0) { p.vx = (x - p.x) / dt; p.vy = (y - p.y) / dt; p.vz = (z - p.z) / dt; } p.x = x; p.y = Math.max(0.05, y); p.z = z; ramp(o, HOLE, p.c); const e = Math.min(1, k * 5, f * 6); if (t) { sq(o, STAR, p.s * e, 1); o.rz = 0; } else { o.id = STREAK; o.sx = 0.07 + 0.2 * k; o.sy = p.s; o.a = e; } } }
};
const SMOKE = rgb('#8a7f96'), BLUE = rgb('#4aa8ff'), DUSK = rgb('#6a4a9a'), VOLT = rgb('#8f9bff'), VOLT2 = rgb('#5a48e0'), HOLE = pal('ffffff 8ffff0 c9a0ff ff9df0');

/* Pool of coloured light on the ground under the exhaust, faded before the edge of the stage */
function floorGlow(c) {
  const g = new THREE.PlaneGeometry(1, 1), m = new THREE.Mesh(g, base({ uniforms: { C: { value: new THREE.Vector3(...rgb(c)) }, P: { value: 0 }, A: { value: new THREE.Vector4() } },
    vertexShader: 'uniform vec4 A;varying vec2 v,w;void main(){v=position.xy*2.;w=vec2(A.x-1.1+v.x*1.9,A.z+v.y*A.w);gl_Position=projectionMatrix*viewMatrix*vec4(w.x,.018,w.y,1.);}',
    fragmentShader: `uniform vec3 C;uniform float P;varying vec2 v,w;${LIB}void main(){float a=max(0.,1.-length(v));gl_FragColor=lit(C,a*a*(3.-2.*a)*P*smoothstep(3.4,2.6,length(w)));}` }));
  m.frustumCulled = false; m.renderOrder = 4; return m;
}

export function createBoost(kind, scene) {
  if (!KINDS[kind]) kind = 'flame';
  const K = KINDS[kind], types = K.types, strips = [strip(JET[kind])]; if (K.rings) strips.push(strip(RINGS));
  const spr = sprites(300), sol = (K.solids || []).map((f) => solids(...f())), pool = Array.from({ length: 420 }, () => ({ on: false, t: 0, x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, a: 0, l: 1, s: 0.1, r: 0, w: 0, v: 0, q: 0, c: 0, d: 0, g: 0, pop: 0, b: 0 }));
  const gc = rgb(K.glow[0]), gs = K.glow[1], ground = floorGlow(K.glow[0]), all = [ground, ...strips, spr.mesh, ...sol.map((s) => s.mesh)]; all.forEach((m) => { m.visible = false; m.castShadow = m.receiveShadow = false; scene.add(m); });
  const o = { id: 0, sx: 0, sy: 0, sz: 0, rx: 0, ry: 0, rz: 0, a: 0, c: [0, 0, 0] }, dot = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0 }, acc = types.map(() => 0);
  let T = 0, P = 0, H = 0, Kt = -0.3, was = false, cur = 0, used = false;
  function add(t, from, n, age) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[cur = (cur + 1) % pool.length]; if (p.on) continue;
      p.on = true; p.t = t; p.x = p.ox = from.x; p.y = p.oy = from.y; p.z = p.oz = from.z; p.vx = p.vy = p.vz = p.d = p.g = p.b = 0; p.a = 0; p.r = Math.random();
      K.make(p, t, n, from); p.a = age || 0; p.x += p.vx * p.a; p.y += p.vy * p.a; p.z += p.vz * p.a; return;
    }
  }
  const pop = (t, from) => add(t, from, 0.1, 0);
  function emit(t, k, th, lift, age) { const n = th[k % th.length]; dot.x = n[0]; dot.y = n[1] + lift; dot.z = n[2]; add(t, dot, n[3], age); }
  return {
    update(dt, now, firing, th, lift) {
      lift = lift || 0; const N = Math.min(MAXN, th.length); let live = 0; T += dt;
      const D = N > 1 ? 0.78 : 1; /* twin exhausts get slimmer trails */
      if (firing && N) {
        if (!was) for (let t = 0; t < types.length; t++) for (let i = 0; i < (types[t].burst || 0); i++) emit(t, i, th, lift, Math.random() * 0.05);
        for (let t = 0; t < types.length; t++) { acc[t] += (types[t].rate || 0) * dt * (N > 1 ? 1.35 : 1); while (acc[t] >= 1) { acc[t]--; emit(t, Math.floor(Math.random() * N), th, lift, Math.random() * dt); } }
        used = true; if (Kt > 1.25 && !was) { H = 0; Kt = -0.3; } H = Math.min(1.25, H + dt * 5); Kt += (-0.3 - Kt) * Math.min(1, dt * 12);
      } else Kt = Math.min(1.3, Kt + dt * 2.2);
      was = firing; P += ((firing ? 1 : 0) - P) * Math.min(1, dt * (firing ? 11 : 5));
      const jet = used && N > 0 && Kt < 1.28; if (!firing && !jet) used = false;
      for (let i = 0; i < strips.length; i++) {
        const m = strips[i], u = m.material.uniforms, a = m.geometry.attributes.aN; m.visible = jet; if (!jet) continue;
        u.T.value = T; u.P.value = P; u.H.value = H; u.K.value = Kt; u.D.value = D; const n = m.userData.n; let j = 0;
        for (let v = 0; v < n; v++) for (let q = 0; q < N; q++, j++) { a.setXYZW(j, th[q][0], th[q][1] + lift, th[q][2], th[q][3]); m.geometry.attributes.aI.setXY(j, v, q); }
        a.needsUpdate = m.geometry.attributes.aI.needsUpdate = true; m.geometry.instanceCount = j;
      }
      /* once the button is released, leftovers age a little faster so everything is gone in time */
      const age = firing ? dt : dt * 1.25; spr.begin(); for (let i = 0; i < sol.length; i++) sol[i].begin();
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i]; if (!p.on) continue; p.a += age;
        if (p.a >= p.l) { p.on = false; if (K.die) K.die(p, p.t, pop); continue; }
        live++; const f = Math.max(0, 1 - p.d * dt), y = types[p.t]; p.vx *= f; p.vz *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.05) { p.y = 0.05; p.vy = p.b ? Math.abs(p.vy) * 0.5 : 0; }
        if (y.add) continue; K.draw(p, p.t, p.a / p.l, o, dt, D); if (y.solid == null) spr.push(p, o, 0); else sol[y.solid].push(p, o);
      }
      for (let i = 0; i < pool.length; i++) { const p = pool[i]; if (p.on && types[p.t].add) { K.draw(p, p.t, p.a / p.l, o, dt, D); spr.push(p, o, 1); } }
      /* nozzle flare and a wide halo along the jet */
      if (P > 0.01) for (let q = 0; q < N; q++) {
        dot.x = th[q][0] - 0.05; dot.y = th[q][1] + lift; dot.z = th[q][2]; dot.r = 0; o.rz = 0; for (let j = 0; j < 3; j++) o.c[j] = gc[j]; const r = th[q][3];
        sq(o, GLOW, r * 5.2 * (0.6 + 0.4 * P), 0.75 * P * gs); spr.push(dot, o, 1); dot.x -= 0.75; dot.vx = -1; sq(o, GLOW, r * 9, 0.3 * P * gs); spr.push(dot, o, 1); dot.x += 0.72;
        for (let j = 0; j < 3; j++) o.c[j] = 0.65 + 0.35 * gc[j]; sq(o, GLOW, r * 1.9, P * (0.35 + 0.65 * gs)); spr.push(dot, o, 1);
      }
      spr.end(); for (let i = 0; i < sol.length; i++) sol[i].end();
      ground.visible = P > 0.01 && N > 0; if (ground.visible) { let z = 0, w = 0; for (let q = 0; q < N; q++) { z += th[q][2] / N; w = Math.max(w, Math.abs(th[q][2])); } ground.material.uniforms.A.value.set(th[0][0], 0, z, 0.9 + w); ground.material.uniforms.P.value = 0.5 * P * gs; }
      return !!firing || live > 0 || jet || P > 0.01;
    },
    dispose() { all.forEach((m) => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); if (m.isInstancedMesh) m.dispose(); }); }
  };
}
