/** Runs git in the repository root and returns its output; throws when git fails. */
export type Git = (args: readonly string[]) => string;

/**
 * The contract as it is on the base branch, or null when that branch has none yet. A base branch that cannot be
 * found is an error: skipping the comparison would let a breaking change through unnoticed.
 */
export function readBaseContract(git: Git, baseRef: string, file: string): string | null {
  try {
    git(["rev-parse", "--verify", "--quiet", `${baseRef}^{commit}`]);
  } catch (error) {
    throw new Error(`Base ref "${baseRef}" is not available. Fetch it, or set API_BASE_REF.`, {
      cause: error,
    });
  }
  if (git(["ls-tree", baseRef, "--", file]).trim() === "") return null;
  return git(["show", `${baseRef}:${file}`]);
}
