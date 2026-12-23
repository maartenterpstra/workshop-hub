import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { emailReplyTo } from "../supabase/functions/_shared/emailReplyTo";

describe("workshop reply destination", () => {
  test("automatic replies go to Matteo's UMC mailbox", () => {
    expect(emailReplyTo()).toBe("M.Maspero@umcutrecht.nl");
  });
  test("custom messages preserve the sending admin's address", () => {
    expect(emailReplyTo("other.admin@example.org")).toBe("other.admin@example.org");
  });
  test("a missing admin address falls back to Matteo", () => {
    expect(emailReplyTo(null)).toBe("M.Maspero@umcutrecht.nl");
    expect(emailReplyTo("")).toBe("M.Maspero@umcutrecht.nl");
  });

  // Read each real outbound payload, then execute its reply_to expression.
  // This catches an omitted setting on either author-email sending path without sending mail.
  for (const [name, count] of [
    ["send-author-email", 2], ["send-confirmation-email", 1],
    ["verify-mailbox", 1], ["newsletter", 1],
    ["notify-reviewers", 1], ["invite-reviewers", 1],
  ] as const) {
    test(`${name} includes the correct reply address in every outbound payload`, () => {
      const source = ts.createSourceFile(name, readFileSync(`supabase/functions/${name}/index.ts`, "utf8"), ts.ScriptTarget.Latest, true);
      const replies: ts.Expression[] = [];
      function visit(node: ts.Node) {
        if (ts.isObjectLiteralExpression(node) && node.properties.some((p) =>
          ts.isPropertyAssignment(p) && p.name.getText(source) === "from" && p.initializer.getText(source) === "FROM_ADDRESS")) {
          const reply = node.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(source) === "reply_to");
          expect(reply).toBeDefined();
          if (reply && ts.isPropertyAssignment(reply)) replies.push(reply.initializer);
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
      expect(replies.length).toBe(count);
      for (const reply of replies) {
        const evaluate = new Function("emailReplyTo", "senderEmail", `return (${reply.getText(source)});`);
        expect(evaluate(emailReplyTo, null)).toBe("M.Maspero@umcutrecht.nl");
        expect(evaluate(emailReplyTo, "other.admin@example.org")).toBe(
          reply.getText(source).includes("senderEmail") ? "other.admin@example.org" : "M.Maspero@umcutrecht.nl",
        );
      }
    });
  }
});