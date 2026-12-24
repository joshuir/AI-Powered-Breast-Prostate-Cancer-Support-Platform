"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main id="main" className="wrap grid min-h-dvh content-center py-20"><h1>Something went wrong</h1><p className="mt-4 text-xl text-soft">Your information has not been shown to anyone. Please try again.</p><div className="mt-8"><button className="btn btn-main" onClick={reset}>Try again</button></div></main>;
}
