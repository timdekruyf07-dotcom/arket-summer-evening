import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { test } from "node:test";
import { CHAPTERS } from "../assets/js/cinematic/timeline.js";

const root = new URL("../", import.meta.url);
const html = readFileSync(new URL("index.html", root), "utf8");
const manifest = JSON.parse(readFileSync(new URL("assets/cinematic/manifest.json", root)));

test("every local reference is relative and exists", () => {
    const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(([, ref]) => ref).filter((ref) => !/^https:/.test(ref));
    assert.ok(refs.length > 25);
    for (const ref of refs) {
        assert.ok(ref.startsWith("./"), `${ref} breaks on the GitHub Pages subpath`);
        assert.ok(existsSync(new URL(ref, root)), `${ref} is missing`);
    }
});

test("ids are unique and in-page links resolve", () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target), target);
    for (const { id } of CHAPTERS) assert.ok(ids.includes(id), id);
});

test("images have alternatives and dimensions, and one h1 leads the page", () => {
    for (const [tag] of html.matchAll(/<img[^>]+>/g)) {
        assert.match(tag, /alt="[^"]{8,}"/);
        assert.match(tag, /width="\d+" height="\d+"/);
    }
    assert.equal(html.match(/<h1/g).length, 1);
});

test("the manifest describes files that exist", () => {
    const { count, digits, renditions } = manifest.sequence;
    for (const { id, path, bytes } of renditions) {
        let total = 0;
        for (let i = 0; i < count; i += 1) total += statSync(new URL(`assets/cinematic/${path.replace("{frame}", String(i).padStart(digits, "0"))}`, root)).size;
        assert.equal(total, bytes, id);
        assert.equal(readdirSync(new URL(`assets/cinematic/${id}/`, root)).length, count, `${id} holds stray files`);
    }
    assert.deepEqual(manifest.chapters.map(({ id }) => id), CHAPTERS.map(({ id }) => id));
    for (const { poster } of manifest.chapters) assert.ok(existsSync(new URL(`assets/cinematic/${poster}`, root)));
});

test("the concept disclaimer is present", () => assert.match(html, /Not affiliated with or endorsed by ARKET/));
