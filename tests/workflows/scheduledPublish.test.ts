import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";

/**
 * Scheduled-publish workflow contract
 *
 * A future-dated post is published by a cron job that dispatches the
 * production deploy. These checks keep the pieces wired together: the cron
 * exists, it may dispatch workflows and nothing more, the deploy workflow
 * accepts a dispatch, and the sparse checkout contains every file the script
 * imports.
 */

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<
    string,
    {
      permissions?: Record<string, string>;
      steps: { uses?: string; run?: string; with?: Record<string, string> }[];
    }
  >;
}

const workflow = parse(read(".github/workflows/scheduled-publish.yml")) as Workflow;
const deploy = parse(read(".github/workflows/cd-deploy.yml")) as Workflow;
const script = read("scripts/scheduled-publish.ts");
const job = Object.values(workflow.jobs)[0]!;

describe("scheduled-publish workflow", () => {
  it("runs on a cron at least every 15 minutes and on demand", () => {
    const schedule = workflow.on.schedule as { cron: string }[];
    expect(schedule[0]?.cron).toBe("7,22,37,52 * * * *");
    expect(workflow.on).toHaveProperty("workflow_dispatch");
  });

  it("keeps the token read-only except for dispatching workflows", () => {
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(job.permissions).toEqual({ contents: "read", actions: "write" });
  });

  it("pins every action to a commit SHA", () => {
    for (const step of job.steps.filter(s => s.uses)) {
      expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
    }
  });

  it("dispatches a deploy workflow that accepts workflow_dispatch", () => {
    expect(script).toContain('const DEPLOY_WORKFLOW = "cd-deploy.yml"');
    expect(deploy.on).toHaveProperty("workflow_dispatch");
  });

  it("checks out every local file the script imports", () => {
    const checkout = job.steps.find(s => s.uses?.startsWith("actions/checkout"));
    const sparse = checkout?.with?.["sparse-checkout"] ?? "";
    const imports = [...script.matchAll(/from "\.\.\/(.+?)"/g)].map(m => m[1]);
    expect(imports.length).toBeGreaterThan(0);
    for (const file of imports) expect(sparse).toContain(file);
    expect(sparse).toContain("src/content/blog");
  });
});
