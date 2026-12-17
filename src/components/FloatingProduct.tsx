import {Component,ReactNode,Suspense,useMemo,useRef} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {useTexture} from '@react-three/drei';
import * as THREE from 'three';

type Props={src:string;still:boolean;angle:number|null;fallback:ReactNode};

// Single-view artwork stays inside a front-facing arc. Use ProductModel
// for unrestricted orbiting when the seller supplies a complete mesh.
function ObjectView({src,still,angle}:Omit<Props,'fallback'>){
  const texture=useTexture(src);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  const shape=useMemo(()=>{
    const {width,height}=texture.image as HTMLImageElement;
    const size=3.46/Math.max(width,height);
    const geometry=new THREE.PlaneGeometry(width*size,height*size,64,64);
    const position=geometry.attributes.position;
    // A smooth convex profile preserves the original UVs and alpha contour.
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i);
      position.setZ(i,.09-.055*x*x-.018*y*y);
    }
    geometry.computeBoundingSphere();
    return geometry;
  },[texture]);
  const ref=useRef<THREE.Mesh>(null);
  const phase=useRef(0);
  const base=useRef(0);
  const holding=useRef(false);
  const offset=useRef(0);
  useFrame((_,dt)=>{
    const mesh=ref.current;
    if(!mesh)return;
    const step=Math.min(dt,.08);
    if(angle!==null){
      if(!holding.current)base.current=mesh.rotation.y;
      holding.current=true;
      mesh.rotation.y=THREE.MathUtils.clamp(base.current+angle,-.66,.66);
      return;
    }
    if(holding.current){
      offset.current=mesh.rotation.y-.48*Math.sin(phase.current*1.18);
      holding.current=false;
    }
    if(still)return;
    phase.current+=step;
    const t=phase.current;
    offset.current=THREE.MathUtils.damp(offset.current,0,3.4,step);
    mesh.rotation.set(.035*Math.sin(t*1.18),
      THREE.MathUtils.clamp(.48*Math.sin(t*1.18)+offset.current,-.66,.66),
      .065*Math.sin(t*1.18),'YXZ');
    mesh.position.set(.105*Math.sin(t*1.18),.085*Math.sin(t*1.65),.085*Math.cos(t*1.18));
  });
  return <mesh ref={ref} geometry={shape}>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </mesh>;
}

class SafeView extends Component<{children:ReactNode;fallback:ReactNode}>{
  state={broken:false};
  static getDerivedStateFromError(){return {broken:true}}
  render(){return this.state.broken?this.props.fallback:this.props.children}
}
export default function FloatingProduct({src,still,angle,fallback}:Props){
  return <SafeView fallback={fallback}>
    <Canvas camera={{position:[0,0,6],fov:37}} fallback={fallback} dpr={[1,2]}
      frameloop={still&&angle===null?'demand':'always'}>
      <Suspense fallback={null}><ObjectView src={src} still={still} angle={angle}/></Suspense>
    </Canvas>
  </SafeView>;
}