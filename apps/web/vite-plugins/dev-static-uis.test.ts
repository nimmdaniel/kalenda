import { describe, expect, test } from "bun:test";

import { DEV_STATIC_UIS, resolveStaticFile } from "./dev-static-uis";

const siegelstunde = DEV_STATIC_UIS.find((ui) => ui.prefix === "/frontend");
const themes = DEV_STATIC_UIS.find((ui) => ui.prefix === "/frontend2");

describe("dev static ui mounts", () => {
  test("Quiet Desk paths are not a mount", () => {
    expect(DEV_STATIC_UIS.map((ui) => ui.prefix)).toEqual(["/frontend2", "/frontend"]);
  });

  test("a css file stays inside its own folder", () => {
    expect(siegelstunde).toBeDefined();
    expect(themes).toBeDefined();
    const sheet = resolveStaticFile(siegelstunde!.root, "/css/tokens.css");
    const themed = resolveStaticFile(themes!.root, "/themes/nordkante.css");
    expect(sheet?.endsWith("/frontend/css/tokens.css")).toBe(true);
    expect(themed?.endsWith("/frontend2/themes/nordkante.css")).toBe(true);
  });

  test("a path cannot leave the folder", () => {
    expect(siegelstunde).toBeDefined();
    const root = siegelstunde!.root;
    expect(resolveStaticFile(root, "/../PRODUCT.md")).toBeNull();
    expect(resolveStaticFile(root, "/%2e%2e/PRODUCT.md")).toBeNull();
    expect(resolveStaticFile(root, "/css/../../PRODUCT.md")).toBeNull();
    expect(resolveStaticFile(root, "/.git/config")).toBeNull();
    expect(resolveStaticFile(root, "/%00.css")).toBeNull();
  });
});
