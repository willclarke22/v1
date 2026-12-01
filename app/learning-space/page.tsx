import type { Metadata } from 'next';
import LearningSpace from '@/ui/learning-space-v2/learning-space';
export const metadata: Metadata = {title:'MyWay | Learning Space'};
export default function Page(){
  const allowLocalEmbeddings=process.env.NODE_ENV==='development' && process.env.MYWAY_R691_LOCAL_EMBEDDINGS==='1' && process.env.VERCEL!=='1';
  return <LearningSpace allowLocalEmbeddings={allowLocalEmbeddings}/>;
}
