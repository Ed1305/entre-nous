import { categories } from "@/content";
import { CategoryDetail } from "./category-detail";

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.id }));
}

export const dynamicParams = false;

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CategoryDetail slug={slug} />;
}
