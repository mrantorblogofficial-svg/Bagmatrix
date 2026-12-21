import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Grid, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  Box,
  Compass,
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sliders,
} from "lucide-react";
import { CameraPreset, ViewMode3D } from "../types/bag";

interface Bag3DViewerProps {
  bagName: string;
  designCode: string;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  model3dUrl?: string;
  supportsTechnicalMode?: boolean;
}

function ExternalBagModel({
  url,
  viewMode,
}: {
  url: string;
  viewMode: ViewMode3D;
}) {
  const gltf = useGLTF(url);

  useEffect(() => {
    gltf.scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (viewMode === "technical") {
          mesh.material = new THREE.MeshStandardMaterial({
            color: "#38bdf8",
            wireframe: true,
            roughness: 0.4,
            metalness: 0.2,
          });
        }
      }
    });
  }, [gltf, viewMode]);

  return <primitive object={gltf.scene} />;
}

function StructuralEngineeringMesh({
  lengthIn,
  widthIn,
  heightIn,
  viewMode,
  autoRotate,
}: {
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  viewMode: ViewMode3D;
  autoRotate: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);

  // Normalize proportions cleanly for viewport inspection
  const scaleFactor = 0.14;
  const w = Math.max(0.8, lengthIn * scaleFactor);
  const d = Math.max(0.5, widthIn * scaleFactor);
  const h = Math.max(0.8, heightIn * scaleFactor);

  useFrame((_, delta) => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.45;
    }
  });

  const isTechnical = viewMode === "technical";

  return (
    <group ref={groupRef}>
      {/* Main Bag Body */}
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={isTechnical ? "#38bdf8" : "#2b303a"}
          roughness={isTechnical ? 0.35 : 0.78}
          metalness={isTechnical ? 0.25 : 0.12}
          wireframe={isTechnical}
        />
      </mesh>

      {/* Handle Loops */}
      <mesh position={[-w * 0.22, h + 0.18, 0]}>
        <torusGeometry args={[w * 0.14, 0.035, 12, 24, Math.PI]} />
        <meshStandardMaterial
          color={isTechnical ? "#fbbf24" : "#cbd5e1"}
          wireframe={isTechnical}
        />
      </mesh>
      <mesh position={[w * 0.22, h + 0.18, 0]}>
        <torusGeometry args={[w * 0.14, 0.035, 12, 24, Math.PI]} />
        <meshStandardMaterial
          color={isTechnical ? "#fbbf24" : "#cbd5e1"}
          wireframe={isTechnical}
        />
      </mesh>
    </group>
  );
}

function CameraController({
  preset,
  onPresetApplied,
}: {
  preset: CameraPreset | null;
  onPresetApplied: () => void;
}) {
  const { camera } = useThree();

  useEffect(() => {
    if (!preset) return;
    const distance = 4.2;

    switch (preset) {
      case "front":
        camera.position.set(0, 1.2, distance);
        break;
      case "back":
        camera.position.set(0, 1.2, -distance);
        break;
      case "left":
        camera.position.set(-distance, 1.2, 0);
        break;
      case "right":
        camera.position.set(distance, 1.2, 0);
        break;
      case "top":
        camera.position.set(0, distance + 1.2, 0.01);
        break;
      case "bottom":
        camera.position.set(0, -distance, 0.01);
        break;
      case "reset":
      default:
        camera.position.set(2.8, 2.0, 3.2);
        break;
    }
    camera.lookAt(0, 0.8, 0);
    onPresetApplied();
  }, [preset, camera, onPresetApplied]);

  return null;
}

export function Bag3DViewer({
  bagName,
  designCode,
  lengthIn,
  widthIn,
  heightIn,
  model3dUrl,
  supportsTechnicalMode = true,
}: Bag3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<ViewMode3D>("realistic");
  const [activePreset, setActivePreset] = useState<CameraPreset | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  const presets: { id: CameraPreset; label: string }[] = [
    { id: "front", label: "Front" },
    { id: "back", label: "Back" },
    { id: "left", label: "Left" },
    { id: "right", label: "Right" },
    { id: "top", label: "Top" },
    { id: "bottom", label: "Bottom" },
  ];

  return (
    <div
      ref={containerRef}
      className="space-y-3 rounded-xl border border-slate-800 bg-[#15181f] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Box className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">
              3D Viewer — {bagName} ({designCode})
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            {model3dUrl
              ? `Loaded external ${model3dUrl.toLowerCase().endsWith(".gltf") ? "GLTF" : "GLB"} asset`
              : "Parametric structural preview (upload .glb/.gltf in Admin for custom CAD/3D mesh)"}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0e1014] p-1 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("realistic")}
            className={`flex items-center gap-1 rounded px-2.5 py-1 font-medium transition ${
              viewMode === "realistic"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Realistic Mode
          </button>
          <button
            type="button"
            disabled={!supportsTechnicalMode}
            onClick={() => setViewMode("technical")}
            className={`flex items-center gap-1 rounded px-2.5 py-1 font-medium transition disabled:opacity-40 ${
              viewMode === "technical"
                ? "bg-sky-400 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Technical Mode
          </button>
        </div>
      </div>

      {/* Canvas Container */}
      <div className="relative h-80 w-full overflow-hidden rounded-lg border border-slate-800 bg-[#0b0d11] touch-none">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [2.8, 2.0, 3.2], fov: 42 }}
        >
          <ambientLight intensity={viewMode === "technical" ? 0.9 : 0.65} />
          <directionalLight position={[4, 6, 4]} intensity={1.3} castShadow />
          <Environment preset="studio" />

          <Suspense fallback={null}>
            {model3dUrl ? (
              <ExternalBagModel url={model3dUrl} viewMode={viewMode} />
            ) : (
              <StructuralEngineeringMesh
                lengthIn={lengthIn}
                widthIn={widthIn}
                heightIn={heightIn}
                viewMode={viewMode}
                autoRotate={autoRotate}
              />
            )}
          </Suspense>

          {viewMode === "technical" && (
            <Grid
              args={[10, 10]}
              cellColor="#1e293b"
              sectionColor="#38bdf8"
              position={[0, -0.01, 0]}
            />
          )}

          <CameraController
            preset={activePreset}
            onPresetApplied={() => setActivePreset(null)}
          />
          <OrbitControls
            enableDamping
            dampingFactor={0.08}
            enablePan
            enableZoom
            minDistance={1.5}
            maxDistance={9}
          />
        </Canvas>
      </div>

      {/* Camera Presets & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Compass className="mr-1 h-4 w-4 text-slate-400" />
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePreset(p.id)}
              className="rounded border border-slate-700 bg-[#0e1014] px-2.5 py-1 text-xs text-slate-200 hover:border-amber-400"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            className={`rounded border px-2.5 py-1 text-xs transition ${
              autoRotate
                ? "border-amber-400 bg-amber-400/15 text-amber-300"
                : "border-slate-700 bg-[#0e1014] text-slate-300"
            }`}
          >
            360° Spin: {autoRotate ? "On" : "Off"}
          </button>
          <button
            type="button"
            onClick={() => setActivePreset("reset")}
            className="flex items-center gap-1 rounded border border-slate-700 bg-[#0e1014] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex items-center gap-1 rounded border border-slate-700 bg-[#0e1014] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            {isFullscreen ? "Exit" : "Fullscreen"}
          </button>
        </div>
      </div>
    </div>
  );
}
