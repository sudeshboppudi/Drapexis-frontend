import {Component,ReactNode,Suspense} from 'react';
import {Canvas} from '@react-three/fiber';
import {Bounds,Center,Clone,OrbitControls,useGLTF} from '@react-three/drei';

function Asset({url}:{url:string}){
  const {scene}=useGLTF(url);
  return <Bounds fit clip observe margin={1.18}><Center><Clone object={scene}/></Center></Bounds>;
}

class Guard extends Component<{children:ReactNode; onError:()=>void}>{
  state={broken:false};
  static getDerivedStateFromError(){return {broken:true}}
  componentDidCatch(){this.props.onError()}
  render(){return this.state.broken?null:this.props.children}
}

export default function ProductModel({url,still,onError}:{url:string;still:boolean;onError:()=>void}){
  return <Guard onError={onError}>
    <Canvas dpr={[1,2]} gl={{antialias:true}} frameloop={still?'demand':'always'}>
      <hemisphereLight intensity={2}/>
      <directionalLight position={[4,5,4]} intensity={2}/>
      <directionalLight position={[-3,2,-4]} color="#ffda99" intensity={3}/>
      <Suspense fallback={null}><Asset url={url}/></Suspense>
      <OrbitControls makeDefault enablePan={false} enableZoom={false} autoRotate={!still} autoRotateSpeed={4}/>
    </Canvas>
  </Guard>
}