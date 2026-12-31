import { StudioView } from '@/components/studio/StudioView';

export default async function StudioPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <StudioView projectId={projectId} />;
}
