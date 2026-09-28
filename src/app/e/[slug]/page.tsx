import PhoneApp from "@/components/PhoneApp";

export default async function EventPage({ params }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  return <PhoneApp slug={slug} />;
}
