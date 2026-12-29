import { Sculpt, type Sample, TAU, skin, gold, hair, iris, line, porcelain, mix } from './sculpt';

export type Face = {
  skin: number;
  hair: number;
  accent: number;
  iris: number;
  female: boolean;
  old: boolean;
  seed: number;
};

const kohl=0x32192c;
const gilt=0xe8ae57;
const pow=(a:number,b:number)=>Math.sign(a)*Math.pow(Math.abs(a),b);
const sq=(x:number)=>x*x;

/** A pair of curved, almond-shaped surfaces. Both lids share exactly the
 * same seam at closure. Never squeeze a whole sphere inside the skull. */
export function eyes(
  b:Sculpt, face:Face, surface:(x:number,y:number)=>number, at:number,y:number,
  rx:number,ry:number, angle:number, showBrows=true,
) {
  const {female,old}=face;
  const tilt=angle + .002 * ((face.seed%5)-2);
  const pencil=mix(face.hair,kohl,old?.25:.61);
  for (const sign of [-1,1]) {
    function lid(u:number, v:number, edge:number, layer:number, c?:number):Sample {
      const t=u*2-1;
      const a=t*sign;
      const arch=Math.sqrt(Math.max(.00004,1-t*t));
      const x=at*sign+rx*t;
      const mid=y+tilt*a;
      const py=mid+ry*((2*v-1)*arch+.132*arch*arch)+edge;
      const shut=mid+ry*(.22*arch*arch-.335)+edge*(v>0?1:.2);
      const z=surface(x,py)+layer;
      return [x,py,z,c,t,(py-y)/ry,shut-py,surface(x,shut)-surface(x,py)];
    }
    b.patch(18,7,face.iris,iris,(u,v)=>{
      const d=Math.sin(u*Math.PI)*Math.sin(v*Math.PI);
      const p=lid(u,v,0,.0042+.008*d);
      p[7]!-=.008*d;
      return p;
    });
    // Raised lash, scleral shadow and a fine, lighter lower waterline.
    b.patch(20,2,kohl,line,(u,v)=>{
      const width=(.002+.008*Math.sin(Math.PI*u))*(female?1.28:1);
      return lid(u,1,width*(v*1.55-.36),.0068);
    });
    b.patch(15,1,mix(kohl,face.skin,.21),line,(u,v)=>lid(u,0,(v-.58)*.0047,.0054));
    if(female) {
      b.patch(6,2,kohl,line,(u,v)=>{
        const t=sign>0?u:1-u, x=sign*(at+rx*(.76+.47*t));
        const py=y+tilt+ry*(.315+.24*t+.49*t*t+v*.535*(1-t));
        const shut=y+tilt+ry*(-.31+.16*t+.42*t*t+v*.316*(1-t));
        return [x,py,surface(x,py)+.006,undefined,u,v,shut-py,surface(x,shut)-surface(x,py)];
      });
    }
    if(showBrows){
      const browHeight=(old?1.62:1.82)+.036*(face.seed%4);
      b.patch(14,3,pencil,hair,(u,v)=>{
        const t=sign>0?u:1-u;
        const x=sign*(at+rx*(2.17*t-1.06));
        const width=Math.pow(Math.sin(t*Math.PI),.57)*(1.42-t)*(female?.012:old?.026:.021);
        const py=y+browHeight*ry+tilt*(t-.42)+.017*Math.sin(Math.PI*(t-.061))+(v-.5)*width;
        const z=surface(x,py)+.004+.31*width*Math.sin(v*Math.PI);
        return [x,py,z,mix(pencil,face.hair,.46*v)];
      });
    }
    if(old){
      b.patch(9,1,mix(face.skin,kohl,.25),line,(u,v)=>{
        const t=sign>0?u:1-u, x=sign*(at+rx*(.08+1.15*t));
        const py=y-ry*(1.24-.31*t*t)+.003*v;
        return [x,py,surface(x,py)+.0025];
      });
    }
  }
}

export function smile(b:Sculpt,face:Face,surface:(x:number,y:number)=>number, y:number, w:number, lift:number){
  const rosy=mix(face.skin,0xa12c44,face.female?.61:.39);
  b.patch(18,3,rosy,line,(u,v)=>{
    const t=2*u-1,x=w*t, py=y+lift*t*t+(1-t*t)*(v-.87)*(face.female?.018:.013);
    return [x,py,surface(x,py)+.0019,mix(rosy,face.skin,.36*(1-v))];
  });
  b.patch(18,1,0x642a35,line,(u,v)=>{
    const t=2*u-1,x=w*t,py=y+lift*t*t+(v-.44)*(.004+.0023*(1-t*t));
    return [x,py,surface(x,py)+.0029];
  });
  b.patch(8,1,0xffd8bb,line,(u,v)=>{
    const x=w*(u-.41)*.74,py=y-.009+.003*v*Math.sin(u*Math.PI);
    return [x,py,surface(x,py)+.0027];
  });
}

// Profile of a small carved head, measured relative to the head joint.
// y, z centre, cheek breadth and depth of this section.
const profile=[
 [-.062,.036,.006,.007], [-.048,.043,.072,.094],[-.034,.042,.134,.161],
 [-.016,.041,.178,.208],[.009,.033,.213,.236],[.041,.022,.245,.261],[.059,.017,.26,.272],
 [.072,.013,.269,.277],[.11,.008,.285,.288],[.126,.006,.291,.293],[.142,.005,.296,.296],[.155,.004,.301,.298],
 [.17,.003,.305,.3],[.194,.003,.309,.302],[.224,.002,.309,.303],
 [.249,.002,.307,.302],[.276,.001,.306,.302],[.302,.001,.305,.302],
 [.332,0,.306,.304],[.378,-.003,.303,.296],[.427,-.008,.298,.286],
 [.469,-.013,.281,.267],[.512,-.014,.246,.234],[.548,-.011,.199,.19],
 [.573,-.007,.139,.147],[.589,-.008,.075,.073],[.595,-.008,.001,.001],
] as const;

export function headSection(y:number):[number,number,number] {
  let i=1;
  while(i<profile.length-1&&profile[i]![0]<y)i++;
  const a=profile[i-1]!,d=profile[i]!,v=(y-a[0])/(d[0]-a[0]);
  return [a[1]+v*(d[1]-a[1]),a[2]+v*(d[2]-a[2]),a[3]+v*(d[3]-a[3])];
}

export function villageHead(b:Sculpt,f:Face,beard=false,earring=true){
  const {skin:base,female,old}=f;
  const blush=mix(base,0xcb4242,.455);
  const chin=(female?.925:.98)+.012*(f.seed%5);
  const jaw=(y:number)=>1+(chin-1)*Math.max(0,1-y/.23);
  // A continuous nose bridge flares into two soft alae above the philtrum.
  const relief=(x:number,y:number)=>{
    const end=sq((y-.145)/.033), xx=sq(x/.036);
    const nose= .026*Math.exp(-end-xx)+.009*Math.exp(-sq((y-.187)/.069)-sq(x/.023));
    const lip=.008*Math.exp(-sq((y-.067)/.021)-sq(x/.066));
    const orbit=.009*Math.exp(-sq((Math.abs(x)-.119)/.072)-sq((y-.223)/.047));
    return nose+lip-orbit;
  };
  const front=(x:number,y:number)=>{
    const [mid,w,d]=headSection(y);
    const rx=w*jaw(y);
    const curve=Math.pow(Math.max(.0001,1-Math.pow(Math.abs(x/rx),2.43)),1/2.43);
    return mid+d*curve+relief(x,y);
  };
  b.patch(52,profile.length-1,base,skin,(u,v)=>{
    const [y,mid,width,depth]=profile[Math.round(v*(profile.length-1))]!;
    // Concentrate samples on the bridge and mouth rather than the nape.
    const theta=(u-.5)*TAU-.52*Math.sin((u-.5)*TAU);
    const x=width*pow(Math.sin(theta),2/2.43)*jaw(y),k=Math.cos(theta);
    const z=mid+depth*pow(k,2/2.43)+(k>0?relief(x,y):0);
    const cheek=Math.exp(-sq((Math.abs(x)-.18)/.084)-sq((y-.146)/.051));
    const nose=Math.exp(-sq(x/.049)-sq((y-.132)/.034));
    const tint=mix(base,blush,k>0?cheek*.75+nose*.58:0);
    return [x,y,z,mix(tint,0x8a413b,Math.max(0,.095-y)*1.5+Math.max(0,y-.325)*.8)];
  },true);
  const at=.119+.003*(f.seed%4),ry=(female?.052:.046)*(old?.83:1);
  eyes(b,f,front,at,.226,.068,ry,old?-.004:female?.008:.003);
  if(!beard)smile(b,f,front,.069,.061+.005*(f.seed%4),.011+.002*(f.seed%4));
  for(const s of [-1,1]){
    b.oval([s*.015,.128,front(.015,.128)-.0006],[.0058,.0021,.0028],mix(base,0x692b30,.57),line,7,s*.19);
    b.oval([s*.295,.148,.007],[.051,.079,.045],mix(base,blush,.22),skin,12,-s*.24);
    b.oval([s*.308,.151,.036],[.024,.044,.019],mix(base,blush,.69),skin,9,-s*.24);
    if(female && earring){
      b.oval([s*.31,.091,.034],[.015,.015,.015],gilt,gold);
      b.sweep([[s*.31,.092,.034],[s*.316,.056,.046],[s*.316,.023,.047]],[.005,.004,.005],gilt,gold);
      b.sweep([[s*.316,.049,.048],[s*.316,.014,.05],[s*.316,-.003,.05]],[.003,.016,.001],f.accent,porcelain);
    }
    if(f.seed%3===1){
      for(let i=0;i<3;i++){
        const x=s*(.15+i*.022),y=.157-.013*(i%2);
        b.oval([x,y,front(x,y)+.001],[.004,.003,.003],mix(base,0x762b21,.4),line,6);
      }
    }
  }
}
