import { type Face } from './resident-portrait';
import { gold, skin, leather, mix, porcelain, Sculpt, silk, TAU } from './sculpt';
const gilt=0xe6ac56, ivory=0xffeac5;

function boot(b:Sculpt, colour:number, trim:number, side:number){
  const leg=side===1?'LowerLeg_L':'LowerLeg_R';
  const welt=mix(colour,0x291929,.65);
  const upper=mix(colour,0x562a24,.28);
  // A broad, nearly flat support polygon under the ball of the foot. The
  // vamp turns up past the toes and the heel stays underneath the ankle.
  const rows=[
    [-.039,.057,.087,.036,welt],[-.036,.071,.106,.038,welt],
    [-.024,.074,.109,.039,welt],[-.019,.075,.11,.04,mix(gilt,welt,.43)],
    [-.012,.075,.111,.04,upper],[.013,.075,.112,.041,upper],
    [.03,.073,.108,.039,upper],[.041,.072,.095,.026,upper],
    [.051,.069,.08,.014,upper],[.066,.067,.068,0,upper],
    [.099,.071,.072,-.002,upper],[.115,.074,.077,-.001,trim],
    [.124,.072,.075,-.001,trim],[.13,.073,.075,-.001,welt],
    [.13,.042,.049,-.001,welt],[.103,.01,.01,-.001,welt],
  ] as const;
  b.patch(14,rows.length-1,upper,leather,(u,v)=>{
    const [y,w,d,offset,shade]=rows[Math.round(v*(rows.length-1))]!;
    b.blend(leg,Math.max(0,Math.min(1,(y-.025)/.069)));
    const x=Math.sin(u*TAU),z=Math.cos(u*TAU);
    return [x*w*(1+.065*z),y+.009*Math.max(0,z-.52)*2*(1-v),z*d+offset,shade];
  },true);
  b.blend(leg,0);
  b.patch(14,1,welt,leather,(u,v)=>[.057*v*Math.sin(u*TAU),-.039,.036+.087*v*Math.cos(u*TAU)],true);
  b.blend(leg,.9);
  b.oval([.064*side,.087,.027],[.009,.013,.015],gilt,gold,7);
  b.sweep([[-.058,.086,.031],[0,.08,.073],[.058,.086,.031]],[.009,.012,.009],welt,leather,.44,5);
}

export function villageDress(b:Sculpt,scale:number,f:Face,key:string,coat:number,shoes:number) {
  for (const [name,s] of [['Foot_L',1],['Foot_R',-1]] as const){
    b.frame(name,b.anchor(name),scale);
    boot(b,shoes,mix(shoes,ivory,.49),s);
  }
  const trim=mix(coat,0x1b203b,.54),contrast=mix(f.accent,ivory,.16);
  const baker=/Chef/.test(key);
  const soldier=/Soldier|Knight|Ninja|Worker|Viking|Pirate/.test(key);
  const physician=/Doctor|Suit|Classy/.test(key);
  const obi=/Kimono/.test(key);
  b.frame('Torso',b.anchor('Torso'),scale);
  // The two collars turn over each other, with a visible inside lining.
  const border=physician?ivory:soldier?mix(coat,gilt,.51):contrast;
  const shawl=physician?mix(coat,0xb3c8d3,.43):baker?0x9a3930:obi?0x7a2828:trim;
  const stone=physician?0x327578:baker?ivory:f.accent;
  const apron=baker||/Worker/.test(key);
  const plate=/Soldier|Knight|Viking/.test(key);
  const tunic=obi||/BaseCharacter|Casual2|CasualBald|CasualFemale|Suit|Doctor|Ninja|Classy|Zombie|Worker/.test(key);
  if(plate) armour(b,scale,key,coat,trim,f);
  else if(apron) {
    trade(b,scale,baker,coat,trim,f);
  } else if(tunic) {
    wrapCoat(b,scale,key,coat,trim,contrast,physician,obi,f);
  } else {
    mantle(b,shawl,border,trim,stone);
  }
  for(const s of [-1,1]){
    const name=s>0?'LowerArm_L':'LowerArm_R';
    b.frame(name,b.anchor(name),scale);
    const c=soldier?mix(shoes,0x3b2332,.42):trim;
    b.patch(12,8,c,leather,(u,v)=>{
      const t=Math.max(0,Math.min(1,(v-.125)/.75));
      const x=.162+t*.11;
      const r=v===1||v===0?.062:(baker||physician||obi?.131:.104)-.005*t+.004*Math.cos(6*t);
      b.blend(s===1?'Fist_L':'Fist_R',.67*t*t);
      return [s*x,Math.cos(u*TAU)*r-.005,Math.sin(u*TAU)*r*s+.008,v<.177||v>.84?border:c];
    },true);
  }
  for(const s of [-1,1]){
    const name=s>0?'Fist_L':'Fist_R';
    b.frame(name,b.anchor(name),scale);
    const glove=/Soldier|Knight|Worker|Viking|Cow$|Pug|Ninja/.test(key);
    const kind=glove?leather:skin;
    const hand=glove?mix(shoes,0x291c36,.33):f.skin;
    const knuckle=glove?mix(hand,ivory,.19):mix(hand,0xcd5a47,.22);
    b.oval([s*.063,.005,0],[.108,.075,.083],hand,kind,12);
    for(let i=0;i<4;i++){
      const z=.055-.037*i;
      const end=.173+.013*Math.sin(1.5*i)-.007*i;
      b.sweep([[s*.093,.028,z],[s*(end-.024),.039,z],[s*end,.018,z],
        [s*(end+.008),-.021,z-.002],[s*(end-.036),-.063,z-.004],[s*(end-.065),-.057,z-.004]],
        [.012,.024,.024,.023,.021,.001],i===3?knuckle:hand,kind,.94,7);
    }
    b.sweep([[s*.019,-.009,.043],[s*.049,-.019,.074],[s*.081,-.054,.082],[s*.11,-.069,.069],[s*.138,-.057,.055]],
      [.015,.04,.035,.03,.002],knuckle,kind,.94,9);
    if(glove){
      b.oval([s*.066,.076,.005],[.041,.011,.044],trim,leather,8);
      b.oval([s*.066,.086,.005],[.017,.005,.018],gilt,gold,7);
    }
  }
  b.frame('Abdomen',b.anchor('Abdomen'),scale);
  b.blend('Body',.58);
  // Braided sash. The purse, toggles and hanging cords all follow the
  // same pelvis/abdomen weights as the cloth under them.
  const belt=obi?mix(f.accent,0xb03d2d,.24):mix(shoes,0x382633,.52);
  const width=obi?.142:plate?.108:.081;
  b.patch(28,8,belt,obi?silk:leather,(u,v)=>{
    const theta=u*TAU;
    const r=.3-.011*v+.005*Math.sin(v*Math.PI);
    const z=.239-.006*v+.004*Math.sin(v*Math.PI);
    const hem=Math.abs(v-.5)>.46;
    return [r*Math.sin(theta),-.126+width*v+.014*Math.sin(theta+.36),z*Math.cos(theta)+.001,
      hem?mix(belt,ivory,.57):mix(belt,trim,.26*Math.cos(v*9)**2)];
  },true);
  b.oval([0,-.08,.236],[.054,.05,.019],gilt,gold,10);
  b.oval([0,-.08,.25],[.037,.034,.019],trim,leather,10);
  b.oval([0,-.08,.262],[.024,.024,.016],stone,porcelain,8);
  const right=f.female?-1:1;
  b.oval([right*.225,-.146,.137],[.066,.087,.049],mix(shoes,0x5f3824,.53),leather,10,.15*right);
  b.oval([right*.225,-.119,.169],[.061,.043,.026],belt,leather);
  b.oval([right*.225,-.136,.194],[.012,.012,.009],gilt,gold,8);
  if(!soldier&&!physician) {
    for(const s of [-1,1]){
      b.oval([s*.066,-.078,-.216],[.074,.053,.033],trim,silk,10,s*.37);
      b.sweep([[s*.046,-.083,-.234],[s*.086,-.164,-.245],[s*.128,-.249,-.223]],[.025,.042,.027],trim,silk,.33);
    }
    b.oval([0,-.077,-.242],[.043,.051,.028],contrast,silk);
  }
}

function mantle(b:Sculpt,shawl:number,border:number,trim:number,stone:number) {
  const tip=.065;
  const collar=(u:number,v:number,k:number)=>{
    const theta=TAU*(u-.5),sx=Math.sin(theta),front=Math.cos(theta);
    const t=Math.sin(v*Math.PI),d=(1-v)**.83;
    const w=.143+.166*d+.025*t+k;
    const z=.131+.098*d+.022*t+k;
    const corner=Math.pow(Math.max(0,front),3);
    const y=.362-d*(.191+(.171-tip)*corner)+.068*Math.abs(sx)*d+.024*t;
    return [sx*w,y,front*z+.012*d] as const;
  };
  b.patch(36,13,shawl,8,(u,v)=>{
    const [x,y,z]=collar(u,v,0);
    return [x,y,z,mix(shawl,ivory,.092*Math.sin(u*38+v*2)**2)];
  },true);
  for(const [off,width,clr] of [[.004,.066,border],[.104,.023,gilt],[.73,.14,ivory]] as const){
    b.patch(36,3,clr,silk,(u,v)=>[...collar(u,off+width*v,.0035)],true);
  }
  b.oval([0,tip+.065,.234],[.043,.047,.02],trim,leather,12);
  b.oval([0,tip+.065,.245],[.032,.036,.019],gilt,gold,10);
  b.oval([0,tip+.065,.256],[.022,.026,.018],stone,porcelain,10);
  {
    for(const s of [-1,1]){
      b.sweep([[s*.007,tip+.033,.251],[s*.021,tip-.003,.246],[s*.034,tip-.044,.232]],[.006,.008,.005],gilt,gold);
      b.oval([s*.034,tip-.044,.232],[.009,.015,.01],ivory,porcelain,7);
    }
  }
}

function trade(b:Sculpt,scale:number,cook:boolean,coat:number,trim:number,f:Face){
  const neck=cook?0xab3130:mix(f.accent,0x53422e,.55);
  const bib=cook?0xe9d9b5:mix(coat,0x523625,.57);
  b.patch(26,9,neck,silk,(u,v)=>{
    const a=u*TAU,d=1-v,t=Math.sin(v*Math.PI);
    const r=.139+.091*d+.032*t;
    const y=.358-.144*d-.09*d*Math.pow(Math.max(0,Math.cos(a)),4)+.013*Math.sin(a*2);
    return [r*Math.sin(a),y,r*.923*Math.cos(a),mix(neck,0x471f2c,.22*Math.cos(v*10))];
  },true);
  b.oval([-.018,.178,.211],[.057,.041,.046],neck,silk);
  for(const s of [-1,1]){
    b.sweep([[0,.183,.214],[s*.046,.15,.232],[s*.083,.117,.221],[s*.099,.071,.208]],[.018,.032,.04,.004],neck,silk,.44);
    b.sweep([[s*.17,.298,-.059],[s*.172,.303,.058],[s*.157,.223,.134],[s*.124,.118,.176]],[.024,.026,.028,.027],bib,leather,.55);
  }
  b.frame('Abdomen',b.anchor('Abdomen'),scale);
  b.patch(12,12,bib,leather,(u,v)=>{
    b.blend('Torso',.12+.88*v);
    const x=(2*u-1)*(.154+.062*(1-v));
    return [x,-.106+.429*v,.244-.068*Math.pow(Math.abs(u*2-1),2)-.036*v+.009*Math.cos(u*14),v===1||u===1||u===0?trim:bib];
  });
  for(const s of [-1,1])b.oval([s*.122,.296,.17],[.013,.015,.012],gilt,gold,8);
  b.blend('Body',.51);
  b.patch(15,10,bib,leather,(u,v)=>{
    const sx=2*u-1;
    const seam=v<=.101||u<.07||u>.93;
    b.blend(sx>0?'UpperLeg_L':'UpperLeg_R',(1-v)*Math.min(.65,Math.abs(sx)*2.3));
    return [.233*sx,-.383+v*.312+.024*sx*sx,.234-.061*sx*sx-.016*v+.013*Math.sin(u*15)*(1-v),seam?mix(bib,trim,.42):bib];
  });
  b.patch(10,5,mix(bib,trim,.25),leather,(u,v)=>{
    const sx=2*u-1;
    b.blend(sx>0?'UpperLeg_L':'UpperLeg_R',(.738-.372*v)*Math.min(.65,Math.abs(sx)*1.46));
    return [.145*sx,-.301+.116*v,.258-.029*sx*sx+.004*v,v===1?trim:undefined];
  });
  b.blend('Body',.67);
  for(let i=0;i<2;i++){
    const x=.061+i*.048;
    b.sweep([[x,-.224,.25],[x+.008,-.165,.25],[x+.019,-.092,.26]],[.011,.014,.012],i?0x743527:gilt,leather);
  }
}

function armour(b:Sculpt,scale:number,key:string,coat:number,trim:number,f:Face) {
  const bright=/Golden/.test(key);
  const lamella=bright?0xb67133:mix(coat,0x324157,.63),ridge=bright?0xf4c671:0x89a3ab;
  // Stepped overlapping courses, in the same order as the body bends.
  for(let i=0;i<4;i++){
    b.patch(32,5,lamella,gold,(u,v)=>{
      const t=TAU*u,d=Math.cos(t),r=.24-.016*v+.022*(i/3);
      const y=-.224+i*.106+.118*v-.039*d*d;
      b.blend('Abdomen',Math.min(.98,Math.max(0,(.091-y)*3.8)));
      const edge=v<.11||v>.96;
      return [r*Math.sin(t),y,d*(.213-.021*v)+.008,edge?ridge:lamella];
    },true);
  }
  b.oval([0,.138,.211],[.093,.096,.036],gilt,gold,10);
  b.oval([0,.138,.239],[.069,.074,.022],trim,leather,10);
  b.oval([0,.138,.258],[.039,.046,.022],f.accent,porcelain,10);
  for(const s of [-1,1]){
    const pivot=s>0?'UpperArm_L':'UpperArm_R';
    b.frame(pivot,b.anchor(pivot),scale);
    for(let i=0;i<2;i++){
      b.patch(18,6,lamella,gold,(u,v)=>{
        const r=.153-i*.006+.013*Math.sin(v*Math.PI);
        return [s*(.039+i*.085+v*.104),Math.cos(u*TAU)*r,Math.sin(u*TAU)*r*s,
          v===1?gilt:v===0?ridge:lamella];
      },true);
    }
    for(let i=0;i<3;i++)b.oval([s*(.081+i*.065),.044,.151],[.014,.014,.014],gilt,gold,7);
  }
}

function wrapCoat(b:Sculpt,scale:number,key:string,coat:number,trim:number,contrast:number,physician:boolean,obi:boolean,f:Face){
  const ink=physician?mix(coat,0x31616b,.51):trim;
  const lining=physician?mix(ivory,0xf1f9f9,.55):ivory;
  const field=obi?mix(f.female?0x469090:0x436289,coat,.24):mix(coat,ink,.16);
  const band=obi?0x8f3231:physician?ink:mix(f.accent,trim,.63);
  const focus= /Doctor|Classy/.test(key);
  const mantle=focus||/Suit/.test(key);
  const height=mantle?.241:.293;
  const wrap=(u:number,v:number,depth=0)=>{
    const t=(u-.5)*TAU;
    const y=.321-(1-v)*.621;
    const shoulder=Math.exp(-((v-.755)**2)/.025);
    const open=1-Math.pow(v,18);
    const w=.137+open*(.114-.016*v)+.047*shoulder;
    const d=.134+open*(.061-.019*v)+.018*Math.sin(3*v);
    const r=.009*Math.cos(8*t+1.5*v);
    b.blend('Abdomen',Math.min(.97,Math.max(0,(.11-y)*3.67)));
    return [(w+r+depth)*Math.sin(t),y,(d+.67*r+depth)*Math.cos(t)+.011] as const;
  };
  b.patch(32,16,field,silk,(u,v)=>[...wrap(u,v),mix(field,trim,.18*(1-v))],true);
  // Inner and outer fronts turn into the collar and cross under the breast.
  for(const side of [-1,1]){
    const yEnd=side<0?.121:-.269;
    const lapel=(u:number,v:number,z:number)=>{
      const y=yEnd+(.335-yEnd)*v;
      const w=mantle?.051:.08;
      const x=side*(.086*v-(1-v)*(side<0?.002:mantle?.059:.135))+w*(u-.5);
      const a=(y+.3)/.621;
      const angle=Math.asin(Math.max(-.96,Math.min(.96,x/(.239+.044*Math.sin(a*2)))));
      const p=wrap(.5+angle/TAU,Math.min(a,.984),z+(side<0?.022:.036));
      return [x,y,p[2]+.009*Math.sin(u*Math.PI)] as const;
    };
    b.patch(6,15,side<0?ink:band,silk,(u,v)=>{
      const c=u<.29?lining:u>.82?gilt:undefined;
      return [...lapel(u,v,0),c];
    });
  }
  if(mantle) {
    for(let j=0;j<3;j++){
      const y=.069-.087*j;
      b.blend('Abdomen',.05+.26*j);
      b.sweep([[-.051,y,.239],[0,y+.006,.257],[.051,y,.231]],[.005,.009,.006],ink,silk);
      b.oval([0,y,.259],[.016,.013,.011],gilt,gold,7);
    }
  }else{
    b.oval([.137,.123,.188],[.028,.027,.021],gilt,gold,9);
    b.oval([.14,.122,.21],[.02,.021,.014],contrast,porcelain,8);
  }
  b.frame('Body',b.anchor('Body'),scale);
  const long=obi||f.female||/Doctor|Ninja/.test(key);
  b.patch(48,12,field,8,(u,v)=>{
    const a=(u-.5)*TAU,t=Math.sin(a),d=Math.cos(a);
    const fold=.014*Math.sin(12*a+v)*(.24+.76*(1-v));
    const drop=long?height:.179;
    const w=.235+(.136+fold)*(1-v)+fold;
    const z=.17+.116*(1-v)+fold;
    const y=.054-drop*(1-v)+.009*Math.sin(3*a);
    // Each half of the skirt yields to the advancing knee. Fade the influence
    // at the centre folds, where left and right panels meet, and at the waist.
    const follow=Math.min(1,Math.abs(t)*3.2)*Math.min(1,(1-v)*1.23)*(.34+.23*Math.max(0,d));
    b.blend(t>0?'UpperLeg_L':'UpperLeg_R',follow);
    return [t*w,y,z*d-.009,v<.061?band:v<.13?lining:field];
  },true);
}
