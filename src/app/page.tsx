import { brand } from "@/config/brand";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-2xl font-semibold">{brand.displayName}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">{brand.tagline}</p>
      <p className="mt-4 text-sm text-zinc-500">Setup in progress.</p>
    </main>
  );
}
