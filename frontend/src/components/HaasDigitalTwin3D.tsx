import { Component, Suspense, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls, Stage, useGLTF } from '@react-three/drei';
import { AlertTriangle, Loader2 } from 'lucide-react';
import * as THREE from 'three';

const MODEL_PATH = '/models/HAAS.glb';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class CanvasErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Failed to render 3D model.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-stone-100/80 rounded-lg border border-stone-300">
          <AlertTriangle className="w-8 h-8 text-red-600 mb-2" />
          <p className="text-sm font-bold text-zinc-900">Unable to load 3D Digital Twin</p>
          <p className="text-xs text-stone-600 mt-1 max-w-md">{this.state.errorMessage}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function HaasModel() {
  const { scene } = useGLTF(MODEL_PATH);

  const clonedScene = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);

  useEffect(() => {
    return () => {
      clonedScene.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
        }
      });
    };
  }, [clonedScene]);

  return <primitive object={clonedScene} />;
}

function ModelLoadingFallback() {
  return (
    <Html center>
      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-white/95 border border-stone-300 shadow-md whitespace-nowrap">
        <Loader2 className="w-4 h-4 text-zinc-900 animate-spin" />
        <span className="text-xs font-semibold text-zinc-900">Loading 3D HAAS CNC model...</span>
      </div>
    </Html>
  );
}

interface HaasDigitalTwin3DProps {
  machineId: string;
  machineName: string;
  status: string;
}

export default function HaasDigitalTwin3D({
  machineId,
  machineName,
  status,
}: HaasDigitalTwin3DProps) {
  const statusAccent =
    status === 'Critical'
      ? 'bg-red-600'
      : status === 'Warning'
      ? 'bg-amber-500'
      : 'bg-green-500';

  return (
    <div className="relative w-full h-[380px] sm:h-[420px] my-2 rounded-lg overflow-hidden border border-stone-200 bg-gradient-to-b from-slate-200/70 via-stone-100 to-slate-200/90">
      <CanvasErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [4, 2.5, 4.5], fov: 45, near: 0.05, far: 200 }}
        >
          <ambientLight intensity={0.35} />
          <directionalLight position={[6, 10, 6]} intensity={0.9} castShadow />

          {/* Procedural studio reflections (works offline without external HDRI fetches) */}
          <Environment resolution={256} frames={1}>
            <Lightformer
              form="rect"
              intensity={2.2}
              position={[0, 6, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[10, 10, 1]}
              color="#ffffff"
            />
            <Lightformer
              form="rect"
              intensity={1.4}
              position={[6, 3, 4]}
              rotation={[0, -Math.PI / 3, 0]}
              scale={[6, 4, 1]}
              color="#f8fafc"
            />
            <Lightformer
              form="rect"
              intensity={1.1}
              position={[-6, 2, -4]}
              rotation={[0, (Math.PI * 2) / 3, 0]}
              scale={[6, 4, 1]}
              color="#e2e8f0"
            />
          </Environment>

          <Suspense fallback={<ModelLoadingFallback />}>
            <Stage
              environment={null}
              intensity={0.65}
              shadows="contact"
              adjustCamera={1.25}
              preset="rembrandt"
            >
              <HaasModel />
            </Stage>
          </Suspense>

          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.08}
            enablePan
            enableZoom
            enableRotate
            maxPolarAngle={Math.PI / 2 - 0.02}
          />
        </Canvas>
      </CanvasErrorBoundary>

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-md border border-stone-300 text-[11px] font-medium text-stone-700">
        <span className={`w-2 h-2 rounded-full ${statusAccent}`} />
        <span>
          {machineId} ({machineName}) • Drag to orbit • Scroll to zoom • Right-drag to pan
        </span>
      </div>
    </div>
  );
}
