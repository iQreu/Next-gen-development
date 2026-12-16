import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl border-l-2 border-rule py-6 pl-6">
      <h1 className="font-display text-h1 font-light">Tej strony tu nie ma</h1>
      <p className="mt-3 text-mist">Adres jest nieprawidłowy albo strona została przeniesiona.</p>
      <Link href="/" className="btn btn-primary mt-6">
        Wróć do wyszukiwarki
      </Link>
    </div>
  );
}
