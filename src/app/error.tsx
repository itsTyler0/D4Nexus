"use client";
import { useEffect } from "react";
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <div className="panel p-8 text-center" role="alert"><h1 className="text-2xl">This page hit a problem</h1><p className="mt-1 text-ash">Your saved progress is safe. Try loading it again.</p><button className="btn btn-main mt-4" onClick={reset}>Try again</button></div>;
}
