import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const files={
  "blueprint.mp4": {
    "source": "MyWay_R698c614_Blueprint.mp4",
    "sha256": "1516fe328348e49341022f4579164301af6988cd77599e957967b5e890209fdb",
    "size": 13414574
  },
  "blueprint.jpg": {
    "source": "MyWay_R698c614_Blueprint.jpg",
    "sha256": "537b6dc97e14fe9910c930b33359ea1243c93cff5eb812888a58ccca442cbdf5",
    "size": 554614
  },
  "hd-2d.mp4": {
    "source": "MyWay_R698c615_Pixel_Grove.mp4",
    "sha256": "ce9135c483a78a5f8b213494e1ab4c99407d8c2b5a2360f2ad4712983a1dea6a",
    "size": 39432584
  },
  "hd-2d.jpg": {
    "source": "MyWay_R698c615_Pixel_Grove.jpg",
    "sha256": "21b8ac1181ad4365b2597229d30029a9cf04bb751613efe79cb8ba49a1ee465b",
    "size": 230661
  },
  "newsreel.mp4": {
    "source": "MyWay_R698c619_Newsreel.mp4",
    "sha256": "34d8d604fa97e4a0bde4a840553705f2e0b4d09cdde40707c69f27e6b5a8eda4",
    "size": 83362153
  },
  "newsreel.jpg": {
    "source": "MyWay_R698c619_Newsreel.jpg",
    "sha256": "1c709992f404cf6560b710047199119a7fa97f5226fc616dfa89cc71d482c9fa",
    "size": 370864
  },
  "impasto.mp4": {
    "source": "MyWay_R698c620_Impasto.mp4",
    "sha256": "c78f9f2decd889ec45cc255828b1e7e5059f7a7839236b8fdf8918086ff65b88",
    "size": 134546983
  },
  "impasto.jpg": {
    "source": "MyWay_R698c620_Impasto.jpg",
    "sha256": "4ce99ab4e40050466992b11646ec464b089ca424ceb719052e9b9f6dff6bbf1b",
    "size": 604454
  }
};
export async function pilotMedia(root,slug,movie){
 const name=slug+(movie?'.mp4':'.jpg');
 if(!Object.hasOwn(files,name))throw Error('Unknown film');
 const entry=files[name];
 let p=root;
 for(const segment of ['.myway-patch-backups','pilot-media-r698c623',name]){
  p=path.join(p,segment);
  const st=await fs.lstat(p);
  if(st.isSymbolicLink()||(segment===name?(!st.isFile()||st.size!==entry.size):!st.isDirectory()))throw Error('Invalid media');
 }
 const bytes=await fs.readFile(p);
 if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Media mismatch');
 return bytes;
}
