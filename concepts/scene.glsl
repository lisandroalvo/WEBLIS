#version 300 es
precision highp float;
out vec4 O;
uniform vec2 uR; uniform float uT; uniform int uC; uniform vec2 uM;

float h12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec2 h22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
float h13(vec3 p3){p3=fract(p3*.1031);p3+=dot(p3,p3.zyx+31.32);return fract((p3.x+p3.y)*p3.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);vec3 u=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),u.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),u.x),u.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),u.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),u.x),u.y),u.z);}
const mat2 m2=mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<9;i++){if(i>=o)break;s+=a*vn(p);p=m2*p;a*=.5;}return s;}
float fbm3(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<6;i++){if(i>=o)break;s+=a*vn3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float sdBox(vec3 p,vec3 b){vec3 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}

vec3 SUN; vec3 RC; float RG;

/* ---------------------------------------------------------------- A: lunar */
float crat(vec2 p,float sc,float dens){vec2 q=p/sc,i=floor(q),f=fract(q);float h=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g;if(h12(c+3.3)>dens)continue;
    vec2 o=h22(c);float r=mix(.16,.42,h12(c+7.1));float d=length(g+o-f)/r;
    h+=((d<1.?(pow(d,2.6)-1.)*.42:0.)+exp(-pow((d-1.)*2.,2.))*.12)*r*smoothstep(1.6,1.,d);}
  return h*sc*.32;}
float rocks(vec2 p,float sc,float dens){vec2 q=p/sc,i=floor(q),f=fract(q);float h=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g;if(h12(c+1.9)>dens)continue;
    vec2 o=h22(c+.5);float r=mix(.05,.24,pow(h12(c+4.4),3.));vec2 v=g+o-f;float an=atan(v.y,v.x);
    r*=1.+.28*sin(an*2.+c.x*7.)+.14*sin(an*5.+c.y*3.);float d=length(v)/r;
    if(d<1.){float k=pow(1.-d*d,.45)*(1.-.35*smoothstep(.2,1.,dot(normalize(v),vec2(.6,.8))));h=max(h,k*r*sc*.42);}}
  return h;}
float terA(vec2 p,int lv){
  float h=(fbm(p*.0008,4)-.5)*22.+crat(p,300.,.45)*.6;
  vec2 sa=vec2(-30,60),sb=vec2(90,-640),pa=p-sa,ba=sb-sa;float sd=length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));
  h=mix(h,-3.,smoothstep(300.,90.,sd)*.85);
  float far=smoothstep(1400.,3200.,length(p-vec2(0,-500)));
  h+=far*(pow(fbm(p*.0011+3.,5),1.6)*260.);
  h+=crat(p+71.,90.,.45)*.7;
  if(lv>0)h+=crat(p+13.,24.,.42)*.7;
  if(lv>0)h+=(fbm(p*.045,4)-.5)*1.8+crat(p+5.,9.,.25)*.45+rocks(p,5.,.1)*(.8+.4*fbm(p*2.,2));
  if(lv>1)h+=(fbm(p*.7,4)-.5)*.16+rocks(p+3.,1.4,.12);
  return h;}
float ringA(vec3 p){vec3 q=p-RC;q.xz=rot(.42)*q.xz;
  vec2 d2=vec2(length(q.xy)-56.,q.z);vec2 d=abs(d2)-vec2(2.6,1.7);
  return length(max(d,0.))+min(max(d.x,d.y),0.)-.25;}
vec2 mapA(vec3 p,int lv){float t=(p.y-terA(p.xz,lv))*.5;float r=ringA(p);return r<t?vec2(r,1):vec2(t,0);}

/* --------------------------------------------------------------- B: orbital */
vec2 mapB(vec3 p,int lv){
  float fl=sdBox(p-vec3(0,-1.5,-45),vec3(400,1.5,55));
  float ce=sdBox(p-vec3(0,17.5,-35),vec3(400,1.6,45));
  vec3 c=p-vec3(13,8,-58);float co=max(length(c.xz)-1.05,abs(c.y)-9.);
  float d=min(fl,min(ce,co));
  return vec2(d, d==fl?0.:(d==ce?1.:2.));}

/* --------------------------------------------------------------- C: organic */
float terC(vec2 p){return (fbm(p*.006,4)-.5)*14.+(fbm(p*.04,3)-.5)*1.6;}
float pillar(vec3 p,vec3 b,float h,float r){vec3 q=p-b;float y=clamp(q.y,0.,h);float rr=r*(1.-.45*y/h);return length(q-vec3(0,y,0))-rr;}
vec2 mapC(vec3 p,int lv){
  float g=p.y-terC(p.xz);
  vec3 q=p-vec3(-14,0,-170);q.xz=rot(.55)*q.xz;q.y-=4.;
  float arch=length(vec2(length(q.xy*vec2(1.,.82))-30.,q.z*.9))-9.;
  arch=smin(arch,length(q-vec3(-27,-6,0))-13.,10.);
  float s=pillar(p,vec3(46,-4,-250),62.,9.);
  s=min(s,pillar(p,vec3(-80,-4,-320),44.,8.));
  s=min(s,pillar(p,vec3(110,-4,-430),70.,11.));
  s=min(s,pillar(p,vec3(22,-4,-80),16.,4.5));
  float o=min(arch,s);
  if(lv>0){o+=(fbm3(p*.045,lv>1?5:3)-.5)*5.;o+=(sin(p.y*.9+fbm3(p*.1,2)*4.)*.5+.5)*.9*smoothstep(-2.,8.,o+6.);}
  float d=smin(g,o,7.);
  return vec2(d*.6, o<g+2.?1.:0.);}

vec2 map(vec3 p,int lv){return uC==0?mapA(p,lv):(uC==1?mapB(p,lv):mapC(p,lv));}
vec3 nrm(vec3 p,float t){float e=.0025*t+.01;vec2 k=vec2(1,-1);int l=t<90.?2:(t<700.?1:0);
  return normalize(k.xyy*map(p+k.xyy*e,l).x+k.yyx*map(p+k.yyx*e,l).x+k.yxy*map(p+k.yxy*e,l).x+k.xxx*map(p+k.xxx*e,l).x);}
int SL=0;
float shadow(vec3 ro,vec3 rd,float k,float tmax){float r=1.,t=.3;for(int i=0;i<90;i++){float h=map(ro+rd*t,SL).x;r=min(r,k*h/t);t+=clamp(h,.2,40.);if(r<.002||t>tmax)break;}return clamp(r,0.,1.);}
float ao(vec3 p,vec3 n,float s){float o=0.,w=1.;for(int i=1;i<6;i++){float h=s*float(i);o+=(h-map(p+n*h,0).x)*w;w*=.6;}return clamp(1.-o/(s*3.),0.,1.);}

/* sky per concept */
vec3 planet(vec3 rd,vec3 pc,float pr,vec3 base){ // analytic sphere at distance, returns rgb + coverage in alpha via out
  return base;}
vec3 skyA(vec3 rd){float y=max(rd.y,0.);vec3 c=mix(vec3(.13,.125,.12),vec3(.004,.004,.005),pow(y,.22));
  float s=max(dot(rd,SUN),0.);c+=vec3(1.,.93,.84)*(pow(s,12.)*.08*exp(-y*6.));
  vec2 sp=vec2(atan(rd.x,rd.z),asin(rd.y))*160.;float st=h12(floor(sp));if(st>.9975){vec2 f=fract(sp)-.5;c+=vec3(.8)*smoothstep(.22,0.,length(f))*(st-.9975)*160.*smoothstep(.05,.3,y);}
  vec3 pd=normalize(vec3(-.09,.2,-1.));float pr=.038;float cs=dot(rd,pd);
  if(cs>cos(pr)){vec3 t1=normalize(cross(pd,vec3(0,1,0))),t2=cross(t1,pd);vec2 uv=vec2(dot(rd,t1),dot(rd,t2))/sin(pr);float z=sqrt(max(1.-dot(uv,uv),0.));vec3 sn=normalize(t1*uv.x+t2*uv.y-pd*z);
    float l=dot(sn,SUN);float cl=fbm(uv*vec2(2.,5.)+9.,6);vec3 alb=mix(vec3(.25),vec3(.95),smoothstep(.42,.7,cl));
    float edge=smoothstep(1.,.97,length(uv));vec3 pc=alb*smoothstep(-.05,.35,l)*1.1+vec3(.5,.55,.6)*pow(1.-z,4.)*smoothstep(-.2,.3,l)*.8;
    c=mix(c,pc,edge);}
  return c;}
vec3 skyB(vec3 rd,out float hitP){hitP=0.;vec3 c=vec3(.005,.006,.008);
  vec2 sp=vec2(atan(rd.x,rd.z),asin(rd.y))*180.;vec2 ci=floor(sp);float st=h12(ci);if(st>.997){vec2 f=fract(sp)-.5;c+=vec3(.9)*smoothstep(.2,0.,length(f))*(st-.997)*300.;}
  vec3 ro=vec3(-2,1.7,8),pc=vec3(1700,-2420,-5400);float R=3000.;vec3 oc=ro-pc;float b=dot(oc,rd),cc=dot(oc,oc)-R*R,h=b*b-cc;
  float tc=-b;float dmin=length(oc+rd*tc)-R;
  if(h>0.){float t=-b-sqrt(h);vec3 p=ro+rd*t,n=normalize(p-pc);hitP=1.;
    float l=dot(n,SUN);vec3 tp=n*3.;float cl=fbm3(tp*vec3(2.,6.,2.)+vec3(0,0,0),5);float land=smoothstep(.45,.75,cl);
    vec3 alb=mix(vec3(.18,.2,.24),vec3(.85,.86,.88),land);
    float term=smoothstep(-.08,.25,l);c=alb*term*1.3;
    float mu=max(dot(n,-rd),0.);c+=vec3(.45,.55,.7)*pow(1.-mu,5.)*term*1.4;}
  else{c+=vec3(.5,.62,.8)*exp(-dmin/40.)*smoothstep(-.3,.3,dot(normalize(ro+rd*tc-pc),SUN))*1.3;}
  float s=max(dot(rd,SUN),0.);c+=vec3(1.,.97,.92)*(smoothstep(.99985,.99993,s)*30.+pow(s,400.)*.6);
  return c;}
vec3 skyC(vec3 rd){float y=max(rd.y,0.);vec3 c=mix(vec3(.74,.72,.69),vec3(.55,.56,.58),pow(y,.6));float s=max(dot(rd,SUN),0.);c+=vec3(1.,.96,.9)*pow(s,5.)*.18;return c;}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uR)/uR.y;
  vec3 ro,ta;float fl=1.7;vec2 m=uM*vec2(1,-1);
  if(uC==0){
    RG=terA(vec2(90,-640),0);RC=vec3(90,RG+56.*.62,-640);
    ro=vec3(-30,0,0);ro.y=max(terA(ro.xz,2),RG-6.)+4.5;ta=vec3(40,RG+34.,-640);fl=2.1;
    SUN=normalize(vec3(.9,.21,-.55));
  }else if(uC==1){
    ro=vec3(-2,1.7,8);ta=vec3(4,1.2,-60);SUN=normalize(vec3(-.85,.07,-.52));fl=1.5;
  }else{
    ro=vec3(0,0,40);ro.y=terC(ro.xz)+5.;ta=vec3(-6,16,-160);SUN=normalize(vec3(.75,.32,-.45));
  }
  ro.x+=m.x*1.2;ro.y+=m.y*.4;
  vec3 ww=normalize(ta-ro),uu=normalize(cross(ww,vec3(0,1,0))),vv=cross(uu,ww);
  vec3 rd=normalize(uv.x*uu+uv.y*vv+fl*ww);

  float tmax=uC==0?5000.:(uC==1?600.:1400.);
  float t=.2;vec2 h=vec2(0,-1);
  float tp=t;
  for(int i=0;i<420;i++){h=map(ro+rd*t,t<220.?1:0);if(h.x<.0008*t||t>tmax)break;tp=t;t+=h.x*(uC==0?(h.y<.5?.42:.9):1.);}
  if(t<tmax&&uC==0){float a=tp,b=t;for(int i=0;i<8;i++){float m=.5*(a+b);if(map(ro+rd*m,m<220.?1:0).x<0.)b=m;else a=m;}t=b;}
  // refine
  vec3 col;float hitP=0.;
  vec3 sky=uC==0?skyA(rd):(uC==1?skyB(rd,hitP):skyC(rd));
  if(t>tmax){col=sky;}
  else{
    vec3 p=ro+rd*t;vec3 n=nrm(p,t);
    if(uC==0){
      SL=t<220.?1:0;float sh=shadow(p+n*(.08+t*.002),SUN,16.,3000.);
      float mu0=max(dot(n,SUN),0.),mu=max(dot(n,-rd),.02);
      if(h.y<.5){
        float alb=.34+.3*(fbm(p.xz*.0025+2.,4)-.5)+.14*(fbm(p.xz*.012,3)-.5)+.08*(fbm(p.xz*.3,2)-.5)*exp(-t*.01);
        float ls=mu0/(mu0+mu)*.95;
        col=vec3(alb)*vec3(1.,.96,.9)*ls*sh*1.7;
        col+=vec3(alb)*vec3(.5,.53,.6)*(.3+.3*n.y)*.16;
      }else{
        vec3 r=reflect(rd,n);float fr=.04+.96*pow(1.-mu,5.);
        float dif=mu0;vec3 hv=normalize(SUN-rd);float spc=pow(max(dot(n,hv),0.),60.)*sh;
        col=vec3(.07,.068,.065)*(dif*sh*3.+.08)+skyA(r)*fr*.6+vec3(1.,.93,.85)*spc*2.;
        col*=.6+.4*fbm(p.xy*.3+p.z*.1,3);
      }
      float f=1.-exp(-t*.00035);float hz=exp(-max(p.y-RG,0.)*.01);
      vec3 fc=vec3(.16,.155,.15)+vec3(1.,.9,.78)*pow(max(dot(rd,SUN),0.),6.)*.2;
      col=mix(col,fc,clamp(f*hz,0.,1.)*.8);
    }else if(uC==1){
      float sh=shadow(p+n*.02,SUN,24.,500.);
      float dif=max(dot(n,SUN),0.);float a=ao(p,n,.8);
      vec3 alb=h.y<.5?vec3(.03,.03,.032):(h.y<1.5?vec3(.025):vec3(.5));
      col=alb*vec3(1.,.97,.92)*dif*sh*5.;
      // planet bounce from below/front
      col+=alb*vec3(.35,.45,.6)*max(n.z,0.)*.6*a;
      if(h.y<.5){ // polished floor reflection
        vec3 r=reflect(rd,n);float hp;vec3 rs=skyB(r,hp);float fr=.04+.96*pow(1.-max(dot(n,-rd),0.),5.);
        float rough=fbm(p.xz*.05,4);col+=rs*fr*mix(.25,.7,rough);
      }
      col=mix(col,vec3(.004,.005,.007),1.-exp(-t*.002));
    }else{
      float sh=shadow(p+n*.1,SUN,14.,600.);
      float a=ao(p,n,3.);
      float dif=max(dot(n,SUN),0.);
      vec3 alb=h.y>.5?vec3(.62,.6,.57):vec3(.58,.56,.53);
      alb*=.85+.3*fbm3(p*.15,3);
      col=alb*vec3(1.,.96,.9)*dif*sh*2.1;
      col+=alb*vec3(.6,.62,.66)*(.5+.5*n.y)*.4*a;
      col*=mix(.55,1.,a);
      float f=1.-exp(-t*.0021);float hz=exp(-max(p.y,0.)*.02);
      col=mix(col,skyC(rd)*.98,clamp(f*(.55+.6*hz),0.,1.));
    }
  }
  if(uC==2){ // low ground mist
    float mist=exp(-max(ro.y+rd.y*min(t,600.),0.)*.06)*(1.-exp(-min(t,600.)*.01));col=mix(col,vec3(.75,.73,.7),mist*.22);
  }
  // grade
  float ex=uC==0?1.05:(uC==1?1.15:1.1);
  col=aces(col*ex);
  float l=dot(col,vec3(.299,.587,.114));
  vec3 tint=uC==0?vec3(1.,.985,.955):(uC==1?vec3(.95,.98,1.02):vec3(1.,.98,.95));
  col=mix(col,vec3(l)*tint,.82);
  col=pow(col,vec3(1./2.2));
  vec2 q=gl_FragCoord.xy/uR;col*=.82+.18*pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.18);
  col+=(h12(gl_FragCoord.xy+fract(uT)*91.)-.5)*.028;
  O=vec4(col,1);
}
