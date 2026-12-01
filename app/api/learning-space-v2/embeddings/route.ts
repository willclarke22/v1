import { createEmbeddingPreviewHandler } from '@/lib/learning-space-v2/embedding-preview.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const handler=createEmbeddingPreviewHandler({allowed:()=>process.env.NODE_ENV==='development'&&process.env.VERCEL!=='1'&&process.env.MYWAY_R691_LOCAL_EMBEDDINGS==='1'});
export async function POST(request:Request){return handler(request);}
