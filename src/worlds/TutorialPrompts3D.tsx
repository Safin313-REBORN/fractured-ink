import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePhaseShiftStore } from '../core/PhaseShiftManager';
import { physicsState } from '../core/PhysicsState';
import { CHAPTER_TUTORIALS, WorldPrompt3D } from '../core/TutorialSystem';

function makePromptTexture(prompt: WorldPrompt3D, done: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const primary = done
    ? '#34d399'
    : prompt.theme === 'fantasy'
      ? '#f5b942'
      : prompt.theme === 'dual'
        ? '#fde68a'
        : '#22d3ee';

  // Panel backdrop
  ctx.fillStyle = done ? 'rgba(6, 38, 28, 0.72)' : 'rgba(6, 14, 24, 0.86)';
  ctx.strokeStyle = primary;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 10, 492, 156, 18);
  ctx.fill();
  ctx.stroke();

  // Keycap pill
  ctx.fillStyle = done ? 'rgba(16, 185, 129, 0.32)' : 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = primary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(28, 42, 178, 92, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = done ? '#a7f3d0' : '#f8fafc';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(done ? '✓ DONE' : prompt.keyText, 117, 88);

  // Title & subtext
  ctx.textAlign = 'left';
  ctx.fillStyle = primary;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(prompt.title, 226, 70);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 17px sans-serif';
  ctx.fillText(prompt.subtext, 226, 112);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const PromptPlaque: React.FC<{ prompt: WorldPrompt3D; done: boolean }> = ({ prompt, done }) => {
  const ref = useRef<THREE.Mesh>(null);
  const texture = useMemo(() => makePromptTexture(prompt, done), [prompt, done]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.y = prompt.pos[1] + Math.sin(physicsState.time * 2.4 + prompt.pos[0]) * 0.16;
  });

  return (
    <mesh ref={ref} position={prompt.pos} renderOrder={12}>
      <planeGeometry args={[3.4, 1.16]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={done ? 0.36 : 0.94}
        depthWrite={false}
        depthTest={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

export const TutorialPrompts3D: React.FC = () => {
  const chapter = usePhaseShiftStore((s) => s.chapter);
  const skipTutorial = usePhaseShiftStore((s) => s.settings.skipTutorial);
  const completed = usePhaseShiftStore((s) => s.tutorialCompleted);

  if (skipTutorial) return null;
  const config = CHAPTER_TUTORIALS[chapter];
  if (!config) return null;

  return (
    <group>
      {config.prompts.map((p) => (
        <PromptPlaque key={`${p.id}-${completed[p.stepId] ? '1' : '0'}`} prompt={p} done={Boolean(completed[p.stepId])} />
      ))}
    </group>
  );
};
