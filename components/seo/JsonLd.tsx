import React from 'react';

/** Safely serializes JSON-LD structured data for Server Component pages. */
export function JsonLd({ data }: { data: unknown }) {
  const serialized = JSON.stringify(data).replace(/</g, '\\u003c');
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialized }}
    />
  );
}
