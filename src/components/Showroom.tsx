'use client';

import { Component, ReactNode, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import Model from './Models';

function Floating({index, still}:{index:number; still:boolean}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({clock, pointer},dt)=>{
    if(!ref.current || still) return;
    const t=clock.elapsedTime;
    ref.current.position.y=.085*Math.sin(t*1.5);
    ref.current.rotation.y=THREE.MathUtils.damp(ref.current.rotation.y,
      Math.sin(t*.65)*.3+pointer.x*.32,5,dt);
    ref.current.rotation.x=THREE.MathUtils.damp(ref.current.rotation.x,-pointer.y*.14,5,dt);
  });
  return <group ref={ref}><Model index={index}/></group>;
}

class Boundary extends Component<{children:ReactNode; fallback:ReactNode}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed ? this.props.fallback : this.props.children;}
}

export default function Showroom({index,still,image,name}:{
  index:number; still:boolean; image:string; name:string
}) {
  const fallback=<img className="fallback" src={image} alt={name}/>;
  return <Boundary fallback={fallback}>
    <Canvas camera={{position:[0,0,6],fov:41}} dpr={[1,1.6]} fallback={fallback}
      frameloop={still?'demand':'always'}>
      <ambientLight intensity={1.15}/>
      <directionalLight position={[4,6,5]} intensity={3.4}/>
      <directionalLight position={[-4,2,-3]} color="#ffcb88" intensity={5}/>
      <pointLight position={[-2,0,3]} intensity={13} color="#ffd4a0"/>
      <Floating key={index} index={index} still={still}/>
      <OrbitControls key={"camera-"+index} enableZoom={false} enablePan={false}
        enableDamping={!still} minPolarAngle={.5} maxPolarAngle={2.64}/>
    </Canvas>
  </Boundary>;
}
