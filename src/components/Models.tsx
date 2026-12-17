import * as THREE from 'three';

const gold = '#e6b577', black = '#242225', ivory = '#f4e2c8';
const sides = [-1, 1];

function Disc({ y, r, h, color, metal = false }: {
  y: number; r: number; h: number; color: string; metal?: boolean
}) {
  return <mesh position-y={y}>
    <cylinderGeometry args={[r, r, h, 72]} />
    <meshStandardMaterial color={color} metalness={metal ? .68 : .12} roughness={metal ? .28 : .55} />
  </mesh>;
}

function Headphones() {
  return <group rotation={[.12, -.58, -.28]} position-y={-.15}>
    {[1.21, 1.13].map((r,i) =>
      <mesh key={r} position-y={.32} scale={[1,1,2.15]}>
        <torusGeometry args={[r, i ? .096 : .085, 24, 80, Math.PI]} />
        <meshStandardMaterial color={i ? black : '#393537'} />
      </mesh>)}
    {sides.map(s => <group key={s} position={[s*1.18, .32, 0]}>
      <Disc y={-.18} r={.092} h={.52} color={gold} metal />
      <mesh scale={[1,1,2.1]}>
        <boxGeometry args={[.29,.24,.26]} />
        <meshStandardMaterial color={gold} metalness={.65} roughness={.27}/>
      </mesh>
      <group position={[-s*.16,-.88,0]} rotation-z={-s*1.39} scale={[1.16,1,1]}>
        <Disc y={0} r={.659} h={.41} color={black}/>
        <Disc y={.213} r={.641} h={.039} color={gold} metal/>
        <Disc y={.249} r={.619} h={.05} color="#161519"/>
        <Disc y={.28} r={.12} h={.018} color={gold} metal/>
        <mesh rotation-x={Math.PI/2} position-y={-.31}>
          <torusGeometry args={[.478,.19,32,72]}/>
          <meshStandardMaterial color="#302c2b" roughness={.72}/>
        </mesh>
        <Disc y={-.23} r={.38} h={.08} color="#100f10"/>
      </group>
    </group>)}
  </group>;
}

// Cross sections from toe to heel. Each row is x, width radius, upper height.
const profile = [[-1.8,.02,.03],[-1.71,.36,.22],[-1.45,.58,.34],
  [-1,.64,.4],[-.65,.63,.46],[-.28,.55,.68],[.2,.5,1.1],
  [.48,.49,1.18],[.89,.51,.96],[1.42,.49,1.12],[1.6,.39,1],[1.69,.02,.85]];

function shoePart(sole:boolean) {
  const points:number[] = [], indices:number[] = [];
  profile.forEach(([x,w,h],i) => {
    for(let j=0;j<40;j++) {
      const a = j*Math.PI/20;
      const round = (v:number) => Math.sign(v)*Math.pow(Math.abs(v),.58);
      const base = -.35 + Math.max(0,-x-1)*.26;
      points.push(x,base+(sole ? -.135 : h/2)+round(Math.cos(a))*(sole?.16:h/2),
        w*round(Math.sin(a))*(sole?1.07:1));
      const k=i*40+j, n=i*40+(j+1)%40;
      if(i) indices.push(k-40,n-40,k,n-40,n,k);
    }
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const upper=shoePart(false), sole=shoePart(true);

function Sneaker() {
  return <group rotation={[.34,-.34,.32]}>
    <mesh geometry={upper} dispose={null}><meshStandardMaterial color={ivory} side={THREE.DoubleSide}/></mesh>
    <mesh geometry={sole} dispose={null}><meshStandardMaterial color={black} side={THREE.DoubleSide}/></mesh>
    <mesh position={[.99,.68,0]} scale={[.57,.14,.39]}>
      <sphereGeometry/><meshStandardMaterial color="#151417"/>
    </mesh>
    {Array.from({length:6},(_,i)=>
      <mesh key={i} position={[-.45+i*.147,.25+i*.116,0]} rotation-x={Math.PI/2}>
        <cylinderGeometry args={[.038,.038,.84,16]}/><meshStandardMaterial color={black}/>
      </mesh>)}
    {sides.map(s=><mesh key={s} position={[.42,.04,s*.51]} rotation-z={.34} scale={[.75,.095,.037]}>
      <sphereGeometry/><meshStandardMaterial color={gold}/>
    </mesh>)}
  </group>;
}

const shirt = new THREE.Shape();
shirt.moveTo(-.38,1.29);
shirt.quadraticCurveTo(0,.62,.38,1.29);
for(const [x,y] of [[.92,1.1],[1.51,.4],[1.05,.06],[.75,.4],[.81,-1.3],
  [-.81,-1.3],[-.75,.4],[-1.05,.06],[-1.51,.4],[-.92,1.1]]) shirt.lineTo(x,y);
shirt.closePath();

export default function Model({index}:{index:number}) {
  if(index===0) return <Headphones/>;
  if(index===1) return <Sneaker/>;
  if(index===2) return <group rotation={[.03,-.32,.05]}>
    <mesh position-z={-.09}>
      <extrudeGeometry args={[shirt,{depth:.18,bevelThickness:.09,bevelSize:.07,bevelSegments:6}]}/>
      <meshStandardMaterial color="#373338" roughness={.83}/>
    </mesh>
    <mesh position={[.42,.49,.19]}>
      <boxGeometry args={[.32,.035,.03]}/><meshStandardMaterial color={gold}/>
    </mesh>
  </group>;
  return <group rotation={[.2,0,-.13]}>
    <Disc y={-.25} r={1.23} h={1.13} color={ivory}/>
    <Disc y={-.84} r={1.19} h={.08} color={gold} metal/>
    <Disc y={.35} r={1.18} h={.09} color={black}/>
    <Disc y={.61} r={1.25} h={.49} color={gold} metal/>
    <mesh position={[0,-.25,1.23]} rotation-z={Math.PI/4}>
      <boxGeometry args={[.27,.27,.025]}/><meshStandardMaterial color="#936533"/>
    </mesh>
  </group>;
}
