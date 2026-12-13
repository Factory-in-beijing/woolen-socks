import { describe, expect, it } from "vitest";
import { readBaseContract, type Git } from "./base-contract.ts";

/** A repository with one branch, `origin/main`, holding the given files. */
const repository =
  (files: Record<string, string>): Git =>
  (args) => {
    const [command, ...rest] = args;
    const target = rest.at(-1) ?? "";
    if (command === "rev-parse" && target === "origin/main^{commit}") return "abc123\n";
    if (command === "ls-tree") {
      return Object.keys(files).includes(target) ? `100644 blob 1\t${target}\n` : "";
    }
    if (command === "show") {
      const content = files[target.slice("origin/main:".length)];
      if (content !== undefined) return content;
    }
    throw new Error(`fatal: ${args.join(" ")}`);
  };

describe("the contract to compare against", () => {
  it("is read from the base branch", () => {
    const git = repository({ "openapi.yaml": "openapi: 3.1.0" });
    expect(readBaseContract(git, "origin/main", "openapi.yaml")).toBe("openapi: 3.1.0");
  });

  it("is absent when the base branch has no contract yet", () => {
    expect(readBaseContract(repository({}), "origin/main", "openapi.yaml")).toBeNull();
  });

  it("fails the gate when the base branch cannot be found, instead of skipping the comparison", () => {
    expect(() => readBaseContract(repository({}), "origin/mian", "openapi.yaml")).toThrow(
      /origin\/mian/,
    );
  });
});
