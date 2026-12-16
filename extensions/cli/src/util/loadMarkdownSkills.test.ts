import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./loadMarkdownSkills.js", async (importOriginal) => {
  const mod = await importOriginal<typeof import("./loadMarkdownSkills.js")>();
  return {
    ...mod,
  };
});

// Keeps the real ~/.claude/skills and others out of the tests
vi.mock("os", async (importOriginal) => {
  const actual = await importOriginal<typeof import("os")>();
  const home = actual.tmpdir() + "/skills-test-home";
  return {
    ...actual,
    default: { ...actual, homedir: () => home },
    homedir: () => home,
  };
});

vi.mock("../env.js", () => ({
  env: {
    aivenueHome: "/mock/home/.aivenue",
  },
}));

describe("loadMarkdownSkills", () => {
  let tmpDir: string;
  let originalCwd: string;
  let fs: typeof import("fs");
  let path: typeof import("path");
  let loadMarkdownSkills: typeof import("./loadMarkdownSkills.js").loadMarkdownSkills;
  let os: typeof import("os");

  beforeEach(async () => {
    fs = await import("fs");
    path = await import("path");
    const mod = await import("./loadMarkdownSkills.js");
    loadMarkdownSkills = mod.loadMarkdownSkills;

    originalCwd = process.cwd();
    os = await import("os");
    tmpDir = path.join(os.tmpdir(), "skills-test");
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
    fs.mkdirSync(tmpDir, { recursive: true });
    process.chdir(tmpDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(path.join(os.homedir()), { recursive: true, force: true });
  });

  const writeSkill = (dir: string, name: string) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "SKILL.md"),
      `---\nname: ${name}\ndescription: About ${name}\n---\nBody`,
    );
  };

  it("finds skills other agents installed, the first of a name winning", async () => {
    writeSkill(path.join(tmpDir, ".aivenue", "skills", "pdf"), "pdf");
    writeSkill(path.join(os.homedir(), ".claude", "skills", "pdf"), "pdf");
    writeSkill(
      path.join(os.homedir(), ".claude", "skills", "synced", "abc", "docx"),
      "docx",
    );
    writeSkill(path.join(os.homedir(), ".agents", "skills", "xlsx"), "xlsx");
    writeSkill(
      path.join(os.homedir(), ".codex", "skills", ".system", "imagegen"),
      "imagegen",
    );

    const result = await loadMarkdownSkills();
    expect(
      result.skills.map((skill) => [skill.name, skill.source]).sort(),
    ).toEqual([
      ["docx", "Claude Code"],
      ["pdf", "Aivenue"],
      ["xlsx", "Agent Skills"],
    ]);
  });

  it("returns empty skills when no skills directories exist", async () => {
    const result = await loadMarkdownSkills();
    expect(result.skills).toEqual([]);
    expect(result.errors).toEqual([]);
  });

  it("loads a valid skill with files from .aivenue/skills", async () => {
    const skillDir = path.join(tmpDir, ".aivenue", "skills", "my-skill");
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, "SKILL.md"),
      `---
name: Test Skill
description: A test skill
---

# Test Skill Content

This is the skill body.
`,
    );
    fs.writeFileSync(path.join(skillDir, "helper.ts"), "// helper code");
    fs.writeFileSync(path.join(skillDir, "data.json"), "{}");

    const result = await loadMarkdownSkills();
    expect(result.errors).toEqual([]);
    expect(result.skills).toHaveLength(1);
    expect(result.skills[0].name).toBe("Test Skill");
    expect(result.skills[0].description).toBe("A test skill");
    expect(result.skills[0].content).toContain("Test Skill Content");
    expect(result.skills[0].files).toHaveLength(2);
    expect(result.skills[0].files).not.toContain(
      expect.stringContaining("SKILL.md"),
    );
  });

  it("returns error for invalid frontmatter", async () => {
    const skillDir = path.join(tmpDir, ".aivenue", "skills", "bad-skill");
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, "SKILL.md"),
      `---
name: ""
---
Missing description
`,
    );

    const result = await loadMarkdownSkills();
    expect(result.skills).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].fatal).toBe(false);
  });

  it("loads multiple skills from different directories", async () => {
    const skill1Dir = path.join(tmpDir, ".aivenue", "skills", "skill-1");
    const skill2Dir = path.join(tmpDir, ".aivenue", "skills", "skill-2");
    fs.mkdirSync(skill1Dir, { recursive: true });
    fs.mkdirSync(skill2Dir, { recursive: true });

    const skillContent = (name: string) => `---
name: ${name}
description: Description for ${name}
---
Content
`;
    fs.writeFileSync(
      path.join(skill1Dir, "SKILL.md"),
      skillContent("Skill One"),
    );
    fs.writeFileSync(
      path.join(skill2Dir, "SKILL.md"),
      skillContent("Skill Two"),
    );

    const result = await loadMarkdownSkills();
    expect(result.skills).toHaveLength(2);
    const names = result.skills.map((s) => s.name).sort();
    expect(names).toEqual(["Skill One", "Skill Two"]);
  });
});
