// A menu link to a section of the page already open must scroll there itself: the router does not
// treat "/#how" -> "/#how" as a change, so a second click on How it works did nothing (live, 2026-12-19).
import { describe, expect, test } from "vitest";
import { sectionOnThisPage } from "./nav";

describe("sectionOnThisPage", () => {
  test("a section of the home page, while on the home page", () => {
    expect(sectionOnThisPage("/#how", "/")).toBe("how");
    expect(sectionOnThisPage("/#pricing", "/")).toBe("pricing");
    expect(sectionOnThisPage("/#faq", "/")).toBe("faq");
  });
  test("from another page the router loads the home page and scrolls, so nothing to do here", () => {
    expect(sectionOnThisPage("/#how", "/features")).toBeNull();
    expect(sectionOnThisPage("/#faq", "/book-a-call")).toBeNull();
  });
  test("links to whole pages are left to the router", () => {
    expect(sectionOnThisPage("/", "/")).toBeNull();
    expect(sectionOnThisPage("/features", "/features")).toBeNull();
  });
  test("a bare #section means this page", () => {
    expect(sectionOnThisPage("#how", "/features")).toBe("how");
  });
});
