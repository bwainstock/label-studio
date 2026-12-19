console.error(
  "Production deploys are triggered only by merging a GitHub pull request to main.",
);
console.error("Push a branch, open a pull request, and merge it after checks pass.");
process.exitCode = 1;
