// Model prep for the level map (run by Pundi's portfolio-add-model skill).
//
//   node scripts/prepare-models.mjs model <in.glb|.gltf> <out.glb> [--skinned]
//       Converts/compresses one model (meshopt geometry, webp textures <= 1024 px).
//       --skinned keeps the hierarchy intact (no flatten/join/simplify) so rigs still bind.
//   node scripts/prepare-models.mjs clip <rig.glb> <clipName> <out.glb>
//       Extracts ONE animation clip from a rig file and strips its meshes, so a character
//       sharing the same bone names (KayKit rigs) can play it from a tiny file.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup } from '@gltf-transform/functions';

const [cmd, ...args] = process.argv.slice(2);
const cli = ['node_modules/@gltf-transform/cli/bin/cli.js'];

if (cmd === 'model') {
  const [input, output, flag] = args;
  mkdirSync(dirname(output), { recursive: true });
  const opts = ['optimize', input, output, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024'];
  if (flag === '--skinned') opts.push('--flatten', 'false', '--join', 'false', '--instance', 'false', '--simplify', 'false', '--palette', 'false');
  execFileSync('node', [...cli, ...opts], { stdio: 'inherit' });
} else if (cmd === 'clip') {
  const [rig, clipName, output] = args;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(rig);
  const root = doc.getRoot();
  const keep = root.listAnimations().find((a) => a.getName() === clipName);
  if (!keep) throw new Error(`clip "${clipName}" not in ${rig}: ${root.listAnimations().map((a) => a.getName())}`);
  for (const a of root.listAnimations()) if (a !== keep) a.dispose();
  for (const n of root.listNodes()) {
    n.setMesh(null);
    n.setSkin(null);
  }
  for (const m of root.listMeshes()) m.dispose();
  for (const s of root.listSkins()) s.dispose();
  await doc.transform(prune(), dedup());
  mkdirSync(dirname(output), { recursive: true });
  await io.write(output, doc);
  console.log(`wrote ${output} (${clipName})`);
} else {
  console.error('usage: prepare-models.mjs model <in> <out> [--skinned] | clip <rig> <clip> <out>');
  process.exit(2);
}
