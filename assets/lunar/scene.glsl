#version 300 es
/* The homepage environment: a lunar plain at a raking sun, one ring of dark stone.
   Raymarched heightfield + signed-distance ring, Lommel-Seeliger regolith,
   soft shadows. The ring's aperture can hold a project image (uImg). */
precision highp float;
out vec4 O;
uniform vec2 uR;        // render size in px
uniform vec3 uCam;      // camera offset (parallax), metres
uniform float uYaw;     // drag yaw, radians
uniform float uPush;    // 0..1 dolly toward the ring
uniform float uImgOn;   // 0..1 project image in the aperture
uniform float uImgAsp;  // image width / height
uniform sampler2D uImg;
uniform float uQ;       // quality 0 (moving) .. 1 (still)

float h12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec2 h22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y);}
const mat2 m2=mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<7;i++){if(i>=o)break;s+=a*vn(p);p=m2*p;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}

const float RR=56.;      // ring radius
const float RYAW=.42;
vec3 SUN; vec3 RC; float RG; float gD;   // gD: distance of the current sample, for level of detail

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
float ter(vec2 p,int lv){
  float h=(fbm(p*.0008,4)-.5)*22.+crat(p,300.,.45)*.6;
  vec2 sa=vec2(-30,60),sb=vec2(90,-640),pa=p-sa,ba=sb-sa;float sd=length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));
  h=mix(h,-3.,smoothstep(300.,90.,sd)*.85);
  float far=smoothstep(1400.,3200.,length(p-vec2(0,-500)));
  h+=far*(pow(fbm(p*.0011+3.,5),1.6)*260.);
  float fine=smoothstep(900.,260.,gD);           // small relief fades out with distance: no shimmering dashes
  h+=crat(p+71.,90.,.45)*.7*fine;
  if(lv>0)h+=fine*(crat(p+13.,24.,.42)*.7+(fbm(p*.045,4)-.5)*1.8+crat(p+5.,9.,.25)*.45+rocks(p,5.,.1)*(.8+.4*fbm(p*2.,2)));
  if(lv>1)h+=fine*((fbm(p*.7,4)-.5)*.16+rocks(p+3.,1.4,.12));
  return h;}
float ring(vec3 p){vec3 q=p-RC;q.xz=rot(RYAW)*q.xz;
  vec2 d2=vec2(length(q.xy)-RR,q.z);vec2 d=abs(d2)-vec2(2.6,1.7);
  return length(max(d,0.))+min(max(d.x,d.y),0.)-.25;}
vec2 map(vec3 p,int lv){float t=(p.y-ter(p.xz,lv))*.5;float r=ring(p);return r<t?vec2(r,1):vec2(t,0);}
vec3 nrm(vec3 p,float t){gD=t;float e=.0025*t+.01;vec2 k=vec2(1,-1);int l=t<90.?2:(t<700.?1:0);
  return normalize(k.xyy*map(p+k.xyy*e,l).x+k.yyx*map(p+k.yyx*e,l).x+k.yxy*map(p+k.yxy*e,l).x+k.xxx*map(p+k.xxx*e,l).x);}
float shadow(vec3 ro,vec3 rd,float k,int lv){float r=1.,t=.3;int n=uQ>.5?90:40;
  for(int i=0;i<90;i++){if(i>=n)break;float h=map(ro+rd*t,lv).x;r=min(r,k*h/t);t+=clamp(h,.25,40.);if(r<.002||t>2500.)break;}
  return clamp(r,0.,1.);}

vec3 sky(vec3 rd){float y=max(rd.y,0.);vec3 c=mix(vec3(.13,.125,.12),vec3(.004,.004,.005),pow(y,.22));
  float s=max(dot(rd,SUN),0.);c+=vec3(1.,.93,.84)*(pow(s,12.)*.08*exp(-y*6.));
  vec2 sp=vec2(atan(rd.x,rd.z),asin(rd.y))*160.;float st=h12(floor(sp));
  if(st>.9975){vec2 f=fract(sp)-.5;c+=vec3(.8)*smoothstep(.22,0.,length(f))*(st-.9975)*160.*smoothstep(.05,.3,y);}
  vec3 pd=normalize(vec3(-.09,.2,-1.));float pr=.034;
  if(dot(rd,pd)>cos(pr)){vec3 t1=normalize(cross(pd,vec3(0,1,0))),t2=cross(t1,pd);vec2 uv=vec2(dot(rd,t1),dot(rd,t2))/sin(pr);
    float z=sqrt(max(1.-dot(uv,uv),0.));vec3 sn=normalize(t1*uv.x+t2*uv.y-pd*z);
    float l=dot(sn,SUN);float cl=fbm(uv*vec2(2.,5.)+9.,6);vec3 alb=mix(vec3(.25),vec3(.95),smoothstep(.42,.7,cl));
    float edge=smoothstep(1.,.96,length(uv));
    vec3 pc=alb*smoothstep(-.05,.35,l)*1.1+alb*.035+vec3(.5,.55,.6)*pow(1.-z,4.)*smoothstep(-.2,.3,l)*.8;
    c=mix(c,pc,edge);}
  return c;}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uR)/uR.y;
  // keep the composition on narrow screens: ring stays in frame
  float asp=uR.x/uR.y;
  gD=0.;
  RG=ter(vec2(90,-640),0);RC=vec3(90,RG+RR*.62,-640);
  SUN=normalize(vec3(.9,.21,-.55));
  vec3 ro=vec3(-30,0,0);gD=0.;ro.y=max(ter(ro.xz,2),RG-6.)+4.5;
  vec3 ta=vec3(40,RG+34.,-640);
  if(asp<1.){float k=smoothstep(.45,1.,asp);ta.x=mix(93.,40.,k);ta.y=RG+mix(30.,34.,k);}
  float fl=asp<1.?mix(1.25,2.1,smoothstep(.45,1.,asp)):2.1;
  ro+=uCam;
  // yaw the view around the camera
  vec3 dir=ta-ro;dir.xz=rot(uYaw)*dir.xz;ta=ro+dir;
  // dolly: glide toward the aperture
  float e=uPush*uPush*(3.-2.*uPush);
  vec3 aim=RC+vec3(0,4,0);
  ro=mix(ro,aim+normalize(ro-aim)*28.,e);ta=mix(ta,aim,e);fl=mix(fl,1.6,e);

  vec3 ww=normalize(ta-ro),uu=normalize(cross(ww,vec3(0,1,0))),vv=cross(uu,ww);
  vec3 rd=normalize(uv.x*uu+uv.y*vv+fl*ww);

  float tmax=5000.,t=.2,tp=t;vec2 h=vec2(0,-1);
  int steps=uQ>.5?420:240;
  for(int i=0;i<420;i++){if(i>=steps)break;gD=t;h=map(ro+rd*t,t<220.?1:0);if(h.x<.0008*t||t>tmax)break;tp=t;t+=h.x*(h.y<.5?.42:.9);}
  if(t<tmax){float a=tp,b=t;for(int i=0;i<8;i++){float m=.5*(a+b);gD=m;if(map(ro+rd*m,m<220.?1:0).x<0.)b=m;else a=m;}t=b;}

  vec3 col;
  if(t>tmax){col=sky(rd);}
  else{
    vec3 p=ro+rd*t;vec3 n=nrm(p,t);
    gD=t;float sh=shadow(p+n*(.08+t*.002),SUN,mix(16.,2.5,smoothstep(60.,700.,t)),t<220.?1:0);
    float mu0=max(dot(n,SUN),0.),mu=max(dot(n,-rd),.02);
    if(h.y<.5){
      float alb=.34+.3*(fbm(p.xz*.0025+2.,4)-.5)+.14*(fbm(p.xz*.012,3)-.5)+.08*(fbm(p.xz*.3,2)-.5)*exp(-t*.01);
      float ls=mu0/(mu0+mu)*.95;
      col=vec3(alb)*vec3(1.,.96,.9)*ls*sh*.5;
      col+=vec3(alb)*vec3(.5,.53,.6)*(.3+.3*n.y)*.07;
    }else{
      vec3 r=reflect(rd,n);float fr=.04+.96*pow(1.-mu,5.);
      vec3 hv=normalize(SUN-rd);float spc=pow(max(dot(n,hv),0.),60.)*sh;
      col=vec3(.07,.068,.065)*(mu0*sh*3.+.08)+sky(r)*fr*.6+vec3(1.,.93,.85)*spc*2.;
      col*=.6+.4*fbm(p.xy*.3+p.z*.1,3);
    }
    float f=1.-exp(-t*.00035);float hz=exp(-max(p.y-RG,0.)*.01);
    vec3 fc=vec3(.11,.107,.103)+vec3(1.,.9,.78)*pow(max(dot(rd,SUN),0.),6.)*.2;
    col=mix(col,fc,clamp(f*hz,0.,1.)*.8);
  }

  // the aperture: a plane inside the ring that can hold a project image.
  // It is composited after grading, so the work is shown true to itself.
  vec3 im=vec3(0);float m=0.;
  if(uImgOn>.001){
    vec3 lo=ro-RC,ld=rd;lo.xz=rot(RYAW)*lo.xz;ld.xz=rot(RYAW)*ld.xz;
    float tq=-lo.z/ld.z;
    if(tq>0.&&tq<t){
      vec2 pp=(lo+ld*tq).xy;float rin=RR-2.6;float rr=length(pp)/rin;
      if(rr<1.){
        vec2 iu=pp/rin*.5+.5;
        if(uImgAsp>1.)iu.x=.5+(iu.x-.5)/uImgAsp;else iu.y=.5+(iu.y-.5)*uImgAsp;
        im=texture(uImg,vec2(iu.x,1.-iu.y)).rgb;
        float l=dot(im,vec3(.299,.587,.114));im=mix(vec3(l),im,.7);
        im*=.9-.25*smoothstep(.55,1.,rr);                       // falls off toward the stone
        m=smoothstep(1.,.975,rr)*uImgOn;
      }
    }
  }

  col=aces(col*1.05);
  float l=dot(col,vec3(.299,.587,.114));
  col=mix(col,vec3(l)*vec3(1.,.985,.955),.82);
  col=pow(col,vec3(1./2.2));
  col=mix(col,im,m);
  vec2 q=gl_FragCoord.xy/uR;col*=.82+.18*pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.18);
  O=vec4(col,1);
}
