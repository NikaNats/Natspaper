import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Regression: `EnvironmentManager.validate()` never read the schema's
 * `required` flag — a variable marked `required: true` produced no error
 * when missing/empty, so the build-start gate in envValidationIntegration
 * silently passed. All real definitions are optional today, which made the
 * defect latent; this test pins the flag's semantics with a mocked schema.
 */
vi.mock("../../../src/env/schema", () => ({
  ENV_DEFINITIONS: {
    TEST_REQUIRED: {
      type: "string",
      required: true,
      access: "secret",
      context: "server",
      validators: [],
    },
    TEST_OPTIONAL: {
      type: "string",
      required: false,
      access: "secret",
      context: "server",
      validators: [],
    },
  },
  getRequiredVars: () => ["TEST_REQUIRED"],
  getPublicVars: () => [],
  getSensitiveVars: () => [],
}));

async function loadManager() {
  vi.resetModules();
  const mod = await import("../../../src/env/index");
  expect(mod.envManager).not.toBeNull();
  return mod.envManager!;
}

describe("EnvironmentManager.validate() required handling", () => {
  const saved = { ...process.env };

  beforeEach(() => {
    delete process.env.TEST_REQUIRED;
    delete process.env.TEST_OPTIONAL;
  });

  afterEach(() => {
    process.env = { ...saved };
    vi.resetModules();
  });

  it("errors when a required variable is missing", async () => {
    const manager = await loadManager();
    expect(manager.validate()).toBe(false);
    expect(manager.getErrors().map(e => e.variable)).toContain(
      "TEST_REQUIRED"
    );
  });

  it("errors when a required variable is empty/whitespace", async () => {
    process.env.TEST_REQUIRED = "   ";
    const manager = await loadManager();
    expect(manager.validate()).toBe(false);
    expect(manager.getErrors().map(e => e.variable)).toContain(
      "TEST_REQUIRED"
    );
  });

  it("passes when required is set and optional is absent", async () => {
    process.env.TEST_REQUIRED = "present";
    const manager = await loadManager();
    expect(manager.validate()).toBe(true);
    expect(manager.getErrors()).toEqual([]);
  });
});
