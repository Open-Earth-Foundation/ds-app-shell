import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readerFrom } from "./shell.ts";

describe("readerFrom", () => {
  it("reads every app's rows for the shell", () => {
    assert.deepEqual(readerFrom({ sub: "elena", viewingAs: null, app: null }), { sub: "elena", apps: null });
  });

  it("reads only an app's own rows for that app's token", () => {
    assert.deepEqual(readerFrom({ sub: "elena", viewingAs: null, app: { ids: ["dummy"] } }), {
      sub: "elena",
      apps: ["dummy"],
    });
  });

  it("reads the person an OEF admin is viewing as", () => {
    assert.deepEqual(readerFrom({ sub: "admin", viewingAs: { sub: "elena" }, app: null }), { sub: "elena", apps: null });
  });

  it("reads no app's rows when the shell API doesn't say which app is calling", () => {
    assert.deepEqual(readerFrom({ sub: "elena", viewingAs: null }), { sub: "elena", apps: [] });
  });
});
