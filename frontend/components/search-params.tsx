"use client";

import { useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { Suspense, type ComponentType } from "react";

/**
 * The mobile app is a static export with no server to read the query string,
 * so pages read it in the browser instead.
 */
export function withSearchParams(Page: ComponentType<{ query: ReadonlyURLSearchParams }>) {
  function Reader() {
    return <Page query={useSearchParams()} />;
  }
  return function SearchParamsPage() {
    return (
      <Suspense>
        <Reader />
      </Suspense>
    );
  };
}
