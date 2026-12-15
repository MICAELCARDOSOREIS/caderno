import { LibraryReader } from "@/features/biblioteca";

export default async function ReaderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LibraryReader id={id} directLink />;
}
