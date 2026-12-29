import { Box3, Vector3, type BufferGeometry, type Object3D, Mesh } from 'three';
import { color } from '@/content/palette';
import { type Face, eyes, smile, villageHead } from './resident-portrait';
import { type Point, Sculpt, TAU, mix, gold, leather, line, porcelain, silk, skin } from './sculpt';

const gilt=0xe7b55d, dark=0x2c1c2b;

function omit(g:BufferGeometry,match:(i:number)=>boolean) {
  const p=g.getAttribute('position'),idx=g.index;
  const mask=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++)if(match(i))mask[i]=1;
  const keep:number[]=[];
  for(let i=0;i<(idx?.count??p.count);i+=3){
    const a=idx?.getX(i)??i,b=idx?.getX(i+1)??i+1,c=idx?.getX(i+2)??i+2;
    if(mask[a]||mask[b]||mask[c])continue;
    keep.push(a,b,c);
  }
  g.setIndex(keep);
}

// Measurements are in the quantised local coordinate system of each GLB,
// before the skeleton scales and offsets the head into the village.
const villageEyes:Record<string,[number,number,number]>={
  Rogue_Head:[.649,.264,.122], Rogue_Head_Hooded:[.615,.259,.12],
  Mage_Head:[.646,.281,.119], Knight_Head:[.585,.216,.115],
  Barbarian_Head:[.649,.213,.122],
};

export function kayFace(b:Sculpt,f:Face){
  const g=b.source.geometry,name=b.source.name;
  const [y,z,at]=villageEyes[name]!;
  const tile=g.getAttribute('_swatch');
  omit(g,i=>tile.getX(i)===2);
  b.frame('head',new Vector3());
  const knight=name==='Knight_Head',smith=name==='Barbarian_Head',mage=name==='Mage_Head';
  const hood=name.endsWith('Hooded');
  const surface=(x:number,h:number)=>z-2.1*x*x-.53*(h-y)**2;
  eyes(b,{...f,female:!smith&&!knight,old:smith},surface,at,y,knight?.043:.056,knight?.032:.042,knight?.007:.003,false);
  if(!knight&&!smith) {
    const lip=mage?.269:hood?.253:.259;
    smile(b,f,x=>lip-.165*Math.abs(x),y-.138,.059,.009);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const x=s*(.131+.016*j),h=y-.065-.012*(j%2);
        b.oval([x,h,surface(x,h)-.001],[.005,.004,.005],0xcc7453,line,6);
      }
    }
  }
  if(name==='Rogue_Head'){
    b.sweep([[.028,.871,.13],[.192,.857,.209],[.314,.819,.183]],[.002,.012,.008],gilt,gold);
    for(let i=0;i<6;i++){
      const t=i*TAU/6;
      b.oval([.223+.041*Math.sin(t),.822+.041*Math.cos(t),.238-.032*Math.sin(t)],[.024,.037,.022],
        mix(f.accent,0xffcfbd,.46),porcelain,9,-t);
    }
    b.oval([.226,.822,.259],[.026,.026,.023],gilt,gold);
    b.sweep([[.286,.811,.173],[.304,.753,.166],[.319,.675,.153],[.306,.634,.159]],
      [.005,.004,.004,.004],gilt,gold,1,5);
    b.oval([.307,.629,.16],[.018,.027,.018],0x7bcfb7,porcelain);
  }
  if(hood){
    for(const s of [-1,1])b.sweep([[0,.73,.346],[s*.123,.705,.303],[s*.19,.672,.249],[s*.249,.604,.196],[s*.268,.495,.174],[s*.199,.41,.16]],
      [.005,.008,.008,.009,.008,.002],gilt,gold);
  }
  if(mage||knight){
    const p:Point=mage?[0,.978,.439]:[0,.775,.352];
    b.oval(p,[.053,.074,.025],gilt,gold,10);
    b.oval([0,p[1],p[2]+.018],[.036,.054,.032],mage?0x448c82:0xa8362d,porcelain,10);
  }
}

export function rpgHead(b:Sculpt,key:string,f:Face,model:Object3D) {
  const mage=key==='rpg/Wizard', monk=key==='rpg/Monk', rogue=key==='rpg/Rogue',cleric=key==='rpg/Cleric';
  if(mage||monk) {
    b.frame('Head',new Vector3());
    const y=mage?.631:.588;
    const surface=(x:number,h:number)=>(mage?.224:.22)-.335*Math.abs(x)-.046*(h-y)+Math.max(0,h-y-.023)*.274;
    eyes(b,{...f,old:true,iris:mage?0x427b79:0x8d5130},surface,.088,y,.047,.031,-.002,false);
    for(const s of [-1,1]){
      b.sweep([[s*.016,y-.103,surface(.016,y)+.023],[s*.055,y-.097,surface(.055,y)+.027],
        [s*.112,y-.117,surface(.112,y)+.016],[s*.155,y-.105,surface(.155,y)]],
        [.005,.022,.014,.001],0xe2d4ba,3);
    }
    if(monk) {
      b.oval([0,.753,.242],[.015,.026,.008],0x8f382f,line);
      b.oval([0,.754,.251],[.007,.015,.002],gilt,gold);
    }
    return;
  }
  if(rogue||cleric) {
    // The cleric is a ritual mask, the thief wears a veil. Give their slots
    // a recessed lacquer liner and inset luminous stone, never bare skin.
    const y=cleric?.637:.595;
    const surface=(x:number,h:number)=>(cleric?.264:.274)-.204*Math.abs(x)+(h-y)*.14;
    b.frame('Head',new Vector3());
    for(const s of [-1,1]){
      const panel=(k:number,w:number,h:number,c:number,finish:number)=>{
        b.patch(14,6,c,finish,(u,v)=>{
          const t=u*2-1,x=s*.097+w*t,a=Math.sqrt(Math.max(.001,1-t*t));
          const height=y+h*(2*v-1)*a+s*t*.013;
          return [x,height,surface(x,height)+k+.006*Math.sin(v*Math.PI)*a];
        });
      };
      panel(.002,.073,.035,gilt,gold);
      panel(.006,.068,.03,dark,line);
      panel(.012,.037,.015,cleric?0x74e3d6:0xffb05a,porcelain);
      b.oval([s*.095,y,surface(.095,y)+.019],[.004,.014,.005],dark,line,7);
      b.sweep([[s*.021,y-.017,surface(.021,y)],[s*.075,y-.072,surface(.075,y)],
        [s*.135,y-.095,surface(.135,y)-.006],[s*.188,y-.045,surface(.188,y)-.027]],
        [.002,.007,.007,.001],gilt,gold);
    }
    if(cleric){
      b.sweep([[0,.649,.298],[0,.714,.29],[0,.779,.284],[0,.882,.269]],[.009,.038,.025,.001],gilt,gold,.5);
      b.oval([0,.736,.307],[.015,.037,.012],0x53a7a0,porcelain);
    }
    return;
  }
  // Replace the flat wedge below the ranger's hood and the warrior's fringe.
  const ranger=key==='rpg/Ranger';
  // The old wedge is a disconnected, two-swatch island in the static hood.
  const hood=model.getObjectByName(ranger?'Cloak':'Face');
  if(hood instanceof Mesh){
    const paint=hood.geometry.getAttribute('_inkcolor');
    omit(hood.geometry,i=>paint.getX(i)===color('limewash')||paint.getX(i)===color(ranger?'sand':'skinLight'));
  }
  const g=b.source.geometry,j=g.getAttribute('skinIndex'),p=g.getAttribute('position');
  const head=b.index('Head');
  omit(g,i=>j.getX(i)===head&&p.getY(i)>.426);
  b.frame('Head',new Vector3(0,ranger?.483:.49,ranger?-.017:.037),[.591,.71,.84]);
  villageHead(b,{...f,female:true,skin:0xffc095,hair:ranger?0x652924:0x513022},false,false);
  b.sweep([[-.151,-.056,.029],[0,-.05,.213],[.151,-.056,.029]],[.031,.052,.025],0x83513f,leather);
}

export function travellerFace(b:Sculpt,key:string,f:Face) {
  const g=b.source.geometry, head=b.index('Head');
  const joints=g.getAttribute('skinIndex'),p=g.getAttribute('position'),c=g.getAttribute('_inkcolor');
  b.frame('Head',new Vector3());
  if(key.startsWith('cube/')){
    const box=new Box3();
    omit(g,i=>{
      if(joints.getX(i)!==head||p.getZ(i)<.35||(c.getX(i)!==color('ink')&&c.getX(i)!==color('teal')))return false;
      box.expandByPoint(new Vector3().fromBufferAttribute(p,i));
      return true;
    });
    if(box.isEmpty())return;
    const mid=box.getCenter(new Vector3()),at=box.max.x-.032;
    const plane=()=>mid.z+.002;
    eyes(b,f,plane,at,mid.y,.078,.071,.002,false);
    smile(b,f,plane,mid.y-.165,.081,.021);
    for(const s of [-1,1])b.oval([s*.247,mid.y-.092,mid.z+.003],[.034,.016,.005],0xc6785b,line,8);
  } else if(key.startsWith('platformer/')){
    smile(b,f,(x,y)=>.737-.44*x*x+(y+.52)*.132,-.535,.193,.047);
    for(const s of [-1,1]){
      b.oval([s*.459,-.012,.669],[.04,.058,.017],0xffe5bd,porcelain,10);
      b.oval([s*.462,-.43,.63],[.069,.027,.035],0xc4785d,line);
    }
  }else{
    // Three narrow light strips on a ceramic shield rather than a human face.
    for(const s of [-1,1]){
      const pts:Point[]=[[0,.738,.164],[s*.044,.742,.117],[s*.085,.75,.065],[s*.118,.754,-.015]];
      b.sweep(pts,[.023,.027,.022,.003],dark,leather,.58);
      b.sweep(pts.map(([x,y,z])=>[x,y,z+.021]),[.005,.01,.007,.001],0x82e5de,porcelain,.66);
    }
  }
}

export function masked(b:Sculpt,key:string,f:Face,scale:number){
  const h=b.anchor('Head');
  b.frame('Head',h,scale);
  if(key.endsWith('/Cow')||key.endsWith('Pug')){
    const cow=key.endsWith('/Cow');
    const ivory=cow?0xffe7c1:0xeab37d;
    const fur=0x37252c;
    b.oval([0,.19,.029],[.274,.261,.225],ivory,skin,22);
    b.oval([0,.09,.109],[.219,.159,.182],ivory,skin,18);
    for(const s of [-1,1]){
      const at=s*.133,y=.198;
      b.oval([at,y,.17],[.102,.108,.061],fur,leather,16,-s*.39);
      b.oval([at,y,.221],[.067,.064,.029],dark,line,14);
      b.oval([at,y-.006,.243],[.042,.046,.016],0x855239,porcelain,12);
      b.oval([at,y+.005,.253],[.033,.038,.012],dark,line,11);
      b.oval([at-.013,y+.023,.264],[.015,.016,.006],0xffefcf,porcelain,8);
      if(cow){
        b.oval([s*.285,.265,-.016],[.139,.067,.048],fur,leather,14,s*.41);
        b.oval([s*.303,.273,.013],[.1,.041,.031],0xd48f73,skin,12,s*.41);
        b.sweep([[s*.138,.333,0],[s*.181,.387,.001],[s*.214,.436,.003],[s*.222,.48,.018],[s*.207,.516,.041]],
          [.066,.054,.039,.021,.001],0xfbd49a,porcelain,1,10);
      }else{
        b.sweep([[s*.125,.368,.025],[s*.218,.34,.054],[s*.268,.264,.046],[s*.294,.174,.011],[s*.278,.105,-.042]],
          [.038,.083,.081,.056,.002],fur,leather,.79,12);
        b.sweep([[0,.309,.19],[s*.067,.336,.183],[s*.141,.322,.161],[s*.21,.284,.119]],
          [.003,.013,.012,.001],0x815945,leather);
      }
    }
    if(cow){
      b.oval([0,.053,.272],[.179,.113,.115],0xd88779,skin,20);
      for(const s of [-1,1]){
        b.oval([s*.074,.069,.369],[.025,.018,.009],0x713545,line,10,s*.334);
        b.sweep([[s*.007,.402,.055],[s*.04,.425,.139],[s*.081,.398,.176],[s*.118,.329,.189]],
          [.013,.043,.029,.001],fur,3);
      }
      b.oval([.358,.248,.019],[.017,.038,.016],gilt,gold,8);
    }else{
      b.oval([0,.065,.237],[.149,.113,.092],fur,leather,18);
      b.oval([0,.003,.316],[.04,.058,.021],0xe47b74,porcelain);
      for(const s of [-1,1])b.oval([s*.063,.069,.299],[.074,.061,.052],0x503137,leather,14);
      b.oval([0,.129,.327],[.059,.034,.032],0x201724,leather,12);
      b.oval([-.014,.143,.354],[.02,.005,.006],0xd4a99a,porcelain);
    }
  } else if(key.includes('Knight')){
    for(const s of [-1,1]){
      b.sweep([[s*.036,.221,.301],[s*.132,.237,.304],[s*.208,.239,.295]],
        [.008,.017,.004],0xbfeae4,porcelain,.68);
      b.sweep([[0,.276,.345],[s*.119,.29,.329],[s*.235,.292,.281],[s*.29,.314,.172]],
        [.01,.014,.013,.004],gilt,gold);
      for(let j=0;j<3;j++){
        const x=.043+j*.048;
        b.sweep([[s*x,.153,.343-x*.105],[s*x,.094,.343-x*.105],[s*x,.068,.338-x*.105]],
          [.002,.012,.005],dark,leather);
      }
    }
    b.oval([0,.312,.338],[.037,.048,.015],f.accent,porcelain);
  } else {
    eyes(b,f,x=>.269-.22*x*x,.129,.218,.053,.026,.004,false);
    b.sweep([[-.274,.357,.122],[-.173,.355,.276],[0,.341,.302],[.173,.355,.276],[.274,.357,.122]],
      [.013,.024,.029,.024,.013],f.accent,silk);
    b.oval([0,.342,.312],[.034,.035,.012],gilt,gold);
  }
}
