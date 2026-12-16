"use client";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl border-l-2 border-halpha py-6 pl-6">
      <h1 className="font-display text-h1 font-light">Coś poszło nie tak</h1>
      <p className="mt-3 text-mist">Ten widok przestał działać z powodu błędu w aplikacji.</p>
      {error.digest && <p className="mt-2 text-caption text-mist">Kod błędu: {error.digest}</p>}
      <button type="button" className="btn btn-quiet mt-6" onClick={reset}>
        Spróbuj ponownie
      </button>
    </div>
  );
}
