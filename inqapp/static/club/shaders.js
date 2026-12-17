// A moving sheet of sparks folds over itself in depth. Its two luminous
// edges trace different paths. Far dust and closer embers travel independently.
export const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 seed;
uniform vec4 field;   // time, aspect, point scale, light
uniform vec4 cursor;  // pointer x/y in -1..1, speed and press
uniform vec4 scene;   // angle offset, scroll, interior mode, immersion
uniform vec4 sound;
out vec3 ink;
out float softness;
void main(){
  float t=field.x, aspect=field.y;
  float phase=scene.x, roll=scene.y;
  float portrait=1.-smoothstep(.51,1.35,aspect);
  float energy=sound.x*.6+sound.y*.3+sound.w*.55;
  bool air=seed.w<.145;
  bool back=seed.w>.785;
  float band=fract(seed.w*249.);
  float sparse=fract(seed.w*4091.31);
  float speed=.017+.011*band;
  float u=fract(seed.x+t*speed*(back?-.75:1.)+roll*.125);
  float x=(u-.5)*2.62;
  float v=2.*seed.y-1.;
  // Pack some of the points into long, precise strands. Each has an
  // independent pulse that travels down the fold rather than flashing.
  bool filament=seed.w>=.145 && seed.w<.416;
  float rail=floor(seed.y*13.);
  float lane=filament ? (rail-6.)*.135 : v;
  float angle=phase+.34*sin(.31*t)+roll*2.5;
  float sweep=x*(2.45-.55*portrait)+angle;
  float ripple=t*.29-x*3.7+phase;
  float core=.414*sin(sweep)+.065*sin(2.1*sweep-.28*t)+.046*cos(8.*x+t*.32);
  if(back) core=-.375*sin(sweep+.29)+.085*sin(4.2*x+.31*t+phase);
  // Two bending axes define the cross-section. Foreshortening gives the
  // narrow, bright folds where several strands pass behind one another.
  float twist=3.65*x+lane*2.65+.52*sin(ripple)+.37*t+phase;
  float z=cos(twist)*.66+.27*lane;
  float y=core+(.144+.05*sin(5.*x-ripple))*sin(twist)+lane*.14;
  y+=.043*sin(9.*x-t*.61+lane*6.1+phase);
  float spray=seed.z*seed.z;
  float fog=pow(sparse,3.);
  float scatter=(filament ? .003+.014*fog : .021+.32*fog)*seed.z;
  x+=scatter*.31*sin(41.*band+lane*9.+t*.63);
  y+=scatter*(.75+.25*sin(t*.64+band*75.));
  z+=spray*seed.z*(filament?.009:.24);
  float depth=1./(1.-z*.17);
  vec2 p=vec2(x,y)*depth;
  if(air){
    z=v;
    p=vec2(2.54*(fract(seed.x+t*(.003+sparse*.008))-.5),
      2.38*(fract(.5+.46*seed.z+t*(.004+.009*band)+roll*.12)-.5));
    p+=.045*vec2(cos(3.3*p.y+t*.21+band*38.),sin(t*.22+band*15.));
  }
  p.y*=1.-.15*portrait;
  p+=cursor.xy*vec2(.04,.052)*(.4+z);
  vec2 delta=(p-cursor.xy)*vec2(aspect,1.);
  float close=exp(-dot(delta,delta)*12.);
  p+=close*(delta*.24+vec2(-delta.y,delta.x)*(.42+cursor.z*.62))/vec2(aspect,1.);
  p+=cursor.w*.13*vec2(-p.y,p.x);
  p*=1.+.046*energy+.09*cursor.w;
  p.y+=.015*energy*sin(x*11.+t*.54+lane);
  gl_Position=vec4(p,0.,1.);
  float head=pow(.5+.5*cos(10.4*x-1.27*t+lane*3.6+z),6.);
  float flicker=pow(max(0.,cos(t*(.65+band)+seed.x*326.+lane*33.)),6.);
  float shine=step(.987,band);
  float size=(1.15+.85*seed.z*seed.z+.48*z)*field.z;
  float power=(.17+.36*band*band+.27*head+.33*flicker)*(.82+z*.24);
  softness=.12;
  if(air){
    size=field.z*(1.1+1.7*band+2.4*pow(max(z,0.),4.));
    power=(.2+.55*flicker)*(.34+band*.71);
    softness=.16+.7*max(z,0.);
  }
  if(filament){
    float bead=pow(.5+.5*cos(6.4*x-1.16*t+lane*4.5),5.);
    float thread=.5+.5*cos(rail*2.3+2.9*x-.4*t);
    power=(.17+.3*thread+.32*bead+.16*head)*(.95+.25*z);
    size=field.z*(1.48+.4*thread+.54*bead);
    softness=.065;
  }
  if(shine>0.){
    size=field.z*(4.+3.*flicker);
    power+=.68;
    softness=.46;
  }
  gl_PointSize=max(1.1,size);
  float shade=.5+.5*sin(x*4.35+lane*2.45+z*1.37-.29*t+phase);
  vec3 tint=mix(vec3(.07,.87,.51),vec3(.61,1.,.038),shade);
  tint=mix(tint,vec3(.79,1.,.4),shine*.42+head*.12);
  if(filament) tint=mix(tint,vec3(.55,1.,.04),.48);
  float rim=smoothstep(.19,.68,abs(p.x));
  float center=mix(.22,1.,max(rim,smoothstep(.13,.42,abs(p.y))));
  float veil=mix(center, .22+.78*smoothstep(.5,.98,abs(p.x)),scene.z);
  veil=mix(veil,1.,scene.w)*(1.-.82*smoothstep(.68,1.07,abs(p.y)));
  power*=(back?.59:1.)*(.88+.38*energy+close*.56);
  ink=tint*power*field.w*veil;
}`;

export const dust = `#version 300 es
precision mediump float;
in vec3 ink;
in float softness;
out vec4 color;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  float r2=dot(d,d);
  float core=exp(-r2*(2.3+softness*11.));
  float halo=softness*.35*max(0.,1.-r2);
  color=vec4(ink*(core+halo),1.);
}`;

// A text quad uses CSS pixel coordinates with the origin at top left.
export const label = `#version 300 es
precision highp float;
uniform vec4 box;
uniform vec2 viewport;
uniform float skew;
out vec2 coord;
void main(){
  coord=vec2(gl_VertexID%2,gl_VertexID/2);
  vec2 xy=box.xy+coord*box.zw;
  xy.y+=skew*(coord.x-.5)*box.z;
  gl_Position=vec4((xy/viewport-.5)*vec2(2.,-2.),0.,1.);
}`;
export const letters = `#version 300 es
precision highp float;
uniform sampler2D glyph;
uniform vec3 style;
in vec2 coord;
out vec4 color;
void main(){
  if(coord.y>style.y || coord.y<style.z) discard;
  float a=texture(glyph,coord).a*style.x;
  color=vec4(vec3(.87,.9,.85),a);
}`;
export const triangle = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

// Mip levels of the combined scene approximate different optical blur radii.
// All three channels sample the same lens with slightly different strengths.
export const lens = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D frame;
uniform vec4 motion; // time, speed, inhale, aspect
uniform vec4 pulse;  // current radius, wave height, grain phase, scene intensity
uniform vec2 mouse;
uniform vec4 focus;  // list focus amount, row y, row size, effect amount
uniform float scale;
float noise(vec2 p) {
  vec3 r=fract(p.xyx*vec3(.1031,.11369,.13787));
  r+=dot(r,r.yzx+19.19);
  return fract((r.x+r.y)*r.z);
}
vec3 blur(vec2 at,float radius){
  vec2 d=exp2(radius)*vec2(1./motion.w,1.)/(float(textureSize(frame,0).y)*2.);
  return .25*(textureLod(frame,at+d,radius).rgb+textureLod(frame,at-d,radius).rgb+
    textureLod(frame,at+vec2(d.x,-d.y),radius).rgb+textureLod(frame,at+vec2(-d.x,d.y),radius).rgb);
}
void main(){
  float t=motion.x, s=motion.y;
  vec2 ratio=vec2(motion.w,1.);
  vec2 p=(uv-.5)*ratio, delta=p-mouse;
  float angle=atan(-p.y,p.x);
  float radius=length(p), screen=2.*length(uv-.5), d2=dot(delta,delta);
  float w=(radius-pulse.x)/.11;
  float wave=w*exp(-w*w)*pulse.y;
  float suction=radius*exp(-6.*radius*radius)*motion.z;
  float edge=smoothstep(.42-s*.21,1.35,screen);
  float swirl=.5*sin(7.*angle+.35*t)*sin(12.*screen-.6*t)+.35*sin(3.*angle-.21*t+5.*screen);
  float shift=edge*edge*(.1+.12*s)*(1.+(1.+.8*s)*swirl)*(1.+1.6*s*exp(-5.*d2))*min(motion.w,1.);
  vec2 lens=(p/max(.0001,radius)*(wave-suction-shift)-delta*exp(-9.*d2)*(.05+.21*s))/ratio*focus.w;
  float slice=step(.937,noise(vec2(floor(uv.y*45.),floor(t*12.))))*smoothstep(.14,.65,s);
  lens.x+=(noise(vec2(floor(uv.y*45.),floor(t*7.)))-.5)*slice*.043*focus.w;
  vec2 center=uv+lens*1.12;
  float side=smoothstep(.15,.5,abs(uv.y-.5));
  float inactive=focus.x*smoothstep(.42,.7,abs(center.y-focus.y)/max(focus.z,.001));
  float level=max(side*side*3.4,inactive*3.05)+scale;
  vec3 rgb=vec3(textureLod(frame,uv+lens*1.06,level).r,textureLod(frame,center,level).g,textureLod(frame,uv+lens*1.18,level).b);
  rgb=mix(rgb,textureLod(frame,center,level).rgb,.48);
  vec3 bloom=blur(center,3.5+scale)*.32+blur(center,5.35+scale)*.43+blur(center,7.+scale)*.56;
  rgb=rgb*(1.-.79*inactive)+bloom*(1.-.74*focus.x*smoothstep(.37,1.4,abs(center.y-focus.y)/max(focus.z,.001)));
  // Soft shoulder for the white type, while retaining detail in faint dust.
  rgb=min(rgb,vec3(.853)+.13*(1.-exp(-max(rgb-.853,0.)*2.)));
  float grain=(noise(gl_FragCoord.xy+floor(pulse.z*15.))-.5)*.023;
  color=vec4(vec3(.009,.018,.010)+grain*.45+rgb*pulse.w,1.);
}`;
