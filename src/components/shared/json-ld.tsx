/**
 * Structured data for search engines. Content is built only from public,
 * accurate fields. `<` is escaped so data can never terminate the script tag.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  // eslint-disable-next-line react/no-danger -- JSON-LD requires raw script content; input is escaped above
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
