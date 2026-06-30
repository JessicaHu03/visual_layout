export type BenchmarkArticle = {
  id: string;
  family: string;
  title: string;
  source: string;
  story: string;
};

export const benchmarkArticles: BenchmarkArticle[] = [
  {
    id: "conflict-dispute-sample",
    family: "conflict-dispute",
    title: "Housing dispute sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story for a two-sided dispute. ".repeat(8)
  },
  {
    id: "crisis-incident-sample",
    family: "crisis-incident",
    title: "Incident update sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story for a fast-moving incident. ".repeat(8)
  },
  {
    id: "policy-money-sample",
    family: "policy-money",
    title: "Policy cost sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story about household costs and eligibility. ".repeat(
      8
    )
  },
  {
    id: "investigation-accountability-sample",
    family: "investigation-accountability",
    title: "Accountability sample",
    source: "Benchmark fixture",
    story: "A detailed fixture story about allegations, responses, and evidence. ".repeat(
      8
    )
  }
];
