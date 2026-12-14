import { describe, expect, test } from "bun:test";

import { hostInitials } from "./hostDisplay";

describe("hostInitials", () => {
  test("two words", () => {
    expect(hostInitials("Daniel Nimmrichter")).toBe("DN");
  });

  test("single word", () => {
    expect(hostInitials("kalenda")).toBe("KA");
  });

  test("empty fallback", () => {
    expect(hostInitials("   ")).toBe("K");
  });
});
