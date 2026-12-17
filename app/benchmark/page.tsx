import { BenchmarkReviewer } from "@/components/benchmark/benchmark-reviewer";

export const dynamic = "force-dynamic";

export default function BenchmarkPage() {
  return (
    <BenchmarkReviewer
      benchmarkEnabled={process.env.ENABLE_NEWS_CANVAS_BENCHMARK === "true"}
    />
  );
}
