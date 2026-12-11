import Link from 'next/link';

export default function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-stone-900">
        <span className="h-2.5 w-2.5 bg-amber-400" />
      </span>
      <span className="text-lg font-bold tracking-tight text-stone-900">
        AFRS<span className="text-orange-600">_System</span>
      </span>
    </Link>
  );
}
