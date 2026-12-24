import { notFound } from "next/navigation";
import Storefront from "../../../components/Storefront";
import { themes } from "../../../lib/catalogue";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return themes.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return {
    title:
      (themes.find((t) => t.slug === slug)?.name ?? "Category") + " | ORMO",
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  if (!themes.some((t) => t.slug === slug)) notFound();
  return <Storefront key={slug} slug={slug} />;
}
