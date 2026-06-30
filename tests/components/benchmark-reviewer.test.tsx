import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BenchmarkReviewer } from "@/components/benchmark/benchmark-reviewer";

describe("BenchmarkReviewer", () => {
  it("renders benchmark article choices and disabled notice", () => {
    render(<BenchmarkReviewer benchmarkEnabled={false} />);

    expect(
      screen.getByRole("heading", { name: /benchmark review/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ENABLE_NEWS_CANVAS_BENCHMARK/i)
    ).toBeInTheDocument();
  });
});
