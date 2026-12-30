// AURELIA RESIDENCES walkthrough - GPU programs
const GL_COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D;
`;
const GL_LIGHT = `
// uNight: 0 = daylight set, 1 = night set; in between both are read and blended, like dusk falling
uniform vec3 uEye, uSun, uSunCol, uAmb, uHaze; uniform float uExp, uTime, uNight; uniform int uP0, uP1, uSky, uHigh;
uniform vec4 uPlo[26], uPhi[26]; uniform sampler2DArray tRef0, tRef1, tRef0N, tRef1N; uniform sampler3D tLut; uniform vec4 uClip;
vec3 display(vec3 c){ c = clamp((log2(max(c*exp2(uExp), 1e-6))+10.)/16.5, 0., 1.); vec3 o = texture(tLut, c*(39./40.)+.5/40.).rgb;
  float n = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); return o+(n-.5)/255.; }
vec2 oct(vec3 d){ d /= abs(d.x)+abs(d.y)+abs(d.z); return d.z >= 0. ? d.xy : (1.-abs(d.yx))*vec2(d.x >= 0. ? 1. : -1., d.y >= 0. ? 1. : -1.); }
vec3 ref0(vec3 d, int p){ vec3 q = vec3((oct(d)*.5+.5)*(252./256.)+2./256., float(p)), c = vec3(0.); if(uNight < 1.) c += textureLod(tRef0, q, 0.).rgb*(1.-uNight); if(uNight > 0.) c += textureLod(tRef0N, q, 0.).rgb*uNight; return c; }
vec3 ref1(vec3 d, int p, int l){ vec3 q = vec3((oct(d)*.5+.5)*(60./64.)+2./64., float(p*5+l)), c = vec3(0.); if(uNight < 1.) c += textureLod(tRef1, q, 0.).rgb*(1.-uNight); if(uNight > 0.) c += textureLod(tRef1N, q, 0.).rgb*uNight; return c; }
vec3 refl(vec3 d, float r, int p){
  if(r < .16) return mix(ref0(d,p), ref1(d,p,0), smoothstep(0.,.16,r));
  if(r < .32) return mix(ref1(d,p,0), ref1(d,p,1), (r-.16)/.16);
  if(r < .52) return mix(ref1(d,p,1), ref1(d,p,2), (r-.32)/.20);
  if(r < .78) return mix(ref1(d,p,2), ref1(d,p,3), (r-.52)/.26);
  return mix(ref1(d,p,3), ref1(d,p,4), (r-.78)/.22); }
vec3 boxdir(vec3 P, vec3 R, int i){ vec3 a = (uPhi[i].xyz-P)/R, b = (uPlo[i].xyz-P)/R, m = max(a,b); float t = min(m.x,min(m.y,m.z)); vec3 c = vec3(uPlo[i].w, uPhi[i].w, 0.); return P+R*max(t,.05); }
uniform vec3 uPos[26];
void rooms(vec3 P, out int a, out int b, out float w){ a = uSky; b = uSky; float wa = 0., wb = 0.;
  for(int i = uP0; i < uP1; i++){ vec3 q = min(P-uPlo[i].xyz, uPhi[i].xyz-P)+.35; float d = clamp(min(q.x,min(q.y,q.z+.3))/.7, 0., 1.); if(d > wa){ wb = wa; b = a; wa = d; a = i; } else if(d > wb){ wb = d; b = i; } }
  if(wa <= 0.) { w = 0.; return; } w = wb/(wa+wb); }
vec3 mirrorDir(vec3 P, vec3 R, int i){ return i == uSky ? R : normalize(boxdir(P,R,i)-uPos[i]); }
vec3 reflection(vec3 P, vec3 R, float r, int a, int b, float w){ vec3 c = refl(mirrorDir(P,R,a), r, a); if(w > .02) c = mix(c, refl(mirrorDir(P,R,b), r, b), w); return c; }
vec3 around(vec3 n, int a, int b, float w){ vec3 c = ref1(n,a,4); if(w > .02) c = mix(c, ref1(n,b,4), w); return c; }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float hash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
const VS_BUILD = GL_COMMON+`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uint aM; layout(location=3) in vec2 aUV; layout(location=4) in uint aL; layout(location=5) in float aR; layout(location=6) in uint aK; layout(location=7) in uint aLN;
uniform float uNight; uniform mat4 uVP, uM; uniform sampler2D tMat;
out vec3 vP, vN, vL, vLN; out vec2 vUV; flat out vec4 m0, m1, m2, m3, m4, m5; flat out float vR; flat out int vK;
vec3 rgbe(uint a){ return vec3(float(a & 511u), float((a >> 9) & 511u), float((a >> 18) & 511u))*exp2(float(int(a >> 27))-24.); }
void main(){ vec4 p = uM*vec4(aP,1.); vLN = vec3(0.); vP = p.xyz; vN = mat3(uM)*aN; vUV = aUV; vR = aR; vK = int(aK); int m = int(aM);
  if(vK > 0 && vK < 4) vL = vec3(float(aL & 65535u), float(aL >> 16), 0.)/65535.;
  else { vL = rgbe(aL); vLN = rgbe(aLN); }
  m0 = texelFetch(tMat, ivec2(m,0),0); m1 = texelFetch(tMat, ivec2(m,1),0); m2 = texelFetch(tMat, ivec2(m,2),0); m3 = texelFetch(tMat, ivec2(m,3),0); m4 = texelFetch(tMat, ivec2(m,4),0); m5 = texelFetch(tMat, ivec2(m,5),0); m5.rgb = mix(m5.rgb, texelFetch(tMat, ivec2(m,7),0).rgb, uNight);
  gl_Position = uVP*p; }`;
const FS_BUILD = GL_COMMON+GL_LIGHT+`
in vec3 vP, vN, vL, vLN; in vec2 vUV; flat in vec4 m0, m1, m2, m3, m4, m5; flat in float vR; flat in int vK; out vec4 o;
uniform sampler2DArray tColA, tNrmA, tColB, tNrmB; uniform sampler2D tLight, tLightN, tMirror; uniform int uKind, uMirrorOn; uniform vec2 uRes; uniform float uDz;
void main(){
  if(dot(uClip, vec4(vP,1.)) < 0.) discard;
  vec3 V = uEye-vP; float dist = length(V); V /= dist; vec3 N = normalize(vN), G = N; if(dot(N,V) < 0. && uKind != 0) { N = -N; G = N; }
  vec3 Q = vP-vec3(0.,0.,uDz); int ra, rb; float rw; rooms(Q, ra, rb, rw);
  vec3 alb = m0.rgb; float rough = m0.a, metal = m1.x, bump = m1.w;
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUV), uy = dFdy(vUV);
  if(m2.x >= 0.){
    float s = 1./m2.y, c = cos(m2.z), n = sin(m2.z); mat2 R = mat2(c,n,-n,c)*s; vec2 uv = R*vUV, gx = R*ux, gy = R*uy; vec4 k; float l = m2.x;
    if(l < 100.){ alb = textureGrad(tColA, vec3(uv,l), gx, gy).rgb; k = textureGrad(tNrmA, vec3(uv,l), gx, gy); } else { alb = textureGrad(tColB, vec3(uv,l-100.), gx, gy).rgb; k = textureGrad(tNrmB, vec3(uv,l-100.), gx, gy); }
    float mx = max(alb.r,max(alb.g,alb.b)); alb = clamp(mx-(mx-alb)*m4.x, 0., 1.)*m4.y*(1.+(vR*2.-1.)*m3.a)*m3.rgb;
    if(m2.w > 0.) alb *= 1.+(noise(vP*.75)*.65+noise(vP*1.9)*.35-.5)*2.6*m2.w;
    if(m4.z > 0.) rough = clamp(k.b*m4.z+m4.w, .03, 1.);
    if(bump > 0.){ vec2 t = (k.rg*2.-1.)*bump; vec3 p1 = cross(dy,N), p2 = cross(N,dx), T = p1*gx.x+p2*gy.x, B = p1*gx.y+p2*gy.y; float iv = inversesqrt(max(dot(T,T),dot(B,B))+1e-20); N = normalize(N*sqrt(max(1.-dot(t,t)*.6,.1))+(T*t.x+B*t.y)*iv); if(dot(N,V) < .02) N = normalize(N+V*(.02-dot(N,V))); }
  }
  bool water = m5.w < -.5;
  if(water){ vec2 q = vP.xy; float t = uTime*.35; vec3 w = vec3(noise(vec3(q*2.6,t))-.5, noise(vec3(q*2.6+9.,t))-.5, 0.)*.035+vec3(noise(vec3(q*7.,t*1.7))-.5, noise(vec3(q*7.+5.,t*1.7))-.5, 0.)*.012; N = normalize(N+w); }
  vec3 E;
  if(vK == 4){ float nl = max(dot(G,uSun),0.); E = uSunCol*nl+uAmb*(.62+.38*G.z); if(uKind != 0) E = around(G,ra,rb,rw); }
  else if(vK == 0) E = mix(vL, vLN, uNight); else { E = vec3(0.); if(uNight < 1.) E += textureLod(tLight, vL.xy, 0.).rgb*(1.-uNight); if(uNight > 0.) E += textureLod(tLightN, vL.xy, 0.).rgb*uNight; }
  float nv = clamp(dot(N,V), .001, 1.); vec3 R = reflect(-V,N); R = normalize(R);
  if(uKind == 3){ vec3 c = ref0(mirrorDir(Q, reflect(-V,G), ra), ra); if(uMirrorOn == 1) { o = vec4(texture(tMirror, gl_FragCoord.xy/uRes).rgb*.95, 1.); return; } o = vec4(display(c*.9),1.); return; }
  if(uKind == 2){ float f = .04+.96*pow(1.-clamp(dot(G,V),0.,1.),5.); bool dark = m0.g < .4; vec3 c = reflection(Q, reflect(-V,G), 0., ra, rb, rw); float a = clamp(pow(f*1.7,.8), 0., .92); vec3 s = display(c)*a; if(dark){ s += display(alb*E*.6)*(1.-a)*.55; a = a+(1.-a)*.55; } o = vec4(s, a); return; }
  if(uKind == 1){ float f = pow(1.-clamp(abs(dot(G,V)),0.,1.), 1.6), a = mix(.40,.97,f); o = vec4(display(alb*E*1.5)*a, a); return; }
  if(uHigh == 1 && vK != 4){ vec3 i0 = around(G,ra,rb,rw), i1 = around(N,ra,rb,rw); float r = clamp(lum(i1)/max(lum(i0),1e-4), .4, 1.8); float d = dot(N,G); E *= mix(1., r, .8)*mix(.55,1.,d*d); }
  vec3 F0 = mix(vec3(.08*m1.y), alb, metal); vec4 q = rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a4 = min(q.x*q.x, exp2(-9.28*nv))*q.x+q.y; vec2 ab = vec2(-1.04,1.04)*a4+q.zw;
  vec3 spec = reflection(Q, R, rough, ra, rb, rw)*(F0*ab.x+ab.y*clamp(m1.y*2.,0.,1.));
  if(metal < .5){ float oc = lum(E)/max(lum(around(G,ra,rb,rw)),1e-4); spec *= clamp(oc*1.15, .06, 1.25); }
  if(water) E *= .5;
  vec3 c = alb*(1.-metal)*E+spec; if(m1.z > 0.) c += alb*E*m1.z*.35*pow(1.-nv,3.);
  c += m5.rgb; float hz = m5.w > 0. ? m5.w : vK == 4 && uKind == 0 && m5.w == 0. ? .0016 : 0.; if(hz > 0.) c = mix(uHaze, c, exp(-dist*hz));
  o = vec4(display(c), 1.); }`;
const VS_PLANT = GL_COMMON+`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uint aM; layout(location=3) in vec4 aA; layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in float iR;
uniform mat4 uVP; uniform sampler2D tMat; uniform float uWind, uNight; uniform vec4 uLamp[20]; out vec3 vP, vN, vW; out vec2 vA; flat out vec4 m0, m1, m5;
void main(){ vec4 q = vec4(aP,1.); vP = vec3(dot(i0,q),dot(i1,q),dot(i2,q)); vN = vec3(dot(i0.xyz,aN),dot(i1.xyz,aN),dot(i2.xyz,aN)); int m = int(aM); m0 = texelFetch(tMat, ivec2(m,0),0); m1 = texelFetch(tMat, ivec2(m,6),0); m5 = texelFetch(tMat, ivec2(m,5),0); m5.rgb = mix(m5.rgb, texelFetch(tMat, ivec2(m,7),0).rgb, uNight);
  if(m1.w > 0.) { float h = min(aP.z*.012, .06); vP.xy += h*vec2(sin(uWind*1.3+vP.x*.7+vP.y*.4), cos(uWind*1.1+vP.y*.8)); }
  vA = vec2((aA.x+iR)*.5, aA.y);
  // garden lamps: uplights under the trees, path lights, light falling out of the lobby
  vW = vec3(0.); if(uNight > 0. && m5.w <= 0.) for(int i = 0; i < 20; i++){ vec3 q = uLamp[i].xyz-vP; float d2 = dot(q,q); if(d2 < 150.) vW += vec3(1.,.70,.42)*uLamp[i].w*(.45+.55*max(dot(normalize(vN), q)/sqrt(d2+.01), 0.))/(d2+.8)*smoothstep(150., 60., d2); } vW *= uNight;
  gl_Position = uVP*vec4(vP,1.); }`;
const FS_PLANT = GL_COMMON+GL_LIGHT+`
in vec3 vP, vN, vW; in vec2 vA; flat in vec4 m0, m1, m5; out vec4 o;
void main(){ if(dot(uClip, vec4(vP,1.)) < 0.) discard; vec3 V = uEye-vP; float dist = length(V); V /= dist; vec3 N = normalize(vN); bool leaf = m1.w > 0.; vec3 alb; vec3 E; vec3 amb = mix(uSunCol*uSun.z*vec3(.20,.19,.12), uAmb*vec3(1.,.90,.74), clamp(.55+.45*N.z,0.,1.));      // blue from the sky above, warm light back from the ground
  if(leaf){ if(dot(N,V) < 0.) N = -N; alb = mix(m0.rgb, m1.rgb, clamp(vA.x,0.,1.)); float d = dot(N,uSun); E = uSunCol*(max(d,0.)*.68+max(-d,0.)*.55+.10)*vA.y*vA.y+amb*.72*vA.y; if(d < 0.) alb *= vec3(1.25,1.3,.8); }
  else { alb = m0.rgb*(m5.w > 0. ? .88+.24*vA.x : 1.); E = uSunCol*max(dot(N,uSun),0.)*(m5.w > 0. ? 1. : .7*vA.y)+(m5.w > 0. ? uAmb*(.51+.34*N.z) : amb*.8*vA.y); }
  vec3 c = alb*(E+vW*(.35+.65*vA.y))+m5.rgb; if(leaf){ vec3 H = normalize(uSun+V); c += uSunCol*.05*pow(max(dot(N,H),0.),22.)*vA.y; }
  if(m5.w > 0. && m0.a < .3){ float f = .05+.95*pow(1.-clamp(dot(N,V),0.,1.),5.); c = mix(c, uAmb*1.4, f); }
  c = mix(uHaze, c, exp(-dist*(m5.w > 0. ? m5.w : .0005))); o = vec4(display(c),1.); }`;
const VS_SKY = GL_COMMON+`uniform mat4 uIVP; out vec3 vD; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.-1.; vec4 q = uIVP*vec4(p,1.,1.); vD = q.xyz/q.w; gl_Position = vec4(p,1.,1.); }`;
const FS_SKY = GL_COMMON+GL_LIGHT+`in vec3 vD; out vec4 o; uniform sampler2D tSky, tSkyN;
float star(vec3 d){ vec3 q = d*190., i = floor(q); float h = hash(i+17.); if(h < .9965) return 0.; vec3 f = fract(q)-.5; return smoothstep(.34, .0, length(f))*fract(h*7919.)*smoothstep(.10,.55,d.z); }
void main(){ vec3 d = normalize(vD-uEye); float y = (asin(d.z)/3.14159265+.5)*1024.-496.; vec2 uv = vec2(atan(d.x,d.y)/6.2831853+.5, max(y,1.)/528.); vec2 g = vec2(uv.x, uv.y); vec3 c = vec3(0.); if(uNight < 1.) c += textureLod(tSky, g, 0.).rgb*(1.-uNight); if(uNight > 0.) c += (textureLod(tSkyN, g, 0.).rgb+vec3(.10,.11,.13)*star(d))*uNight; o = vec4(display(c),1.); }`;
