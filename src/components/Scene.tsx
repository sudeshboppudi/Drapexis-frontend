'use client';
import {Canvas,useFrame} from '@react-three/fiber';
import {RoundedBox,OrbitControls,ContactShadows} from '@react-three/drei';
import {useRef} from 'react';
import * as THREE from 'three';
function Bag({paused}:{paused:boolean}){const ref=useRef<THREE.Group>(null);useFrame((s,d)=>{if(ref.current&&!paused){ref.current.rotation.y+=d*.25;ref.current.position.y=Math.sin(s.clock.elapsedTime)*.12}});return <group ref={ref}><RoundedBox args={[2.2,2.6,.9]} radius={.05}><meshStandardMaterial color="#222222" roughness={.65}/></RoundedBox>{[-.37,.37].map(z=><mesh key={z} position={[0,1.3,z]}><torusGeometry args={[.55,.055,16,64,Math.PI]}/><meshStandardMaterial color="#c5a572" metalness={.4}/></mesh>)}<mesh position={[0,0,.456]}><planeGeometry args={[1.7,.48]}/><meshStandardMaterial color="#b99b68"/></mesh><mesh position={[0,-.45,.46]}><planeGeometry args={[1.2,.025]}/><meshStandardMaterial color="#b99b68"/></mesh></group>}
export default function Scene({paused}:{paused:boolean}){return <Canvas camera={{position:[4,2,6],fov:40}} dpr={[1,1.5]} fallback={<p>3D requires WebGL support.</p>}><ambientLight intensity={1.4}/><directionalLight position={[4,5,5]} intensity={3}/><Bag paused={paused}/><ContactShadows position={[0,-1.5,0]} opacity={.4} scale={7}/><OrbitControls enablePan={false} minDistance={4} maxDistance={10}/></Canvas>}
