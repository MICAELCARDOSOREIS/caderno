import { EspacoView } from "@/features/espacos";

interface EspacoPageProps {
  params: Promise<{ slug: string }>;
}

export default async function EspacoPage({ params }: EspacoPageProps) {
  const { slug } = await params;
  return <EspacoView slug={slug} />;
}
