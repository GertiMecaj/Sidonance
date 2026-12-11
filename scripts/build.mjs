import {build} from 'esbuild';
await build({entryPoints:['src/main.ts','src/preload.ts'],bundle:true,platform:'node',target:'node24',format:'cjs',outdir:'dist',outExtension:{'.js':'.cjs'},external:['electron','node:sqlite','exceljs']});
import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist/third-party',{recursive:true});
await copyFile('node_modules/lucide-react/LICENSE','dist/third-party/lucide-react-LICENSE.txt');
